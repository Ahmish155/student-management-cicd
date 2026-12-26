# Image of the web application. The dist folder comes from the Build stage.
FROM node:22-alpine

ENV NODE_ENV=production STATIC_DIR=dist
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY server.js ./
COPY dist ./dist

USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=5s --retries=6 \
  CMD wget -qO- http://127.0.0.1:3000/ready || exit 1
CMD ["node", "server.js"]
