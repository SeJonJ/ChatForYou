FROM node:24.22.2-alpine@sha256:a34ab6d7f6f4813f4d0c5469d74685604b962fbdbf5793a7bc7b4998ecb867c8 AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# 설정 확정이 빌드보다 먼저 와야 한다. 순서가 바뀌면 dist 에 로컬 설정이 실린다.
RUN npm run prod
RUN npm run build

FROM node:24.22.2-alpine@sha256:a34ab6d7f6f4813f4d0c5469d74685604b962fbdbf5793a7bc7b4998ecb867c8 AS runtime
WORKDIR /app
# server.js 는 Node 내장 모듈만 쓰므로 런타임에 node_modules 가 필요 없다.
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server.js ./server.js
ENV BASE_PATH=/chatforyou
# 정적 파일만 읽으므로 root 권한이 필요 없다.
USER node
EXPOSE 3000
CMD ["node", "server.js"]
