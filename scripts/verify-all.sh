#!/usr/bin/env bash
# Local fixture-only verification for Linux/macOS. No production access.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
skip_flutter=0
skip_integration=0
browser=0
for arg in "$@"; do
  case "$arg" in
    --skip-flutter) skip_flutter=1 ;;
    --skip-integration) skip_integration=1 ;;
    --browser) browser=1 ;;
    -h|--help)
      printf '%s\n' 'Usage: bash scripts/verify-all.sh [--skip-flutter] [--skip-integration] [--browser]'
      exit 0 ;;
    *) printf 'Unknown option: %s\n' "$arg" >&2; exit 2 ;;
  esac
done
command -v node >/dev/null || { echo 'Node.js 22+ is required.' >&2; exit 1; }
node -e 'if (Number(process.versions.node.split(".")[0]) < 22) { console.error("Node.js 22+ is required."); process.exit(1); }'
command -v npm >/dev/null || { echo 'npm is required.' >&2; exit 1; }
if (( !skip_flutter )); then
  command -v flutter >/dev/null || { echo 'Flutter is required; or use --skip-flutter.' >&2; exit 1; }
fi
check() {
  local title="$1" dir="$2"; shift 2
  printf '\n>>> %s\n' "$title"
  (cd "$ROOT/$dir" && "$@")
  printf 'PASS: %s\n' "$title"
}
check 'Backend dependencies' backend npm install --no-audit --no-fund
check 'Backend unit tests' backend npm test
if (( !skip_integration )); then
  check 'Disposable MongoDB and Firebase fixtures' backend env MONGOMS_VERSION=7.0.24 npm run test:integration
fi
check 'Web dependencies' web npm install --no-audit --no-fund
check 'Web unit tests' web npm test
check 'Web production build and lazy chunks' web npm run build
if (( browser )); then
  check 'Install Chromium' web npx --no-install playwright install chromium
  check 'Isolated web browser tests' web npm run test:browser
fi
if (( !skip_flutter )); then
  check 'Flutter dependencies' mobile flutter pub get
  check 'Flutter analysis' mobile flutter analyze
  check 'Flutter tests' mobile flutter test
fi
printf '\nALL REQUESTED CHECKS PASSED.\n'
printf '%s\n' 'Live privileged-role, physical phone and production acceptance remain separate.'
