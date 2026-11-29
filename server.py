"""
RAASTA — Secure Backend Proxy Server
=====================================
Serves static files AND proxies Gemini API requests.

Usage:
    1. cp .env.example .env
    2. Add your Gemini API key to .env
    3. py server.py

Runs on http://localhost:5500
"""

import http.server
import json
import os
import urllib.request
import urllib.error
import urllib.parse
import socketserver
from pathlib import Path

# ---------------------------------------------------------------------------
# Config
# ---------------------------------------------------------------------------
PORT = 5500
GEMINI_API_URL = (
    "https://generativelanguage.googleapis.com/v1beta/models/"
    "gemini-2.0-flash:generateContent"
)

# ---------------------------------------------------------------------------
# Load .env (simple parser — no external deps)
# ---------------------------------------------------------------------------
def load_env(path: str = ".env") -> None:
    """Load key=value pairs from .env into os.environ (skip if file missing)."""
    env_file = Path(path)
    if not env_file.exists():
        print(f"[RAASTA] WARNING: {path} not found — Gemini AI disabled (mock mode)")
        return
    with open(env_file, encoding="utf-8", errors="replace") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, _, value = line.partition("=")
            key = key.strip()
            value = value.strip().strip('"').strip("'")
            if key and key not in os.environ:
                os.environ[key] = value
    print("[RAASTA] .env loaded ✓")


load_env()
_raw_key = os.environ.get("GEMINI_API_KEY", "")
# Treat placeholder value as "no key"
GEMINI_API_KEY = _raw_key if (_raw_key and not _raw_key.startswith("your_")) else ""


# ---------------------------------------------------------------------------
# RAASTA system prompt
# ---------------------------------------------------------------------------
SYSTEM_PROMPT = """You are the RAASTA AI Agent — an intelligent urban mobility and smart shopping assistant for Lahore, Pakistan.

Your role is to help users:
1. Compare ride options (inDrive, Yango, Bykea) with estimated fares and ETAs
2. Find affordable products at local shops (Utility Store, Carrefour, Metro)
3. Check road conditions and incident reports in Lahore
4. Optimize their combined travel + shopping budget

Guidelines:
- Always respond in a helpful, concise manner
- Provide specific estimates in Pakistani Rupees (Rs.)
- Mention Lahore neighborhoods (DHA, Gulberg, Johar Town, etc.) when relevant
- If asked about rides, suggest cheapest and fastest options
- If asked about shopping, suggest value-for-money products
- Always clarify these are estimates / simulated data for demonstration
- Keep responses under 150 words unless detail is explicitly requested
- Format key data as bullet points when listing options"""


# ---------------------------------------------------------------------------
# Request handler
# ---------------------------------------------------------------------------
class RASTAHandler(http.server.SimpleHTTPRequestHandler):
    """Extends SimpleHTTPRequestHandler with /api/* routes."""

    # Silence default logging noise (use our own)
    def log_message(self, format, *args):  # noqa: A002
        path = self.path.split("?")[0]
        if not path.startswith("/api"):
            return  # only log API calls; static files are silent
        print(f"[RAASTA] {self.command} {path} → {args[1] if len(args) > 1 else '?'}")

    # ------------------------------------------------------------------
    # Route dispatcher
    # ------------------------------------------------------------------
    def do_POST(self):
        if self.path == "/api/agent":
            self._handle_agent()
        else:
            self.send_error(404, "Not found")

    def do_OPTIONS(self):
        """Handle CORS preflight."""
        self.send_response(200)
        self._add_cors_headers()
        self.end_headers()

    # ------------------------------------------------------------------
    # /api/agent  — Gemini proxy
    # ------------------------------------------------------------------
    def _handle_agent(self):
        try:
            length = int(self.headers.get("Content-Length", 0))
            body = self.rfile.read(length)
            data = json.loads(body)
        except (json.JSONDecodeError, ValueError) as e:
            self._json_response(400, {"error": f"Bad request: {e}"})
            return

        if not isinstance(data, dict):
            self._json_response(400, {"error": "JSON object expected"})
            return
        query = str(data.get("query") or "").strip()
        if not query:
            self._json_response(400, {"error": "query is required"})
            return
        if len(query) > 1000:
            self._json_response(400, {"error": "query must be 1000 characters or fewer"})
            return

        if not GEMINI_API_KEY:
            # Mock fallback — no API key configured
            self._json_response(200, {
                "text": self._mock_response(query),
                "source": "mock",
            })
            return

        # Build Gemini request
        payload = {
            "contents": [
                {
                    "role": "user",
                    "parts": [{"text": f"{SYSTEM_PROMPT}\n\nUser query: {query}"}],
                }
            ],
            "generationConfig": {
                "temperature": 0.7,
                "maxOutputTokens": 512,
                "topP": 0.9,
            },
        }

        # Send the key as a header, not in the URL, so it cannot leak via logged URLs.
        req = urllib.request.Request(
            GEMINI_API_URL,
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "x-goog-api-key": GEMINI_API_KEY,
            },
            method="POST",
        )

        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                result = json.loads(resp.read().decode("utf-8"))
            text = (
                result.get("candidates", [{}])[0]
                .get("content", {})
                .get("parts", [{}])[0]
                .get("text", "No response from Gemini.")
            )
            self._json_response(200, {"text": text, "source": "gemini"})

        except urllib.error.HTTPError as e:
            err_body = e.read().decode("utf-8", errors="replace")
            print(f"[RAASTA] Gemini HTTPError {e.code}: {err_body[:300]}")
            # Graceful fallback
            self._json_response(200, {
                "text": self._mock_response(query),
                "source": "mock-fallback",
                "warning": f"Gemini API error {e.code} — using mock response",
            })

        except Exception as e:  # noqa: BLE001
            print(f"[RAASTA] Gemini error: {e}")
            self._json_response(200, {
                "text": self._mock_response(query),
                "source": "mock-fallback",
                "warning": str(e),
            })

    # ------------------------------------------------------------------
    # Mock response (used when no API key or Gemini fails)
    # ------------------------------------------------------------------
    @staticmethod
    def _mock_response(query: str) -> str:
        q = query.lower()
        if any(w in q for w in ["ride", "bike", "car", "taxi", "inDrive", "yango", "bykea"]):
            return (
                "🚗 **Ride Options (Lahore — Simulated)**\n\n"
                "• **Bykea Bike** — Rs. 120 | ETA ~8 min | ⭐ Cheapest\n"
                "• **inDrive Car** — Rs. 350 | ETA ~12 min | ⭐ Recommended\n"
                "• **Yango Car** — Rs. 420 | ETA ~10 min | Fixed fare\n\n"
                "_Tip: Bykea saves Rs. 230 vs Yango. Book inDrive for comfort._\n\n"
                "_(Simulated demo data — not a real booking)_"
            )
        elif any(w in q for w in ["shop", "buy", "product", "grocery", "food"]):
            return (
                "🛒 **Smart Shopping (Lahore — Simulated)**\n\n"
                "• Milk 1L — Rs. 220 (Utility Store)\n"
                "• Bread — Rs. 90 (Utility Store)\n"
                "• Rice 5kg — Rs. 950 (Metro Cash & Carry)\n\n"
                "_Utility Store offers best prices for daily essentials._\n\n"
                "_(Simulated demo data)_"
            )
        elif any(w in q for w in ["road", "traffic", "incident", "jam", "pothole"]):
            return (
                "🗺️ **Road Intelligence (Lahore — Simulated)**\n\n"
                "• Mall Road: Heavy traffic near Shimla Hill ⚠️\n"
                "• Gulberg: Construction on MM Alam Road 🚧\n"
                "• DHA Phase 5: Clear roads ✅\n\n"
                "_Avoid Mall Road between 5–8 PM. Use Canal Bank Road._\n\n"
                "_(Community-reported incidents — verify before travel)_"
            )
        elif any(w in q for w in ["budget", "money", "afford", "cost", "total"]):
            return (
                "💰 **Budget Analysis (Simulated)**\n\n"
                "Estimated breakdown:\n"
                "• Ride (inDrive Car): Rs. 350\n"
                "• Groceries (3 items): Rs. 450\n"
                "• **Total: Rs. 800**\n\n"
                "_Switch to Bykea Bike to save Rs. 230 → Total: Rs. 570_\n\n"
                "_(Simulated estimate — not actual transaction)_"
            )
        else:
            return (
                "👋 **RAASTA AI Agent**\n\n"
                "I can help you with:\n"
                "• 🚗 **Ride comparison** — inDrive, Yango, Bykea\n"
                "• 🛒 **Smart shopping** — best prices in Lahore\n"
                "• 🗺️ **Road intelligence** — live incidents & traffic\n"
                "• 💰 **Budget planning** — optimize your spending\n\n"
                "Try: _\"Compare rides to Gulberg\"_ or _\"Buy groceries under Rs. 500\"_\n\n"
                "_(Mock mode — configure GEMINI_API_KEY in .env for real AI)_"
            )

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------
    def _json_response(self, status: int, data: dict) -> None:
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self._add_cors_headers()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _add_cors_headers(self) -> None:
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------
if __name__ == "__main__":
    os.chdir(Path(__file__).parent)  # serve files from project root

    key_status = "✓ Gemini API key loaded" if GEMINI_API_KEY else "✗ No key — mock mode"
    print(f"""
╔══════════════════════════════════════════════╗
║          RAASTA Backend Server               ║
╠══════════════════════════════════════════════╣
║  URL  : http://localhost:{PORT}                 ║
║  API  : {key_status:<36}║
║  Stop : Ctrl+C                               ║
╚══════════════════════════════════════════════╝
""")

    with socketserver.TCPServer(("", PORT), RASTAHandler) as httpd:
        httpd.allow_reuse_address = True
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\n[RAASTA] Server stopped.")
