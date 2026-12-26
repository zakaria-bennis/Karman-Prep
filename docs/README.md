# KarmanPrep — Documentation Index

Everything that's not application code lives here.

## Start here (new contributors)

- **[Handoff](./handoff.md)** — what Karman Prep is, who uses it, what's shipped, key product decisions
- **[Architecture](./architecture.md)** — system map + how the pieces fit together (with Mermaid diagram)
- **[CONTRIBUTING.md](../CONTRIBUTING.md)** _(repo root)_ — local setup, branching, PR conventions, gotchas

## Architecture decisions

Major technical choices and why we made them. Read these before deciding to do something differently.

- **[ADR index](./adr/README.md)** — full list + when-to-write-one guide
- [ADR 0001 — Per-session pay model](./adr/0001-per-session-tutor-pay.md)
- [ADR 0002 — Stripe Connect Express](./adr/0002-stripe-connect-express.md)
- [ADR 0003 — ChatGPT Custom GPT for question imports](./adr/0003-chatgpt-custom-gpt-imports.md)

## Operations & deployment

- **[Deployment — Cloudflare](./deployment-cloudflare.md)** — how the app ships to Cloudflare Workers via OpenNext (build, deploy, secrets, custom domains)
- **[If the site is down](./IF-THE-SITE-IS-DOWN.md)** — for the founder: how to tell, how to undo the last update, who to ask
- **[When a family asks for their money back](./HOW-TO-REFUND.md)** — for the founder: what each plan gets back, how to send it, what happens by itself
- **[Reconciliation](./reconciliation.md)** — billing / data reconciliation procedures
- **[Bugs](./bugs.md)** — known issues + reproduction notes

## Subject-matter docs

- **[Question import rules](./import.md)** — start here for import work
- **[Ingestion / routine](./ingestion/routine.md)** — production routine for the SAT question-import pipeline
- **[Ingestion / spec](./ingestion/spec.md)** — full schema + behavior spec for question imports
- **[Ingestion / question import process (2026-10-17)](./ingestion/question-import-process-2026-10-17.md)** — baseline released-exam import process: occurrence → review → dedup → private stage → seal → guarded publish → readback → ledger
- **[Ingestion / released-exam import — optimized workflow](./ingestion/released-exam-import-optimized-workflow.md)** — revised workflow: source registry, early corpus dedup, risk-tiered validation, difficulty 1–7 categorization, preflight lint, single-writer release loop
- **[Ingestion / released-exam import — current-state analysis](./ingestion/released-exam-import-current-state-analysis.md)** — evidence behind the optimized workflow: value stream, waste, GitHub main vs. `karman-release` drift, services matrix, yield math
- **[Recaps & payouts / phase-0 audit](./recaps-payouts/phase-0-audit.md)** — codebase audit + decisions made before building the recap-email + tutor-payout system

## Reference (non-markdown)

- **[reference/tutor-features.docx](./reference/tutor-features.docx)** — bulleted list of every feature in the tutor portal (compare against external feature proposals)
- **[reference/webpages-inventory.docx](./reference/webpages-inventory.docx)** — every page on karmanprep.com (existing + recommended additions, with priorities)

## Business plan & strategy

- **[business/](./business/)** — early business planning docs from the pre-rename "Strata" era. Kept for historical reference; brand has since changed to Karman Prep.

## Where else to look

- **[`/supabase/migrations/`](../supabase/migrations/)** — every SQL migration ever applied to the database, in numbered order
- **[`/scripts/`](../scripts/)** — admin / maintenance / seed scripts you run from the command line
- **[`/tools/question-imports/`](../tools/question-imports/)** _(planned)_ — Python pipeline + ChatGPT knowledge files for the SAT question import tooling
- **[`/src/`](../src/)** — application code (Next.js app, components, lib helpers)
