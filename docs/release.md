# Releasing the apps

1. Move the `Unreleased` notes in `CHANGELOG.md` under `## X.Y.Z` and merge.
2. `git tag vX.Y.Z && git push origin vX.Y.Z` on that commit.
3. Watch the *Release* workflow. A skipped job means its secrets are missing.
4. In Play Console (the upload is a draft) and App Store Connect, try the build, then promote it by hand.

## Secrets (environment `release`, deploys from `v*` tags only)

`tools/owner-setup.sh` sets them.

| Secret | For |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` | signing |
| `PLAY_SERVICE_ACCOUNT_JSON` | Play upload |
| `ASC_KEY_P8`, `ASC_KEY_ID`, `ASC_ISSUER_ID`, `APPLE_TEAM_ID` | TestFlight (API key with the Admin role, needed for cloud signing) |

Repository variables `SENTRY_DSN_ANDROID` and `SENTRY_DSN_IOS` turn on crash reporting.

## Before the public stores

The first Play upload of a new app is made by hand in Play Console. Store review also needs the open store-requirement issues (account deletion, report and block), screenshots, a privacy policy URL and the domain decision.

The pipeline has not run against real store accounts yet.
