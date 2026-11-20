#!/bin/bash
# First start of an empty volume: one database and one role per service. A role can open its own database only.
set -euo pipefail
password="$(cat /run/secrets/db_password)"
for service in iam content community; do
    psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" <<SQL
CREATE ROLE $service LOGIN PASSWORD '$password';
CREATE DATABASE $service OWNER $service;
REVOKE CONNECT ON DATABASE $service FROM PUBLIC;
SQL
done
