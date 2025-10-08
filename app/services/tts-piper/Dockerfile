FROM python:3.11-slim

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends espeak-ng \
    && rm -rf /var/lib/apt/lists/*

# Install Piper via pip (includes CPU binary)
RUN pip install --no-cache-dir piper-tts==1.2.0

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY server.py .

ENV PIPER_VOICE_DIR=/voices
ENV TTS_HOST=0.0.0.0
ENV TTS_PORT=9010

CMD ["python", "server.py"]
