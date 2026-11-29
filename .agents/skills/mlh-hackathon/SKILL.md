---
name: mlh-hackathon
description: >-
  Run the full MLH Hackathon project workflow: Starter interview, steering files,
  security guardrails, one-by-one feature implementation with automated tests,
  cheat-sheet recovery commands, and 2-hour demo playbook. Use whenever starting,
  building, testing, pivoting, or demoing the MLH-hACKATHON project.
---

# MLH Hackathon Builder Skill

This skill adapts the 5-part Hackathon Kit workflow (Starter, Vibe Kit, Cheat Sheet, 2-Hour Playbook, Templates) into Antigravity's native rules, specs, skills, and hooks.

---

## Workflow Overview

1. **Starter Setup (Interview & Spec)**
   - Interview the user on: hackathon track, project idea, target user, preferred tech stack, and top 3 MVP features.
   - Populate `.agents/steering/product.md`, `.agents/steering/tech.md`, `.agents/steering/design-rules.md`, `README.md`, and `docs/specs/feature-01-*.md`.
   - Use [feature-spec-template.md](./resources/feature-spec-template.md) for every new feature.

2. **Vibe Kit (Working Rules, Guardrails & Five Hooks)**
   - Ensure `GEMINI.md`, `.geminiignore`, `.gitignore`, `.env.example`, and `.agents/hooks.json` are active.
   - Verify hooks block hardcoded secrets, guard destructive shell commands, and remind/check that tests pass before finishing a feature.

3. **One-by-One Feature + Test Loop (Core Build Loop)**
   - Build **strictly one feature at a time**:
     1. **Spec**: Write `docs/specs/<nn>-<feature>.md` with acceptance criteria.
     2. **Implement**: Write minimal, clean code in `src/` for that single feature.
     3. **Test**: Write unit/integration tests in `tests/` (happy path + >=2 edge/error cases).
     4. **Verify**: Run the full test suite and confirm 100% pass after the final edit.
     5. **Review**: Check `.agents/steering/reviewer-rubric.md` (optionally delegate a read-only `research` subagent review).
   - Commit or checkpoint working state before starting the next feature.

4. **Cheat Sheet & Recovery Modes**
   - When **stuck**, **broken**, **pivoting**, or at **demo time**, follow [commands-and-cheatsheet.md](./references/commands-and-cheatsheet.md).

5. **2-Hour Playbook & Demo Checklist**
   - Track hackathon timeboxes and run the final pre-demo verification in [two-hour-playbook.md](./references/two-hour-playbook.md).
