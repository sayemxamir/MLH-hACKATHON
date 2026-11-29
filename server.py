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
import socketserver
from pathlib import Path

# One shared Gemini implementation for local dev and Vercel (api/agent.py).
from api.agent import ask_gemini, parse_request

# ---------------------------------------------------------------------------
# Config
# ---------------------------------------------------------------------------
PORT = int(os.environ.get("PORT", "5500"))
ROOT_DIR = Path(__file__).resolve().parent

# ---------------------------------------------------------------------------
# Load .env (simple parser — no external deps)
# ---------------------------------------------------------------------------
def load_env(path: Path = ROOT_DIR / ".env") -> None:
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


# The Gemini system prompt lives in api/agent.py (shared with Vercel).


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

        query, context, error = parse_request(json.dumps(data).encode("utf-8"))
        if error:
            self._json_response(400, {"error": error})
            return

        if not GEMINI_API_KEY:
            # No key configured: the browser falls back to its rule-based orchestrator.
            self._json_response(200, {"text": self._mock_response(query), "source": "mock"})
            return

        text, source, model = ask_gemini(query, context, GEMINI_API_KEY)
        if source == "gemini":
            self._json_response(200, {"text": text, "source": "gemini", "model": model})
        else:
            self._json_response(200, {
                "text": self._mock_response(query),
                "source": "mock-fallback",
                "warning": "Gemini unavailable — using local plan",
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
