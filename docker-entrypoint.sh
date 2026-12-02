#!/bin/sh
set -e

# The dashboard account comes from the environment; upsert also runs pending migrations.
/pb/pocketbase superuser upsert "$PB_SUPERUSER_EMAIL" "$PB_SUPERUSER_PASSWORD" --dir=/pb/pb_data

exec /pb/pocketbase serve --http=0.0.0.0:8080 --dir=/pb/pb_data
