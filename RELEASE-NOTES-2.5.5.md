# Money Tracker v2.5.5 — Transfer Account Search

## Changes
- Added search fields beside the From and To account selectors in the transaction form.
- Account selectors are sorted alphabetically (A–Z).
- Typing filters the corresponding account list by account/institution name.
- Preserved the existing `from`, `to`, `sfrom`, and `sto` select IDs and the existing Firestore account IDs and transaction schema.
- Bumped the app version and service-worker cache version.

## Release checks
- ZIP integrity and JavaScript syntax should be checked before deployment.
- Test normal income/expense entry, transfers in both directions, editing an existing transfer, and Android TWA behavior against a test account before public release.
