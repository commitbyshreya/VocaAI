FROM python:3.11-slim

WORKDIR /app

RUN apt-get update && apt-get install -y build-essential libsndfile1 && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY server.py .

ENV VOSK_MODEL_PATH=/models/vosk-model-small-en-us-0.15
ENV STT_HOST=0.0.0.0
ENV STT_PORT=9000

CMD ["python", "server.py"]
