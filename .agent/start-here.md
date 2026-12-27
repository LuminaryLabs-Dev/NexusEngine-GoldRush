# Start Here

Active project spine: [.agent/gold-rush-spine-v0.0.1.jsonl](gold-rush-spine-v0.0.1.jsonl). Read entry first.


Status: active

## Purpose

Use this lowercase file as the canonical agent-it entrypoint for `NexusEngine-GoldRush`.

The older repo-specific start packet remains `.agent/START_HERE.md` for compatibility. Read it after this file, but keep new agent-it routing in this lowercase file.

## Read Order

1. `AGENTS.md`
2. `README.md`
3. `memory.md`
4. `.agent/agent-it-operating-contract.md`
5. `.agent/START_HERE.md`
6. `.agent/intention.md`
7. `.agent/workflow.md`
8. `.agent/memory.md`
9. `.agent/goal.md`
10. `.agent/version-rebuild-loop/README.md`
11. `.agent/version-rebuild-loop/current-version.md`
12. `.agent/version-rebuild-loop/version-matrix.md`
13. `.agent/version-rebuild-loop/promotion-rules.md`
14. `.agent/version-rebuild-loop/v0.0.1-baseline.md`
15. the newest version audit or packet named by `.agent/version-rebuild-loop/current-version.md`
16. `.agent/goal-packets/05-aaa-100-step-roadmap.md`
17. `.agent/goal-packets/`
18. `.agent/research/aaa-100/README.md`
19. `.agent/research/aaa-100/data-matrix.md`
20. `.agent/research/aaa-100/continuous-audit-index.md`
21. `.agent/research/aaa-100/lessons-matrix.md`
22. `.agent/feedback.md`
23. `.agent/feedback/`
24. `.agent/feedback-packets/`
25. `.agent/active/`
26. `.agent/research/`
27. `.agent/perspectives/`
28. `.agent/audits/`

## Current Operating Summary

- Build a high-fidelity wild-west extraction battle royale in this repo only.
- Follow `AGENTS.md` and `.agent/agent-it-operating-contract.md` as the durable agent entry contract.
- Follow the strict full-version rebuild loop before implementation.
- The newest version is the default work target for every turn.
- A version is a complete rebuild attempt from the ground up, not a patch on the previous app.
- Each turn either improves the newest version or increments only when the newest version is stuck, flawed, overcomplicated, fake, or carrying bad assumptions.
- Carry forward only validated parts, validated contracts, current lessons, current design docs, and current roadmap goals.
- Do not create `v0.0.2` until `v0.0.1` has a clear continue-or-increment decision.
- Use NexusRealtime-style domain kits as the architecture, not ad hoc renderer/app logic.
- Keep generic reusable kits in the local incubator until they are proven promotable.
- Keep GoldRush-specific orchestration in GoldRush custom kits.
- Treat legacy Unity assets/audio as copied evidence until they pass sanitation, license, human review, and approved-runtime promotion gates.
- Use local/public screenshots for regular state audits; use video only for camera, movement, pulsing, train, and interaction timing issues.
- Update `.agent/change-log.md` after meaningful agent workspace or repo changes.

## First Question For Any New Work

What is the newest version, what does its audit say, and should this turn continue it or increment?
