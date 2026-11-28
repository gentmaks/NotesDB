# CI/CD design

## Continuous integration: implemented

The GitHub Actions workflow at `.github/workflows/ci.yml` runs on every pull
request, every push to `main`, and manual dispatch. It:

1. Checks the syntax of `run-local.sh`.
2. Starts disposable PostgreSQL and Silo services through Docker Compose.
3. Creates the local `notesdb` bucket.
4. Installs the backend development dependencies with Python 3.12.
5. Runs the full backend integration suite.

The test fixtures explicitly select the local `notesdb_test` database and
local Silo endpoint. CI never receives `AWS_PROFILE`, AWS credentials, or the
development S3 bucket name, so a pull request cannot read or modify real AWS
data. The workflow has only `contents: read` permission.

The frontend Vite scaffold is not part of this gate yet: the product's current
development UI is the static page served by the backend, and the Vite project
does not yet have a committed lockfile. Add a lockfile and a production
frontend build before making a frontend build a required CI check.

## Continuous delivery: intentionally pending

A deploy workflow would be misleading today because the project has no
selected production compute target, Dockerfile, container registry, managed
PostgreSQL instance, or infrastructure definition. CI validates the code; it
does not deploy it anywhere.

Before enabling CD, make these decisions and add them as separate, reviewable
changes:

1. Choose the production runtime. An AWS-oriented path is ECR plus ECS
   Fargate, which can later run the API and a separate processing worker.
2. Add a production Dockerfile and define how migrations run exactly once per
   deployment.
3. Provision production PostgreSQL, a private S3 bucket, networking, logs,
   backups, and application/task roles through reviewed infrastructure code.
4. Create `staging` and `production` GitHub Environments with required
   reviewers for production.
5. Configure a dedicated AWS deploy role that trusts only this repository,
   selected branch or environment, and GitHub's OIDC provider.
6. Add a manual staging deployment first, then promote a tested image digest
   to production after approval.

Use GitHub OIDC and short-lived AWS credentials for deployment rather than
long-lived AWS access-key secrets. The eventual deployment job should request
`id-token: write` only in that job; the current CI workflow deliberately does
not have that permission.

## Repository setup after the workflow is merged

In GitHub repository settings, protect `main` and require the **Backend
integration tests** status check before merging. That turns this workflow into
a merge gate while still allowing the local development process to remain
fast.
