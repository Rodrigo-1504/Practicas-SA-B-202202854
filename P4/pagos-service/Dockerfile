# ── STAGE 1: dependencias ────────────────────────────────────────────
FROM python:3.12-slim AS deps
WORKDIR /app
COPY requirements.txt .
# Instala en una carpeta local para copiarla a la imagen final
RUN pip install --no-cache-dir --prefix=/install -r requirements.txt

# ── STAGE 2: imagen final ────────────────────────────────────────────
FROM python:3.12-slim AS runner
WORKDIR /app

# Usuario no-root
RUN addgroup --system appgroup && adduser --system --ingroup appgroup appuser

# Copiar dependencias instaladas desde stage anterior
COPY --from=deps /install /usr/local

# Copiar código fuente
COPY app ./app
COPY run.py .

RUN mkdir -p /tmp && chown appuser:appgroup /tmp

USER appuser

EXPOSE 5002
CMD ["python", "run.py"]