#!/usr/bin/env bash
# Lance le configurateur en local : http://localhost:8765  (gzip + cache HTTP ; « ./serve.sh 9000 » pour un autre port)
cd "$(dirname "$0")" && exec python3 tools/serve.py "${1:-8765}"
