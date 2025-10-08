FROM python:3.11-slim

WORKDIR /app

RUN apt-get update && apt-get install -y build-essential && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY server.py .

ENV EMBED_MODEL_PATH=/models/all-MiniLM-L6-v2
ENV SQLITE_PATH=/app/db/vocaai.db
ENV INDEX_DIR=/app/db/faiss
ENV EMB_HOST=0.0.0.0
ENV EMB_PORT=9020

CMD ["python", "server.py"]
