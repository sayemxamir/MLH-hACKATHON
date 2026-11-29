"""SessionStart hook: inject current hackathon project status and spec summary."""
import json
import sys
from pathlib import Path


def main() -> None:
    _ = sys.stdin.read()
    project_root = Path(__file__).resolve().parents[2]
    specs_dir = project_root / "docs" / "specs"
    specs = sorted(p.name for p in specs_dir.glob("*.md")) if specs_dir.exists() else []
    spec_summary = ", ".join(specs) if specs else "none yet (run Starter interview first)"

    msg = (
        "[MLH-hACKATHON] Active rules: build one feature at a time "
        "(spec -> code -> tests -> full suite pass). "
        f"Current feature specs: {spec_summary}. "
        "Skill & playbook: .agents/skills/mlh-hackathon/SKILL.md"
    )
    print(json.dumps({"injectSteps": [{"systemMessage": {"systemMessage": msg}}]}))


if __name__ == "__main__":
    main()
