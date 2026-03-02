# Multi-stage Dockerfile for Vite + React + Nginx
FROM node:20-alpine AS builder

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm install

# Copy source and build
COPY . .

# Build the application - with safety check
RUN npm run build || (echo "BUILD FAILED" && exit 1)

# Production stage
FROM nginx:stable-alpine

# Copy the build output from the builder stage
COPY --from=builder /app/dist /usr/share/nginx/html

# COPY OUR CUSTOM NGINX CONFIG (The Fix for 404 Refresh)
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
