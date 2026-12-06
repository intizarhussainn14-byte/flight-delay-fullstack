FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# Install dependencies first so this layer is cached between code changes.
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy only what the API needs: the app and the packaged model.
COPY app.py .
COPY models/model_bundle.joblib models/model_bundle.joblib

# Run as a non-root user.
RUN useradd --create-home appuser
USER appuser

EXPOSE 5000

# Docker marks the container healthy once /health responds.
HEALTHCHECK --interval=10s --timeout=5s --start-period=20s --retries=5 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:5000/health')"

# Gunicorn is a production server; app:app is the Flask object in app.py.
CMD ["gunicorn", "--bind", "0.0.0.0:5000", "--workers", "2", "app:app"]