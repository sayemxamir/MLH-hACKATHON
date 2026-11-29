# 2-Hour Hackathon Playbook & Demo Checklist

## Timeboxed Execution Plan

| Window | Phase | Goal | Done Looks Like |
| :--- | :--- | :--- | :--- |
| **0:00 – 0:15** | **Starter & Spec** | Lock problem, user flow, stack, and 3 MVP features | `product.md`, `tech.md`, `README.md`, and `feature-01` spec written |
| **0:15 – 0:45** | **Feature 1 (Core Spine)** | Build the end-to-end core skeleton + smoke test | Core flow runs locally and passes `tests/test_feature_01*` |
| **0:45 – 1:15** | **Feature 2 (Wow Factor)** | Add the main differentiator / AI / data feature + tests | Feature 2 + Feature 1 tests all pass |
| **1:15 – 1:35** | **Feature 3 (Polish / UX)** | Seed demo data, loading/error states, responsive UI + tests | Full test suite green; zero dead buttons |
| **1:35 – 1:50** | **Feature Freeze & QA** | Stop adding features; test edge cases and clean secrets | Clean `.env.example`, passing full test suite |
| **1:50 – 2:00** | **Demo & Submission** | Rehearse 90-second pitch, screenshots, push to GitHub | Repo live on GitHub, demo script ready |

---

## Pre-Demo Checklist

- [ ] **Fresh run works:** App starts cleanly from the command in `README.md`.
- [ ] **All tests pass:** Full test command exits `0` with zero skipped/failing tests.
- [ ] **No dead controls:** Every button/link in the UI works or is hidden.
- [ ] **Seeded demo input ready:** Pre-filled example or 1-click sample works reliably.
- [ ] **No leaked secrets:** `.env` is ignored; `.env.example` contains placeholders only.
- [ ] **GitHub repo updated:** `README.md` explains What it does, Tech Stack, How to run, and Screenshots/Demo flow.
- [ ] **Backup plan:** If live API/internet fails during judging, fallback/mock response or recorded screenshot/video is ready.
