#!/usr/bin/env bash
# Text für das GitHub-Release: release-notizen/<version>.md plus Installationshinweis passend zur Signatur.
# Aufruf: tools/release-notizen.sh <version> <release|debug>
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
V="$1"; SIGNATUR="${2:-debug}"; DATEI="$ROOT/release-notizen/$V.md"
if [ -f "$DATEI" ]; then cat "$DATEI"; else echo "Coolermaster $V"; fi
printf '\n### Installation\n`Coolermaster-%s.apk` herunterladen und auf dem Android-Gerät installieren (Installation aus unbekannten Quellen erlauben). Die Web-App läuft unter GitHub Pages auch als PWA.\n' "$V"
if [ "$SIGNATUR" != release ]; then
  printf '**Hinweis:** Die APK ist mit dem öffentlichen Debug-Schlüssel signiert und nur zum Testen gedacht.\n'
fi
