FROM node:20-alpine

WORKDIR /app

RUN apk add --no-cache python3

COPY package*.json ./
RUN npm ci

COPY . .

ENV NODE_ENV=production
ENV PORT=3001

EXPOSE 3001

CMD ["npm", "start"]
