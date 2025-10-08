"""Placeholder for RAG seeding utilities.

The embeddings microservice automatically rebuilds FAISS indexes from SQLite
knowledge sources. Use POST /api/rag/reindex to trigger the rebuild once new
documents are inserted.
"""

from __future__ import annotations

import json
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DB_PATH = ROOT / "db" / "vocaai.db"


def export_namespace(namespace: str, output: Path) -> None:
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.execute(
        "SELECT id, title, body, metadata FROM knowledge_sources WHERE namespace = ?",
        (namespace,),
    )
    rows = [
        {
            "id": row[0],
            "title": row[1],
            "body": row[2],
            "metadata": json.loads(row[3] or "{}"),
        }
        for row in cursor.fetchall()
    ]
    conn.close()
    output.write_text(json.dumps(rows, indent=2))


if __name__ == "__main__":
    export_namespace("policy", ROOT / "rag" / "policy_export.json")
    export_namespace("faq", ROOT / "rag" / "faq_export.json")
    print("RAG exports written to rag/*.json. Use /api/rag/reindex after updates.")
