# Hackathon Cheat Sheet & Useful Commands

## 1. Quick Recovery Prompts (Stuck / Broken / Pivoting / Demo Time)

- **Stuck (>15 min on one bug):**
  > "Pause coding. Summarize what we tried, list 3 root-cause hypotheses ranked by likelihood, and test the simplest one first with a minimal reproduction."
- **Broken (everything broke after a change):**
  > "Stop adding features. Run the test suite, inspect the exact diff since the last passing state, revert or isolate the broken change, and verify green tests first."
- **Pivoting (running out of time / track changed):**
  > "Cut scope to the 1 core demo flow. Move unfinished extras to `Out of Scope` in `.agents/steering/product.md`, keep existing passing tests green, and mock non-essential integrations."
- **Demo Time (final 15 minutes):**
  > "Freeze new features. Run the full test suite, seed realistic demo data, verify the happy path end-to-end, check `.env.example` & `README.md`, and run the 2-Hour Playbook Demo Checklist."

---

## 2. Useful Project & Test Commands (Windows PowerShell)

### Python (currently installed: `Python 3.14.7` via `py`)
```powershell
# Create and activate virtual environment
py -m venv .venv
.\.venv\Scripts\Activate.ps1

# Install dependencies (and pytest for testing)
py -m pip install -r requirements.txt
py -m pip install pytest

# Run all tests (verbose)
py -m pytest -v

# Run a single feature test file
py -m pytest tests/test_feature_01.py -v

# Run built-in unittest if pytest is not installed
py -m unittest discover -s tests -v
```

### Node.js / Next.js (if you install Node for frontend/full-stack)
```powershell
npm install
npm run dev
npm test
npm run build
```

### Git & GitHub Workflow (once `git` / `gh` are installed)
```powershell
# Install Git and GitHub CLI on Windows via winget
winget install --id Git.Git -e
winget install --id GitHub.cli -e

# Authenticate GitHub CLI & clone your repo
gh auth login
gh repo clone sayemxamir/MLH-hACKATHON

# Safe feature-by-feature checkpoint commits
git status
git add .
git commit -m "feat: implement <feature> with tests"
git push origin main
```

### Hook Self-Check (verify `.agents/hooks.json` scripts)
```powershell
py .agents/hooks/test_hooks.py
```

---

## 3. Useful Antigravity Slash Commands

- `/plan` — Create a step-by-step plan before starting a complex feature.
- `/grill-me` — Stress-test your architecture or hackathon idea before coding.
- `/browser` — Open and test your running localhost app visually in the browser.
- `/compact` — Summarize long chat history to free context while staying sharp.
- `/goal` — Run a longer autonomous verify/fix pass until all tests pass.
- `/learn` — Persist a recurring fix or workflow preference for future tasks.
