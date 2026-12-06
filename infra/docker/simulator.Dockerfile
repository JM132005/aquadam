FROM node:22-alpine
WORKDIR /app
COPY apps/simulator/src ./src
COPY apps/simulator/package.json ./
EXPOSE 4100
CMD ["node", "src/main.mjs"]
