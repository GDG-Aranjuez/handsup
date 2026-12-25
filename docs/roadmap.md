# Roadmap: production ready

FresON Fest 2026 (2026-10-24) was the first Event. This is the work that turns the MVP into a product that can run more Events. Open work is tracked in the [Production ready](https://github.com/GDG-Aranjuez/handsup/milestone/1) milestone.

## Decisions

| Area | Decision |
| --- | --- |
| Plan | Stay on Firebase Spark, no Cloud Functions ([ADR 0002](adr/0002-no-cloud-functions-rules-enforced-invariants.md)) |
| Retention | A scheduled GitHub Action erases Attendee data 90 days after an Event ends (TTL policies need billing). It runs daily |
| Crash reporting | Sentry on web and mobile, no personal data, Question text scrubbed, off without a DSN |
| Branching | Trunk-based; a `vX.Y.Z` tag releases |
| Stores | Public Google Play and App Store releases through fastlane |
| CI | Shared setup copied into `.github/actions/` until kmp-template is public |
| Firebase | Rules and indexes deploy from CI after approval |
| App Check | Monitor for one Event, then enforce |

## Open

- Public domain: undecided. It blocks store submission and the final API key referrers.
