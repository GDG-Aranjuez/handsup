# Runbook: Retention purge

What Attendees generate for an Event is erased 90 days after its last Talk ends ([ADR 0003](../adr/0003-retention-purge-by-scheduled-action.md)). Arm it before the next Event that collects attendee data (the app was not used at FresON Fest 2026).

| Erased | Kept |
| --- | --- |
| Questions, Answers, Votes, Pseudonym claims, attendee profiles, speaker links and sessions | Event, Rooms, Talks, organizers |
| `users/{uid}` and anonymous accounts of people in no other Event | Google and e-mail accounts |

Export the CSV (Setup → Data) first if the organizers want a record.

## Run it by hand (needs no CI secrets)

```sh
gcloud auth application-default login   # as a project owner
gcloud auth application-default set-quota-project handsup-5f58e   # Auth calls need it with a user login
cd firebase && pnpm install
node purge.mjs --project handsup-5f58e            # dry run: prints counts
node purge.mjs --project handsup-5f58e --as-of 2027-01-23   # preview what will be due then
node purge.mjs --project handsup-5f58e --apply    # deletes
```

A run stops at 5,000 deletes to stay inside the Spark quota. Run it again the next day until it no longer reports the cap.

## Scheduled run

`.github/workflows/purge.yml` runs daily. It needs these repository variables (`tools/owner-setup.sh` creates them):

| Variable | |
| --- | --- |
| `GCP_WIF_PROVIDER` | Workload Identity provider; without it the run only warns |
| `GCP_PURGE_SERVICE_ACCOUNT` | service account with `roles/datastore.user` and `roles/firebaseauth.admin` |
| `PURGE_APPLY` | `true` once a dry run has been reviewed |

The job re-enables its own schedule, so the 60-day inactivity rule should not switch it off. That has not been observed yet: check the Actions tab a few days before a due date.

## Limits

- An Event with no Talks is skipped, because its end is unknown.
- Adding a later Talk to an old Event postpones its purge.
- Anonymous accounts that never joined an Event hold no data and are left in place.
