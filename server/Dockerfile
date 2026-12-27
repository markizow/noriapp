FROM node:24-slim
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev
COPY server.js ./
ENV DB=/data/nori.db TRUST_PROXY=1
CMD ["node","server.js"]
