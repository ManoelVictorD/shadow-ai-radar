# Shadow AI Radar — imagem Docker
# Multi-stage: build (com toolchain nativa p/ better-sqlite3) → runtime mínimo.
# Roda como usuário não-root; nenhum segredo na imagem (não há segredo no projeto).
#
# Imagem base PINADA POR DIGEST (baseline A17): o digest abaixo é o da lista
# de manifestos da tag `node:24.24.0-bookworm-slim` (multi-arquitetura), conferido
# em 2026-12-10 na API do Docker Hub (mesmo valor em `24.24.0-bookworm-slim` e
# `24-bookworm-slim`). Node 20 está EOL sem correção (baseline A32 v2.7). Para atualizar a base,
# buscar o digest atual da tag e trocar o valor aqui (o Dependabot não
# atualiza digest de Dockerfile automaticamente).

FROM node:24.24.0-bookworm-slim@sha256:115c0283a4266dd3efe6c0cd3841738842d8fd66fb8b4fd2eebbaee2ff7d27b8 AS build
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
    && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json .npmrc ./
RUN npm ci --legacy-peer-deps
COPY tsconfig.json vite.config.ts ./
COPY src ./src
COPY panel-src ./panel-src
RUN npm run build \
    && npm prune --omit=dev --legacy-peer-deps

FROM node:24.24.0-bookworm-slim@sha256:115c0283a4266dd3efe6c0cd3841738842d8fd66fb8b4fd2eebbaee2ff7d27b8 AS runtime
ENV NODE_ENV=production
WORKDIR /app
# Atualiza os pacotes Debian da imagem base (corrige as CVEs do sistema
# operacional encontradas pelo Trivy) e remove o npm/corepack do runtime:
# o app roda só com `node`; os pacotes empacotados com o npm (tar, glob,
# cross-spawn...) carregavam vulnerabilidades HIGH/CRITICAL para a imagem.
RUN apt-get update && apt-get upgrade -y && rm -rf /var/lib/apt/lists/* \
    && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
    && rm -f /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack
RUN groupadd -r radar && useradd -r -g radar radar \
    && mkdir -p /app/data && chown -R radar:radar /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/package.json ./package.json
USER radar
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>{process.exit(r.ok?0:1)}).catch(()=>process.exit(1))"
CMD ["node", "dist/server.js"]
