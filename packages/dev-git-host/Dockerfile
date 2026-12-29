FROM node:24.11-alpine
# git-daemon holds git http-backend, git's own server for its HTTP protocol.
RUN apk add --no-cache git git-daemon openssl
WORKDIR /app
COPY package.json ./
COPY src ./src
# The volume that shares the certificate starts as this folder, owner included.
RUN mkdir /certificates && chown node:node /certificates
USER node
EXPOSE 80 443 8080
CMD ["node", "src/server.ts"]
