"""PreToolUse hook for run_command: guard against destructive commands."""
import json
import re
import sys

BLOCKED_PATTERNS = [
    (r"(?i)\brm\s+-rf\s+[/\\](?:\s|$)", "Blocked catastrophic root delete command."),
    (r"(?i)\bdel\s+/[sqf]+\s+[a-z]:\\", "Blocked recursive drive-root delete command."),
    (r"(?i)\bformat-volume\b|\bdiskpart\b", "Blocked disk formatting command."),
    (r"(?i)\bRemove-Item\b.*-Recurse.*\b[a-z]:\\(?:\s|$|[\"'])", "Blocked recursive drive-root deletion."),
]

FORCE_ASK_PATTERNS = [
    (r"(?i)\bgit\s+push\b.*(?:--force|-f\b)", "Force-pushing can overwrite remote history."),
    (r"(?i)\bgit\s+reset\s+--hard\b", "Hard reset discards uncommitted work."),
]


def main() -> None:
    try:
        payload = json.load(sys.stdin)
    except json.JSONDecodeError:
        print(json.dumps({"decision": "ask", "reason": "Could not parse hook payload."}))
        return

    cmd = (payload.get("toolCall") or {}).get("args", {}).get("CommandLine", "")
    for pattern, reason in BLOCKED_PATTERNS:
        if re.search(pattern, cmd):
            print(json.dumps({"decision": "deny", "reason": reason}))
            return

    for pattern, reason in FORCE_ASK_PATTERNS:
        if re.search(pattern, cmd):
            print(json.dumps({"decision": "force_ask", "reason": reason}))
            return

    print(json.dumps({"decision": "ask"}))


if __name__ == "__main__":
    main()
