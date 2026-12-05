FROM node:24-slim
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY src ./src
COPY scripts ./scripts
COPY db ./db
RUN mkdir uploads && chown node:node uploads
USER node
EXPOSE 8000
ENV PORT=8000
CMD ["node", "src/server.ts"]
