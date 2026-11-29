"""
RAASTA — Gemini proxy (POST /api/agent).

Used two ways:
  * On Vercel this file is a serverless function (Vercel looks for the `handler` class).
  * Locally, server.py imports `ask_gemini` from here, so both share one implementation.

Set GEMINI_API_KEY in Vercel → Project → Settings → Environment Variables (or in .env locally).
The key stays on the server; the browser only receives the reply text.
Optional GEMINI_MODEL: comma-separated model list, tried in order.
Without a key this returns {"source": "mock"} and the front end uses its rule-based orchestrator.
Standard library only (no requirements.txt needed).
"""

import json
import os
import time
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler

GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/models"
# gemini-2.0-flash was retired by Google; these were verified with an AI Studio "AQ." key (Nov 2026).
DEFAULT_MODELS = "gemini-3.1-flash-lite,gemini-flash-lite-latest"
MAX_QUERY_CHARS = 1000
MAX_CONTEXT_CHARS = 4000
TOTAL_BUDGET_SECONDS = 10  # browser waits 12 s
PER_MODEL_SECONDS = 5

SYSTEM_PROMPT = (
    "You are the RAASTA AI Agent, the voice of a multi-agent planner for everyday trips, shopping and "
    "budgets in Lahore, Pakistan. RAASTA's own agents (Mobility, Road, Shopping, Budget) have already "
    "computed a plan from the app's data; it is given below as APP PLAN. Explain that plan to the user "
    "in a friendly, clear way. Rules: use only the numbers, providers, places and products in APP PLAN; "
    "never invent fares, traffic or prices; say fares are estimates and the live price must be checked in "
    "the provider's app before accepting; never claim a ride was booked or an order placed. Use Rs. for "
    "money. Keep it under 120 words with short bullet points. If APP PLAN is empty, give brief general "
    "guidance and suggest what to ask."
)


def api_key() -> str:
    key = os.environ.get("GEMINI_API_KEY", "").strip()
    return "" if (not key or key.startswith("your_")) else key


def _models() -> list:
    raw = os.environ.get("GEMINI_MODEL", "").strip() or DEFAULT_MODELS
    return [m.strip() for m in raw.split(",") if m.strip()]


def ask_gemini(query: str, context: str, key: str):
    """Return (text, source, model). source is 'gemini' on success, else 'mock-fallback'."""
    prompt = f"{SYSTEM_PROMPT}\n\nAPP PLAN:\n{context or '(none)'}\n\nUSER REQUEST:\n{query}"
    payload = json.dumps({
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.4, "maxOutputTokens": 400},
    }).encode("utf-8")
    deadline = time.monotonic() + TOTAL_BUDGET_SECONDS
    for model in _models():
        # Cap each model so a slow one still leaves time for the next.
        remaining = min(PER_MODEL_SECONDS, deadline - time.monotonic())
        if remaining < 1:
            break
        req = urllib.request.Request(
            f"{GEMINI_BASE}/{model}:generateContent",
            data=payload,
            # Key goes in a header, never in the URL, so it cannot leak through logged URLs.
            headers={"Content-Type": "application/json", "x-goog-api-key": key},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=remaining) as resp:
                result = json.loads(resp.read().decode("utf-8"))
            parts = result.get("candidates", [{}])[0].get("content", {}).get("parts", [])
            text = "".join(p.get("text", "") for p in parts).strip()
            if text:
                return text, "gemini", model
        except urllib.error.HTTPError as e:
            # Log status only; never log the key or headers.
            print(f"[RAASTA] Gemini {model} HTTP {e.code}")
            e.close()
            if e.code in (400, 401, 403):
                break  # bad key or request: another model will not help
        except Exception as e:  # noqa: BLE001 - timeouts / network errors → try next model
            print(f"[RAASTA] Gemini {model} {type(e).__name__}")
    return "", "mock-fallback", ""


def parse_request(raw: bytes):
    """Validate the JSON body. Returns (query, context, error_message)."""
    try:
        data = json.loads(raw)
    except (ValueError, json.JSONDecodeError):
        return "", "", "Invalid JSON"
    if not isinstance(data, dict):
        return "", "", "JSON object expected"
    query = str(data.get("query") or "").strip()
    if not query:
        return "", "", "query is required"
    if len(query) > MAX_QUERY_CHARS:
        return "", "", f"query must be {MAX_QUERY_CHARS} characters or fewer"
    context = str(data.get("context") or "").strip()[:MAX_CONTEXT_CHARS]
    return query, context, ""


class handler(BaseHTTPRequestHandler):  # Vercel looks for a class named `handler`
    def do_POST(self):  # noqa: N802
        try:
            length = int(self.headers.get("Content-Length", 0))
        except ValueError:
            length = 0
        if length <= 0 or length > 16_384:
            return self._json(400, {"error": "Request body missing or too large"})
        query, context, error = parse_request(self.rfile.read(length))
        if error:
            return self._json(400, {"error": error})

        key = api_key()
        if not key:
            return self._json(200, {"text": "", "source": "mock"})
        text, source, model = ask_gemini(query, context, key)
        return self._json(200, {"text": text, "source": source, "model": model})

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
