# 0004: Trunk-based development, releases from tags

## Status
Accepted

## Context
One small team, one deployable web app and two mobile apps.

## Decision
`main` is the only long-lived branch. Changes arrive by pull request. The web app deploys on every merge. The mobile apps release when a tag `vX.Y.Z` (or `vX.Y.Z-rcN`) is pushed on `main`: `release.yml` derives the version code from the tag (`tools/ci/version-code.sh`), uploads to Play internal testing and TestFlight, and publishes a GitHub Release. Promotion to the public stores is done by hand in each console.

## Consequences
No release branches. A fix for a released version ships as the next patch version from `main`. Web and apps are not versioned together.
