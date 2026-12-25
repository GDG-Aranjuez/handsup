#!/bin/bash
# Prints the Android versionCode of a release tag (ADR 0004):
#   major × 1000000 + minor × 10000 + patch × 100 + rc   (a final tag is rc 0)
# Exit 2 for anything that is not vX.Y.Z or vX.Y.Z-rcN with minor, patch and rc below 100.
#
# Usage: tools/ci/version-code.sh v1.1.0-rc4
set -euo pipefail

TAG="${1:-}"
if [[ ! "$TAG" =~ ^v([0-9]{1,3})\.([0-9]{1,2})\.([0-9]{1,2})(-rc([0-9]{1,2}))?$ ]]; then
  echo "version-code.sh: '$TAG' is not vX.Y.Z or vX.Y.Z-rcN" >&2
  exit 2
fi
# 10# forces base 10, so "08" is not an invalid octal literal.
echo $((10#${BASH_REMATCH[1]} * 1000000 + 10#${BASH_REMATCH[2]} * 10000 + 10#${BASH_REMATCH[3]} * 100 + 10#${BASH_REMATCH[5]:-0}))
