FROM ubuntu:22.04

ARG LLAMA_CPP_REF=master

RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    cmake \
    git \
    curl \
    libcurl4-openssl-dev \
    ca-certificates \
    libopenblas-dev \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

RUN git clone --depth 1 --branch ${LLAMA_CPP_REF} https://github.com/ggerganov/llama.cpp.git

WORKDIR /app/llama.cpp
RUN cmake -B build && cmake --build build --config Release

ENV MODEL_PATH=/models/llama3-8b-instruct.Q4_K_M.gguf
ENV HOST=0.0.0.0
ENV PORT=8080

EXPOSE 8080

CMD ["bash", "-lc", "cd /app/llama.cpp && ./build/bin/llama-server -m ${MODEL_PATH} --host ${HOST} --port ${PORT} --timeout 600"]
