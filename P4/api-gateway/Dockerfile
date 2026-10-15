# ── STAGE 1: dependencias ────────────────────────────────────────────
# Usamos la imagen completa para instalar (tiene más herramientas de build)
FROM node:20-alpine AS deps
WORKDIR /app
COPY package*.json ./
# --omit=dev: no instala nodemon ni otras devDependencies en producción
RUN npm ci --omit=dev

# ── STAGE 2: imagen final ────────────────────────────────────────────
# Imagen mínima — no incluye npm, npx, ni las herramientas de build
FROM node:20-alpine AS runner
WORKDIR /app

# Usuario no-root (requisito G de la práctica)
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

# Copiar solo lo necesario desde la etapa anterior
COPY --from=deps /app/node_modules ./node_modules
COPY src ./src
COPY package.json ./

# El filesystem es read-only en K8s; /tmp lo monta el chart como emptyDir
RUN mkdir -p /tmp && chown appuser:appgroup /tmp

USER appuser

EXPOSE 8080
CMD ["node", "-r", "./src/otel.js", "src/server.js"]