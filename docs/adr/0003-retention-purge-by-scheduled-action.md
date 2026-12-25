# Retention purge runs as a scheduled GitHub Action

Attendees are told their identities are erased after 90 days. Firestore TTL policies need billing, and the project stays on Spark without Cloud Functions ([ADR 0002](0002-no-cloud-functions-rules-enforced-invariants.md)). So a GitHub Action runs `firebase/purge.mjs` daily with the Admin SDK, authenticated by Workload Identity Federation (no long-lived key). This is the one piece of server-side code in the system. The cost is that erasure depends on GitHub running the schedule, so the run can also be done by hand.

## Considered Options

- **TTL policies**: need billing, and would not remove accounts.
- **Scheduled Cloud Function**: needs Blaze.
- **A button the organizer presses**: cannot keep a promise nobody remembers.
