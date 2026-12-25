# AGENTS.md

Working agreement for any agent in this repo. Vocabulary: [GLOSSARY.md](GLOSSARY.md). Design: [docs/data-model.md](docs/data-model.md), [docs/adr/](docs/adr/). Backlog: [docs/roadmap.md](docs/roadmap.md).

## Rules

- **Undone work gets a GitHub issue in the same session**: gaps you chose to leave, bugs you saw, things you could not verify. This repo is public: no personal data and no unfixed security detail in issues.
- Branch from `main`, open a PR, merge on green CI.
- A change to behaviour lands on **web and mobile** (the `QaBackend` contract has both implementations).
- Web dictionaries are the source of UI text. After editing `web/src/lib/i18n/`, run `node tools/gen-kotlin-strings.mjs` or CI fails.
- Invariants live in `firebase/firestore.rules` (no Cloud Functions). A rules change needs a test in `firebase/tests/`.
- Never point tests or seed scripts at the production project.
- Verify on the emulators before calling something done ([docs/testing.md](docs/testing.md)).

## Traps

- GitLive `FieldValue.increment(Int)` sends a double; `qCount` must be written as an int.
- iOS simulator builds are signed ad hoc. `CODE_SIGNING_ALLOWED=NO` breaks Firebase Auth silently.
- SvelteKit 3 needs TypeScript 5 and takes its config inside the Vite plugin.
