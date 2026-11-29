"""Stop hook: remind agent to run tests if tracked source files were modified."""
import json
import sys
from pathlib import Path

STATE_FILE = Path(__file__).resolve().parents[1] / ".state" / "dirty_files.json"


def main() -> None:
    try:
        payload = json.load(sys.stdin)
    except json.JSONDecodeError:
        print(json.dumps({"decision": "allow"}))
        return

    if payload.get("continuationActive") or payload.get("terminationReason") != "NO_TOOL_CALL":
        print(json.dumps({"decision": "allow"}))
        return

    if STATE_FILE.exists():
        try:
            dirty = json.loads(STATE_FILE.read_text(encoding="utf-8"))
        except (json.JSONDecodeError, OSError):
            dirty = []
        if dirty:
            print(
                json.dumps(
                    {
                        "decision": "continue",
                        "reason": (
                            "Modified source files have not been verified by a passing test run: "
                            + ", ".join(dirty)
                            + ". Run the project test suite before finishing."
                        ),
                    }
                )
            )
            return

    print(json.dumps({"decision": "allow"}))


if __name__ == "__main__":
    main()
