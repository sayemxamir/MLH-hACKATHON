"""PostToolUse hook: track modified source files and clear on passing test runs."""
import json
import re
import sys
from pathlib import Path

STATE_FILE = Path(__file__).resolve().parents[1] / ".state" / "dirty_files.json"
SOURCE_EXTS = (".py", ".js", ".jsx", ".ts", ".tsx", ".go", ".rs", ".java", ".cs")
TEST_CMD_RE = re.compile(r"(?i)\b(pytest|unittest|npm\s+test|pnpm\s+test|vitest|jest)\b")


def load_dirty() -> list[str]:
    if not STATE_FILE.exists():
        return []
    try:
        data = json.loads(STATE_FILE.read_text(encoding="utf-8"))
        return data if isinstance(data, list) else []
    except (json.JSONDecodeError, OSError):
        return []


def save_dirty(files: list[str]) -> None:
    STATE_FILE.parent.mkdir(parents=True, exist_ok=True)
    STATE_FILE.write_text(json.dumps(sorted(set(files)), indent=2), encoding="utf-8")


def is_tracked_source(path: str) -> bool:
    norm = path.replace("\\", "/")
    if "/.agents/" in norm or "/docs/" in norm:
        return False
    return norm.endswith(SOURCE_EXTS)


def main() -> None:
    try:
        payload = json.load(sys.stdin)
    except json.JSONDecodeError:
        print("{}")
        return

    tool_call = payload.get("toolCall") or {}
    name = tool_call.get("name", "")
    args = tool_call.get("args") or {}

    if name in ("write_file", "edit_file"):
        path = str(args.get("Path", ""))
        if is_tracked_source(path):
            dirty = load_dirty()
            dirty.append(path)
            save_dirty(dirty)
    elif name == "run_command":
        cmd = str(args.get("CommandLine", ""))
        has_error = bool(payload.get("error"))
        if TEST_CMD_RE.search(cmd) and not has_error:
            save_dirty([])

    print("{}")


if __name__ == "__main__":
    main()
