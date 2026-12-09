FROM node:24.11-alpine
WORKDIR /app
COPY package.json ./
COPY src ./src
USER node
ENV ADMIN_PORT=15000
EXPOSE 15000
CMD ["node", "src/server.ts"]
