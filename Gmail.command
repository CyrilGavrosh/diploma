#!/bin/zsh
set -e
cd "$(dirname "$0")"
.venv/bin/python backend/setup_gmail.py
