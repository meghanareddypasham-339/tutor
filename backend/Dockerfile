FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

# System packages for FFmpeg video export, PyMuPDF, Graphviz, and healthchecks
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    graphviz \
    curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY requirements.txt .
RUN pip install --upgrade pip && pip install -r requirements.txt

# Optionally install heavy AI/offline deps when INSTALL_AI_EXTRAS=true
ARG INSTALL_AI_EXTRAS=false
COPY requirements-ai.txt .
RUN if [ "$INSTALL_AI_EXTRAS" = "true" ]; then pip install -r requirements-ai.txt; fi

COPY . .

EXPOSE 8000

CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
