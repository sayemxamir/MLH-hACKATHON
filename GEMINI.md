# MLH-hACKATHON Project Rules (Always Active)

These rules apply at all times across this project, implementing the 5-part Hackathon Kit workflow in Antigravity:
1. **Starter & Steering** — Keep `README.md`, `docs/specs/`, and `.agents/steering/` accurate as the single source of truth.
2. **Vibe Kit Working Rules & Security Guardrails** — Enforced continuously alongside `.agents/hooks.json`.
3. **One-by-One Feature + Test Loop** — Never build multiple unverified features at once.
4. **Cheat Sheet & 2-Hour Playbook** — Use `.agents/skills/mlh-hackathon/` whenever pivoting, debugging, or preparing the demo.

---

## 1. One-by-One Feature + Test Protocol (Mandatory)

For every new feature or change:
1. **Spec first**: Create or update `docs/specs/<feature-slug>.md` with Goal, User Flow, Edge Cases, and Acceptance Criteria.
2. **Implement one feature only**: Keep changes focused on the single active feature. Do not refactor unrelated modules unless blocking.
3. **Write tests alongside the feature**: Add unit/integration tests covering the happy path and at least 2 edge/error cases.
4. **Run the full test suite**: Verify the new feature tests AND all previously passing tests pass after the final edit.
5. **Review against `.agents/steering/reviewer-rubric.md`** before moving to the next feature.

---

## 2. Standard Working Rules

- **Demoable increment first**: Always keep `main` in a runnable, demoable state.
- **Small, reversible steps**: Prefer clean, small modules over giant files.
- **No silent failures**: Surface actionable error states in UI/API responses and logs.
- **Verify after every edit**: Never claim a feature works or tests pass without running the command and observing output.
- **Scope discipline**: If a feature takes >20 minutes without progress, trigger the Cheat Sheet "Stuck" protocol (`.agents/skills/mlh-hackathon/references/cheat-sheet.md`).

---

## 3. Security Guardrails (Non-Negotiable)

- **Never commit or hardcode secrets**: API keys, tokens, passwords, and private keys must live in `.env` (gitignored) and be documented with dummy placeholders in `.env.example`.
- **Validate all external input**: Validate request bodies, query params, file uploads, and webhook payloads at system boundaries.
- **Least privilege & safe defaults**: Avoid `eval`, raw SQL string interpolation, `shell=True` with untrusted input, or wildcard CORS in production configs.
- **Respect `.geminiignore` & `.gitignore`**: Keep `node_modules/`, `.venv/`, build artifacts, and secrets out of git and agent context.

---

## 4. Steering & Docs Map

- Product vision & pitch: `.agents/steering/product.md`
- Tech stack & commands: `.agents/steering/tech.md`
- Folder layout: `.agents/steering/structure.md`
- UI/API design rules: `.agents/steering/design-rules.md`
- Self-review checklist: `.agents/steering/reviewer-rubric.md`
- Feature specs: `docs/specs/`
- Hackathon skill & commands: `.agents/skills/mlh-hackathon/SKILL.md`
