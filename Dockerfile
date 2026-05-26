# --- Stage 1: Build the React frontend on native platform ---
FROM --platform=$BUILDPLATFORM node:20-alpine AS frontend-builder
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# --- Stage 2: Build the Go backend on native platform ---
FROM --platform=$BUILDPLATFORM golang:1.23-alpine AS backend-builder
ARG TARGETOS
ARG TARGETARCH
WORKDIR /app/backend-go
COPY backend-go/go.mod backend-go/go.sum ./
RUN go mod download
COPY backend-go/ ./
# Cross-compile for the target architecture
RUN CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH go build -o /app/server main.go
RUN CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH go build -o /app/importmlk cmd/importmlk/main.go

# --- Stage 3: Final runtime container for target platform ---
FROM alpine:latest
RUN apk add --no-cache sqlite libc6-compat ca-certificates
WORKDIR /app
COPY --from=backend-builder /app/server /app/server
COPY --from=backend-builder /app/importmlk /app/importmlk
COPY --from=frontend-builder /app/frontend/dist /app/frontend/dist

# Copy the seed database from the repository root
COPY db.sqlite3 /app/seed-db.sqlite3

# Set environment variables
ENV PORT=8080
ENV STATIC_DIR=/app/frontend/dist
ENV DB_PATH=/data/db.sqlite3

EXPOSE 8080

# Check if DB exists in volume, if not, copy seed DB, then run server
CMD ["sh", "-c", "if [ ! -f /data/db.sqlite3 ]; then cp /app/seed-db.sqlite3 /data/db.sqlite3; fi; exec /app/server"]
