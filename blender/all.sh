#!/bin/bash
# The whole model, from the scans to the app. About eight minutes.
set -e; cd "$(dirname "$0")"
for s in geom ao skinfix skin2 eyes2 fine addon props export_all depth content; do echo "== $s $(date +%T)"; python3 $s.py 2>&1 | grep -v "^Fra\|^Saved\|^Info\|^$" | tail -4; done; echo "== done $(date +%T)"
