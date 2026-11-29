"""
RAASTA — Vercel serverless Gemini proxy (POST /api/agent).

Set GEMINI_API_KEY in Vercel → Project → Settings → Environment Variables.
The key stays on the server; the browser only receives the reply text.
Without a key this returns {"source": "mock"} and the front end falls back to
its rule-based Master Orchestrator.
Uses only the Python standard library (no requirements.txt needed).
"""

import json
import os
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler

GEMINI_API_URL = (
    "https://generativelanguage.googleapis.com/v1beta/models/"
    "gemini-2.0-flash:generateContent"
)
MAX_QUERY_CHARS = 1000

SYSTEM_PROMPT = (
    "You are the RAASTA AI Agent, an assistant for everyday mobility, shopping and budget "
    "decisions in Lahore, Pakistan. Help users compare ride options (inDrive, Yango, Bykea), "
    "find value groceries, think about road conditions and stay within a budget in Pakistani "
    "Rupees (Rs.). You do not have live fares, live traffic or live store prices: say that "
    "figures are estimates and tell users to confirm the real price in the provider's app. "
    "Never claim to have booked a ride or placed an order. Keep answers under 150 words and "
    "use short bullet points for options."
)


def _api_key() -> str:
    key = os.environ.get("GEMINI_API_KEY", "").strip()
    return "" if (not key or key.startswith("your_")) else key


class handler(BaseHTTPRequestHandler):  # Vercel looks for a class named `handler`
    def do_POST(self):  # noqa: N802
        try:
            length = int(self.headers.get("Content-Length", 0))
            if length <= 0 or length > 16_384:
                return self._json(400, {"error": "Request body missing or too large"})
            data = json.loads(self.rfile.read(length))
        except (ValueError, json.JSONDecodeError):
            return self._json(400, {"error": "Invalid JSON"})

        if not isinstance(data, dict):
            return self._json(400, {"error": "JSON object expected"})
        query = str(data.get("query") or "").strip()
        if not query:
            return self._json(400, {"error": "query is required"})
        if len(query) > MAX_QUERY_CHARS:
            return self._json(400, {"error": f"query must be {MAX_QUERY_CHARS} characters or fewer"})

        key = _api_key()
        if not key:
            return self._json(200, {"text": "", "source": "mock"})

        payload = {
            "contents": [{"role": "user", "parts": [{"text": f"{SYSTEM_PROMPT}\n\nUser query: {query}"}]}],
            "generationConfig": {"temperature": 0.6, "maxOutputTokens": 512, "topP": 0.9},
        }
        req = urllib.request.Request(
            GEMINI_API_URL,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json", "x-goog-api-key": key},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=12) as resp:
                result = json.loads(resp.read().decode("utf-8"))
            text = (
                result.get("candidates", [{}])[0]
                .get("content", {})
                .get("parts", [{}])[0]
                .get("text", "")
            )
            if not text:
                return self._json(200, {"text": "", "source": "mock-fallback"})
            return self._json(200, {"text": text, "source": "gemini"})
        except urllib.error.HTTPError as e:
            # Log status only; never log the key or request headers.
            print(f"[RAASTA] Gemini HTTP {e.code}")
        except Exception as e:  # noqa: BLE001
            print(f"[RAASTA] Gemini error: {type(e).__name__}")
        return self._json(200, {"text": "", "source": "mock-fallback"})

    def do_GET(self):  # noqa: N802
        self._json(405, {"error": "Use POST"})

    def _json(self, status: int, body: dict) -> None:
        raw = json.dumps(body, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(raw)
