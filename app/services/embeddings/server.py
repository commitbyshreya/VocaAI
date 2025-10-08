import json
import logging
import os
import sqlite3
from pathlib import Path
from typing import Dict, List

import faiss
import numpy as np
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from sentence_transformers import SentenceTransformer

logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"))
logger = logging.getLogger("embeddings")

MODEL_PATH = os.getenv("EMBED_MODEL_PATH", "/models/all-MiniLM-L6-v2")
SQLITE_PATH = os.getenv("SQLITE_PATH", "/app/db/vocaai.db")
INDEX_DIR = Path(os.getenv("INDEX_DIR", "/app/db/faiss"))
HOST = os.getenv("EMB_HOST", "0.0.0.0")
PORT = int(os.getenv("EMB_PORT", "9020"))

app = FastAPI(title="Embeddings Service")


class SearchRequest(BaseModel):
  namespace: str
  query: str
  top_k: int | None = 4


class ReindexRequest(BaseModel):
  namespace: str


class IndexEntry(BaseModel):
  id: str
  text: str
  metadata: Dict[str, str] | None = None


class NamespaceIndex:
  def __init__(self, namespace: str, index: faiss.IndexFlatIP, entries: List[IndexEntry]):
    self.namespace = namespace
    self.index = index
    self.entries = entries


class IndexManager:
  def __init__(self):
    INDEX_DIR.mkdir(parents=True, exist_ok=True)
    model_path = Path(MODEL_PATH)
    if not model_path.exists():
      raise FileNotFoundError(
        f"Embedding model not found at {MODEL_PATH}. Download all-MiniLM-L6-v2 and extract here."
      )
    self.model = SentenceTransformer(str(model_path), device="cpu")
    logger.info("Loaded embedding model from %s", MODEL_PATH)
    self.cache: Dict[str, NamespaceIndex] = {}

  def embed(self, texts: List[str]) -> np.ndarray:
    vectors = self.model.encode(texts, convert_to_numpy=True, normalize_embeddings=True)
    return vectors.astype("float32")

  def load_from_disk(self, namespace: str) -> NamespaceIndex | None:
    index_path = INDEX_DIR / f"{namespace}.faiss"
    meta_path = INDEX_DIR / f"{namespace}.json"
    if not index_path.exists() or not meta_path.exists():
      return None
    index = faiss.read_index(str(index_path))
    entries_data = json.loads(meta_path.read_text())
    entries = [IndexEntry(**item) for item in entries_data]
    namespace_index = NamespaceIndex(namespace, index, entries)
    self.cache[namespace] = namespace_index
    logger.info("Loaded FAISS index for namespace %s", namespace)
    return namespace_index

  def get_index(self, namespace: str) -> NamespaceIndex | None:
    if namespace in self.cache:
      return self.cache[namespace]
    return self.load_from_disk(namespace)

  def reindex(self, namespace: str):
    logger.info("Reindexing namespace %s", namespace)
    with sqlite3.connect(SQLITE_PATH) as conn:
      cursor = conn.execute(
        "SELECT id, body, metadata FROM knowledge_sources WHERE namespace = ?",
        (namespace,)
      )
      rows = cursor.fetchall()

    if not rows:
      raise ValueError(f"No knowledge sources found for namespace {namespace}")

    entries = []
    texts = []
    for row in rows:
      metadata = {}
      if row[2]:
        try:
          metadata = json.loads(row[2])
        except json.JSONDecodeError:
          metadata = {}
      entry = IndexEntry(id=row[0], text=row[1], metadata=metadata)
      entries.append(entry)
      texts.append(entry.text)

    vectors = self.embed(texts)
    index = faiss.IndexFlatIP(vectors.shape[1])
    index.add(vectors)

    faiss_path = INDEX_DIR / f"{namespace}.faiss"
    meta_path = INDEX_DIR / f"{namespace}.json"

    faiss.write_index(index, str(faiss_path))
    meta_path.write_text(json.dumps([entry.model_dump() for entry in entries], indent=2))

    self.cache[namespace] = NamespaceIndex(namespace, index, entries)
    logger.info("Reindex for namespace %s completed with %d entries", namespace, len(entries))

  def search(self, namespace: str, query: str, top_k: int) -> List[dict]:
    if top_k <= 0:
      raise ValueError("top_k must be positive")

    namespace_index = self.get_index(namespace)
    if not namespace_index:
      raise ValueError(f"Namespace {namespace} not indexed yet")

    query_vector = self.embed([query])
    scores, indices = namespace_index.index.search(query_vector, top_k)

    results = []
    for score, idx in zip(scores[0], indices[0]):
      if idx == -1:
        continue
      entry = namespace_index.entries[idx]
      results.append(
        {
          "id": entry.id,
          "score": float(score),
          "text": entry.text,
          "metadata": entry.metadata
        }
      )
    return results


manager = IndexManager()


@app.post("/search")
def search(request: SearchRequest):
  try:
    results = manager.search(request.namespace, request.query, request.top_k or 4)
  except ValueError as exc:
    raise HTTPException(status_code=400, detail=str(exc)) from exc
  return {"results": results}


@app.post("/reindex")
def reindex(request: ReindexRequest):
  try:
    manager.reindex(request.namespace)
  except ValueError as exc:
    raise HTTPException(status_code=404, detail=str(exc)) from exc
  return {"status": "ok"}


@app.get("/health")
def health():
  return {"status": "ok"}


def run():
  import uvicorn

  level_name = logging.getLevelName(logger.level).lower()
  if level_name not in {"trace", "debug", "info", "warning", "error", "critical"}:
    level_name = "info"

  uvicorn.run(app, host=HOST, port=PORT, log_level=level_name)


if __name__ == "__main__":
  run()
