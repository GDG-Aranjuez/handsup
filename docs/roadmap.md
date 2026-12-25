# Roadmap: production ready

This is the work that turns the MVP into a product that can run Events. The app has not been used at a real one yet (not at FresON Fest 2026). Open work is tracked in the [Production ready](https://github.com/GDG-Aranjuez/handsup/milestone/1) milestone.

## Decisions

| Area | Decision |
| --- | --- |
| Plan | Stay on Firebase Spark, no Cloud Functions ([ADR 0002](adr/0002-no-cloud-functions-rules-enforced-invariants.md)) |
| Retention | A scheduled GitHub Action erases Attendee data 90 days after an Event ends (TTL policies need billing). It runs daily |
| Crash reporting | Sentry on web and mobile, no personal data, off without a DSN. Web scrubs speaker keys and e-mails; the apps report native crashes only for now |
| Branching | Trunk-based; a `vX.Y.Z` tag releases |
| Stores | Public Google Play and App Store releases through fastlane |
| CI | Own workflows; adopt the shared kmp-template action once it has a public, tagged release |
| Firebase | Rules and indexes deploy from CI after approval |
| App Check | Monitor for one Event, then enforce |

## Open

- Public domain: undecided. It blocks store submission and the final API key referrers.

## Status (2026-12-25)

Built and merged: retention purge, bug fixes, error page and crash reporting, quality gates, governance, rules deploy from CI, mobile release hardening, tag releases.

Waiting on the owner (`tools/owner-setup.sh`): purge credentials and arming (before the next Event), release keystore, API key restrictions, Sentry projects, CodeRabbit, Play and Apple accounts.

Not yet run for real: the purge against production, the rules deploy, the release workflow, Sentry events.
