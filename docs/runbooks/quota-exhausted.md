# Runbook: Firestore quota exhausted on event day

**Symptom**: Questions stop loading or submitting; clients show permission or resource-exhausted errors. Spark allows 50K reads and 20K writes per day.

**Fix** (takes a few minutes):

1. Open the Firebase console for the project → Usage and billing → upgrade to **Blaze**.
2. Set a budget alert at €5 in Google Cloud Billing.
3. Reload an admin client and submit a test Question to confirm recovery.

Do not deploy Cloud Functions as part of this fix; see ADR 0002.

## How many reads an Event costs

Estimate from the listeners each client opens; not measured in production.

| Per attendee, per talk | Reads |
| --- | --- |
| Opening the talk page: event, rooms, talks, own profile | about 16 with 2 rooms and 12 talks |
| Each question already there | 1 |
| Each later change to a question (new question, vote, status) | 1 |

So one talk costs about `attendees × (16 + questions + changes)`. With 100 attendees, 20 questions and 200 votes that is roughly 24,000 reads: **two busy talks can exhaust Spark's 50,000 for the day**. Reloads after 30 minutes and organizer screens add to it. Switch to Blaze before an Event of that size, not during it.
