"""Unit tests for the five MLH-hACKATHON lifecycle hooks."""
import json
import subprocess
import sys
import unittest
from pathlib import Path

HOOKS_DIR = Path(__file__).resolve().parent
STATE_FILE = HOOKS_DIR.parent / ".state" / "dirty_files.json"


def run_hook(script_name: str, payload: dict) -> dict:
    proc = subprocess.run(
        [sys.executable, str(HOOKS_DIR / script_name)],
        input=json.dumps(payload),
        text=True,
        capture_output=True,
        check=True,
    )
    return json.loads(proc.stdout.strip())


class HookTests(unittest.TestCase):
    def tearDown(self) -> None:
        if STATE_FILE.exists():
            STATE_FILE.unlink()

    def test_session_brief(self) -> None:
        out = run_hook("session_brief.py", {"conversationId": "c1"})
        msg = out["injectSteps"][0]["systemMessage"]["systemMessage"]
        self.assertIn("MLH-hACKATHON", msg)

    def test_command_guard_blocks_catastrophic(self) -> None:
        out = run_hook(
            "command_guard.py",
            {"toolCall": {"name": "run_command", "args": {"CommandLine": "rm -rf /"}}},
        )
        self.assertEqual(out["decision"], "deny")

    def test_command_guard_force_asks_git_force_push(self) -> None:
        out = run_hook(
            "command_guard.py",
            {"toolCall": {"name": "run_command", "args": {"CommandLine": "git push --force"}}},
        )
        self.assertEqual(out["decision"], "force_ask")

    def test_command_guard_allows_safe_command(self) -> None:
        out = run_hook(
            "command_guard.py",
            {"toolCall": {"name": "run_command", "args": {"CommandLine": "py -m unittest"}}},
        )
        self.assertEqual(out["decision"], "ask")

    def test_secret_guard_blocks_hardcoded_token(self) -> None:
        fake_token = "ghp_" + "A1b2C3d4E5f6G7h8I9j0K1l2"
        out = run_hook(
            "secret_guard.py",
            {
                "toolCall": {
                    "name": "write_file",
                    "args": {"Path": "src/app.py", "Content": f'TOKEN = "{fake_token}"'},
                }
            },
        )
        self.assertEqual(out["decision"], "deny")

    def test_secret_guard_allows_env_example(self) -> None:
        out = run_hook(
            "secret_guard.py",
            {
                "toolCall": {
                    "name": "write_file",
                    "args": {"Path": ".env.example", "Content": "GITHUB_TOKEN=your_token_here"},
                }
            },
        )
        self.assertEqual(out["decision"], "ask")

    def test_tracker_and_stop_gate_flow(self) -> None:
        run_hook(
            "test_tracker.py",
            {
                "toolCall": {
                    "name": "write_file",
                    "args": {"Path": "src/feature.py", "Content": "print(1)"},
                }
            },
        )
        stop_out = run_hook(
            "stop_test_check.py",
            {"continuationActive": False, "terminationReason": "NO_TOOL_CALL"},
        )
        self.assertEqual(stop_out["decision"], "continue")

        # Passing test run clears dirty state
        run_hook(
            "test_tracker.py",
            {
                "toolCall": {
                    "name": "run_command",
                    "args": {"CommandLine": "py -m pytest -v"},
                }
            },
        )
        stop_after = run_hook(
            "stop_test_check.py",
            {"continuationActive": False, "terminationReason": "NO_TOOL_CALL"},
        )
        self.assertEqual(stop_after["decision"], "allow")

    def test_stop_gate_does_not_loop_when_continuation_active(self) -> None:
        run_hook(
            "test_tracker.py",
            {
                "toolCall": {
                    "name": "write_file",
                    "args": {"Path": "src/feature.py", "Content": "print(1)"},
                }
            },
        )
        stop_out = run_hook(
            "stop_test_check.py",
            {"continuationActive": True, "terminationReason": "NO_TOOL_CALL"},
        )
        self.assertEqual(stop_out["decision"], "allow")


if __name__ == "__main__":
    unittest.main()
