"""PreToolUse hook for write_file/edit_file: prevent hardcoded secrets."""
import json
import re
import sys

SECRET_PATTERNS = [
    (r"ghp_[A-Za-z0-9]{20,}", "GitHub classic personal access token"),
    (r"github_pat_[A-Za-z0-9_]{20,}", "GitHub fine-grained personal access token"),
    (r"sk-[A-Za-z0-9]{20,}", "API secret key (sk-...)"),
    (r"AIza[0-9A-Za-z_-]{35}", "Google API key"),
    (r"AKIA[0-9A-Z]{16}", "AWS access key ID"),
    (r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----", "Private key block"),
]

ALLOWED_SUFFIXES = (".env.example", ".md", "secret_guard.py", "test_hooks.py")


def main() -> None:
    try:
        payload = json.load(sys.stdin)
    except json.JSONDecodeError:
        print(json.dumps({"decision": "ask", "reason": "Could not parse hook payload."}))
        return

    args = (payload.get("toolCall") or {}).get("args", {})
    path = str(args.get("Path", "")).replace("\\", "/")
    text = str(args.get("Content") or args.get("Replacement") or "")

    if not path.endswith(ALLOWED_SUFFIXES):
        for pattern, label in SECRET_PATTERNS:
            if re.search(pattern, text):
                print(
                    json.dumps(
                        {
                            "decision": "deny",
                            "reason": f"Blocked potential {label} in {path}. Put secrets in .env and placeholders in .env.example.",
                        }
                    )
                )
                return

    print(json.dumps({"decision": "ask"}))


if __name__ == "__main__":
    main()
