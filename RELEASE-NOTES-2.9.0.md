# Money Tracker 2.9.0 — Premium Friendly UI Refresh

## UI updates
- Applied a consistent, calmer visual system across dashboard, accounts, records, schedules, budgets, Zakat, reports, and settings.
- Refined typography, spacing, card hierarchy, form controls, responsive layouts, focus states, and reduced-motion behavior.
- Improved mobile navigation so all sections remain reachable on narrow screens.
- Moved the StockPulse read-only portfolio panel below the normal institution and account list so everyday accounts appear first.
- Preserved the existing account, record, budget, schedule, Zakat, report, backup, admin, and StockPulse integration logic and data model.
- Bumped the service-worker cache version so deployed clients fetch the updated UI assets.

## Validation
- JavaScript syntax check passed.
- HTML parser check passed.
- No duplicate HTML IDs detected.
- ZIP integrity check passed after packaging.

A real-device and Firebase/StockPulse staging smoke test is still recommended before publishing.
