#!/usr/bin/env bash
# Start NotesDB with local PostgreSQL and the configured object storage.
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
  echo "Missing .env. Create it with this project's Docker and storage settings." >&2
  exit 1
fi

if [[ ! -f backend/.env ]]; then
  echo "Missing backend/.env. Create it with the backend's database and storage settings." >&2
  exit 1
fi

backend_env_value() {
  local name="$1"
  local value

  value="$(awk -v name="$name" '
    /^[[:space:]]*#/ { next }
    {
      line = $0
      sub(/^[[:space:]]*/, "", line)
      if (line ~ "^" name "=") {
        value = substr(line, length(name) + 2)
      } else if (line ~ "^export[[:space:]]+" name "=") {
        sub("^export[[:space:]]+" name "=", "", line)
        value = line
      }
    }
    END { print value }
  ' backend/.env)"
  value="${value%$'\r'}"

  if [[ ${#value} -ge 2 && ${value:0:1} == '"' && ${value: -1} == '"' ]]; then
    value="${value:1:${#value}-2}"
  elif [[ ${#value} -ge 2 && ${value:0:1} == "'" && ${value: -1} == "'" ]]; then
    value="${value:1:${#value}-2}"
  fi
  printf '%s' "$value"
}

effective_backend_setting() {
  local name="$1"
  local configured_value
  configured_value="$(backend_env_value "$name")"

  # app.config loads dotenv with override=False, so a value explicitly exported
  # by the caller takes precedence over backend/.env.
  if [[ ${!name+x} ]]; then
    printf '%s' "${!name}"
  else
    printf '%s' "$configured_value"
  fi
}

resolve_login_profile() {
  local profile="$1"
  local source_profile
  local seen_profiles="|$profile|"
  local hops=0

  while [[ $hops -lt 8 ]]; do
    source_profile="$(aws configure get source_profile --profile "$profile" 2>/dev/null || true)"
    if [[ -z "$source_profile" ]]; then
      printf '%s' "$profile"
      return 0
    fi
    if [[ "$seen_profiles" == *"|$source_profile|"* ]]; then
      echo "AWS profile source_profile cycle detected at '$source_profile'." >&2
      return 1
    fi
    seen_profiles+="$source_profile|"
    profile="$source_profile"
    hops=$((hops + 1))
  done

  echo "AWS profile source_profile chain exceeds eight profiles." >&2
  return 1
}

prepare_aws_credentials() {
  local profile="$1"
  local region="$2"
  local login_profile
  local identity

  if ! command -v aws >/dev/null 2>&1; then
    echo "AWS CLI is required when S3_ENDPOINT_URL is blank. Install AWS CLI v2, then try again." >&2
    exit 1
  fi

  # Prevent previously exported local Silo credentials or endpoints from
  # overriding the role profile selected for this server process.
  export AWS_PROFILE="$profile"
  export AWS_REGION="$region"
  unset AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY AWS_SESSION_TOKEN AWS_SECURITY_TOKEN
  unset S3_ENDPOINT_URL

  if identity="$(aws sts get-caller-identity --profile "$profile" --region "$region" --query Arn --output text 2>/dev/null)"; then
    echo "AWS credentials are ready for profile '$profile' ($identity)."
    return 0
  fi

  login_profile="$(resolve_login_profile "$profile")" || exit 1
  echo "AWS credentials for '$profile' are unavailable or expired."
  echo "Opening AWS login for source profile '$login_profile'..."
  if ! aws login --profile "$login_profile"; then
    echo "AWS login did not complete. The server was not started." >&2
    exit 1
  fi

  if ! identity="$(aws sts get-caller-identity --profile "$profile" --region "$region" --query Arn --output text 2>/dev/null)"; then
    echo "AWS login completed, but role profile '$profile' is still unavailable." >&2
    echo "Check its source_profile, role trust policy, and permissions, then try again." >&2
    exit 1
  fi
  echo "AWS credentials are ready for profile '$profile' ($identity)."
}

s3_endpoint_url="$(effective_backend_setting S3_ENDPOINT_URL)"
aws_profile="$(effective_backend_setting AWS_PROFILE)"
aws_region="$(effective_backend_setting AWS_REGION)"
s3_bucket="$(effective_backend_setting S3_BUCKET)"

if [[ -z "$s3_bucket" ]]; then
  echo "S3_BUCKET must be set in backend/.env before starting the server." >&2
  exit 1
fi

if [[ -z "$s3_endpoint_url" ]]; then
  if [[ -z "$aws_profile" || -z "$aws_region" ]]; then
    echo "AWS storage requires AWS_PROFILE and AWS_REGION in backend/.env." >&2
    exit 1
  fi

  echo "Using AWS S3 bucket '$s3_bucket' in region '$aws_region'."
  prepare_aws_credentials "$aws_profile" "$aws_region"
  echo "Starting PostgreSQL..."
  docker compose up -d --wait db
else
  echo "Using local S3-compatible storage at '$s3_endpoint_url'."
  echo "Starting PostgreSQL and local object storage..."
  docker compose up -d --wait db minio
  docker compose run --rm create-bucket
fi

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
