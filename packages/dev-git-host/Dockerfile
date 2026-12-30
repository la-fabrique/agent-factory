FROM node:24.11-alpine
# git keeps the repositories; openssl makes the certificate.
RUN apk add --no-cache git openssl
WORKDIR /app
COPY package.json ./
COPY src ./src
# The volume that shares the certificate starts as this folder, owner included.
RUN mkdir /certificates && chown node:node /certificates
USER node
EXPOSE 443 8080
CMD ["node", "src/server.ts"]
