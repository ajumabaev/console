FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
ENV PIP_DEFAULT_TIMEOUT=600
ENV PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

COPY requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir --retries 20 -r /app/requirements.txt

COPY . /app

# Media/static named volumes are root-owned on first mount — run as root in compose.
# Hardening is via compose security_opt / network isolation (no docker.sock, no published DB ports).
RUN mkdir -p /app/media /app/staticfiles
