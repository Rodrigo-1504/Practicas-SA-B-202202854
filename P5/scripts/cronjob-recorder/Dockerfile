# Stage 1: dependencias
FROM python:3.12-slim AS deps
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir --prefix=/install -r requirements.txt

# Stage 2: imagen final
FROM python:3.12-slim AS runner
WORKDIR /app

RUN addgroup --system appgroup && adduser --system --ingroup appgroup appuser

COPY --from=deps /install /usr/local
COPY recorder.py .

RUN mkdir -p /tmp && chown appuser:appgroup /tmp

USER appuser

CMD ["python", "recorder.py"]