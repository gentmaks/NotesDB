#!/usr/bin/env bash
# Start a complete local NotesDB development environment.
set -euo pipefail

project_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$project_dir"

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker is required. Install and start Docker Desktop, then try again." >&2
  exit 1
fi

if ! docker compose version >/dev/null 2>&1; then
  echo "Docker Compose v2 is required (docker compose)." >&2
  exit 1
fi

if ! command -v python3 >/dev/null 2>&1; then
  echo "Python 3 is required." >&2
  exit 1
fi

if [[ ! -f .env ]]; then
  cp .env.example .env
  echo "Created .env from .env.example"
fi

if [[ ! -f backend/.env ]]; then
  cp backend/.env.example backend/.env
  echo "Created backend/.env from backend/.env.example"
fi

echo "Starting PostgreSQL and local object storage..."
docker compose up -d --wait db minio
docker compose run --rm create-bucket

cd backend

if [[ ! -x .venv/bin/python ]]; then
  echo "Creating Python virtual environment..."
  python3 -m venv .venv
fi

echo "Installing backend dependencies..."
.venv/bin/python -m pip install -r requirements.txt

echo "Applying database migrations and seeding development data..."
.venv/bin/alembic upgrade head
.venv/bin/python -m app.seed_dev

echo "NotesDB is running at http://127.0.0.1:8000/"
echo "API documentation: http://127.0.0.1:8000/docs"
exec .venv/bin/python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
