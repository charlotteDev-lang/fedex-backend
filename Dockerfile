FROM node:20-alpine

WORKDIR /app

# Copy backend package files and install
COPY package*.json ./
RUN npm ci --only=production

# Copy backend code
COPY . .

# Copy frontend build
COPY fedex-track/ ../fedex-track/

EXPOSE 5000

ENV NODE_ENV=production
ENV PORT=5000

CMD ["node", "server.js"]
