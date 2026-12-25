#!/bin/zsh
set -eu
cd "$(dirname "$0")"
export PGPASSWORD="$(cat .local/password)"
export PGOPTIONS="-c default_transaction_read_only=on"
export PSQLRC="$PWD/docs/overview.psql"
exec /opt/homebrew/opt/postgresql@17/bin/psql -h 127.0.0.1 -p 55432 -U chance -d chance
