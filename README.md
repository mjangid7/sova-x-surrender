# SOVA

A calm relationship super-app for Indian adults: **Me · Learn · Coach · Us · Match**.

SOVA helps you understand yourself first, learn how relationships actually work,
talk to a coach that remembers only what you allow, grow with a partner in a
private shared space, and — when you're single and ready — meet people who
share your values.

## Principles

- **Privacy by architecture.** Private data, partner-shared data and coach data
  live behind separate database schemas and roles. The coach cannot read
  partner-shared data; the mediator cannot read private data.
- **Default-off consent.** Nothing is shared with a partner, family member or
  match unless you explicitly opt in, per share, revocably.
- **Safety first.** Crisis messages skip the AI model and return fixed
  helpline responses (Tele-MANAS 14416 · 112 · 181).
- **Nothing fake ships.** No sample-data screens, stub features or dev
  fallbacks in production. Ever.

## Status

Phase 0 — Foundation. This repository is the unified implementation, seeded
from the `surrender-app` codebase and rebranded as SOVA, with modules ported
from the earlier `sova` codebase. Both predecessor repositories are read-only
reference and are not modified by work here.

Phasing: Me + Learn + Coach closed beta first, then Us (with paywall), then
Match last behind layered verification and a safety gate.

## Documents

- [PRD and implementation roadmap](docs/prd-and-roadmap.md)
- [Decision log (Q1–Q8)](docs/decisions.md)
- [Parity analysis and super-app blueprint](docs/parity-and-super-app-blueprint.md)
- [Phase 0 checklist](docs/phase-0-checklist.md)
- [Kill-list audit](docs/kill-list-audit.md)
- [Environments and deploys](docs/ops/environments.md)
- [Launch checklist](docs/ops/launch-checklist.md)
- [Helplines](docs/ops/helplines.md)

Pre-unification Surrender-era docs (founding docs 01–11, implementation plans,
pitch deck) were deleted in the Phase 0 docs sweep; they remain in git history.
The PRD above is the live product document.
