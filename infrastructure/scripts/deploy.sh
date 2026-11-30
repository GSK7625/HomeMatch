#!/usr/bin/env bash
set -euo pipefail

echo "=== [HomeMatch] Starting Production Deployment ==="

COMPOSE_FILES="-f compose.yaml -f compose.prod.yaml"
IMAGE_TAG="${IMAGE_TAG:-latest}"
HEALTH_URL="${HEALTH_URL:-http://127.0.0.1:${API_PORT:-5000}/health}"
HEALTH_RETRIES="${HEALTH_RETRIES:-24}"
HEALTH_INTERVAL="${HEALTH_INTERVAL:-5}"

# Ensure .env exists (never auto-create production secrets from .env.example)
if [ ! -f .env ]; then
    echo "ERROR: .env file not found. Create .env with production secrets before deploying."
    exit 1
fi

# Capture previously running image IDs for deterministic rollback (works even if :latest tag is overwritten)
PREV_BACKEND_IMAGE=$(docker inspect --format='{{.Image}}' homematch-backend 2>/dev/null || true)
PREV_FRONTEND_IMAGE=$(docker inspect --format='{{.Image}}' homematch-frontend 2>/dev/null || true)

# Backup database before applying new release / EF Core migrations
if docker ps --format '{{.Names}}' | grep -q '^homematch-db$'; then
    if [ -x ./infrastructure/scripts/backup.sh ]; then
        echo "Running pre-deployment database backup..."
        ./infrastructure/scripts/backup.sh
    elif [ -f ./infrastructure/scripts/backup.sh ]; then
        echo "Running pre-deployment database backup..."
        bash ./infrastructure/scripts/backup.sh
    fi
fi

export IMAGE_TAG
echo "Pulling prebuilt GHCR images (IMAGE_TAG=${IMAGE_TAG})..."
docker compose ${COMPOSE_FILES} pull backend frontend

echo "Restarting services without local build..."
docker compose ${COMPOSE_FILES} up -d --no-build --remove-orphans

echo "Refreshing nginx upstream DNS resolution..."
docker compose ${COMPOSE_FILES} restart nginx

echo "Verifying backend health at ${HEALTH_URL}..."
HEALTHY=false
for i in $(seq 1 "${HEALTH_RETRIES}"); do
    if curl -fsS --max-time 5 "${HEALTH_URL}" >/dev/null 2>&1; then
        HEALTHY=true
        break
    fi
    echo "Waiting for backend healthcheck (${i}/${HEALTH_RETRIES})..."
    sleep "${HEALTH_INTERVAL}"
done

if [ "${HEALTHY}" != "true" ]; then
    echo "ERROR: Healthcheck failed after ${HEALTH_RETRIES} attempts!"
    if [ -n "${PREV_BACKEND_IMAGE}" ] && [ -n "${PREV_FRONTEND_IMAGE}" ]; then
        echo "Rolling back to previous images:"
        echo "  Backend:  ${PREV_BACKEND_IMAGE}"
        echo "  Frontend: ${PREV_FRONTEND_IMAGE}"
        BACKEND_IMAGE="${PREV_BACKEND_IMAGE}" FRONTEND_IMAGE="${PREV_FRONTEND_IMAGE}" \
            docker compose ${COMPOSE_FILES} up -d --no-build --pull never --remove-orphans
        docker compose ${COMPOSE_FILES} restart nginx
        echo "Rollback completed."
    else
        echo "No previous images recorded for rollback."
    fi
    docker compose ${COMPOSE_FILES} logs --tail=50 backend
    exit 1
fi

docker compose ${COMPOSE_FILES} ps
echo "=== [HomeMatch] Deployment Completed Successfully (IMAGE_TAG=${IMAGE_TAG})! ==="
