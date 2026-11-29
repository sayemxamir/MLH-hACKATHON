"""Tests for the Vercel serverless function api/agent.py (runs without a Gemini key)."""
import importlib.util
import json
import os
import threading
import unittest
import urllib.error
import urllib.request
from http.server import HTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("raasta_api_agent", ROOT / "api" / "agent.py")
agent = importlib.util.module_from_spec(spec)
spec.loader.exec_module(agent)


class QuietHandler(agent.handler):
    def log_message(self, format, *args):  # noqa: A002
        pass


class ApiAgentTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls._saved_key = os.environ.pop("GEMINI_API_KEY", None)
        cls.server = HTTPServer(("127.0.0.1", 0), QuietHandler)
        cls.url = f"http://127.0.0.1:{cls.server.server_address[1]}/api/agent"
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls) -> None:
        cls.server.shutdown()
        if cls._saved_key is not None:
            os.environ["GEMINI_API_KEY"] = cls._saved_key

    def _post(self, body: bytes):
        req = urllib.request.Request(self.url, data=body, headers={"Content-Type": "application/json"}, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=5) as resp:
                return resp.status, json.loads(resp.read())
        except urllib.error.HTTPError as e:
            with e:
                return e.code, json.loads(e.read())

    def test_without_key_returns_mock_so_frontend_falls_back(self) -> None:
        status, data = self._post(json.dumps({"query": "cheapest ride to Gulberg"}).encode())
        self.assertEqual(status, 200)
        self.assertEqual(data["source"], "mock")

    def test_rejects_empty_query(self) -> None:
        status, data = self._post(json.dumps({"query": "  "}).encode())
        self.assertEqual(status, 400)
        self.assertIn("query", data["error"])

    def test_rejects_invalid_json_and_non_objects(self) -> None:
        self.assertEqual(self._post(b"{not json")[0], 400)
        self.assertEqual(self._post(b"[1, 2]")[0], 400)

    def test_rejects_too_long_query(self) -> None:
        status, _ = self._post(json.dumps({"query": "x" * 1001}).encode())
        self.assertEqual(status, 400)


if __name__ == "__main__":
    unittest.main()
