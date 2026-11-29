FROM python:3.11-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

RUN groupadd --system appgroup && useradd --system --gid appgroup appuser

COPY pyproject.toml README.md ./
COPY src ./src

RUN pip install --no-cache-dir .

RUN mkdir -p /app/out /app/samples && chown -R appuser:appgroup /app

USER appuser

VOLUME ["/app/samples", "/app/out"]

ENTRYPOINT ["python", "-m", "worksphere_processing"]
