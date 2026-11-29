"""Automated structural, asset, HTTP server, and guardrail tests for RAASTA."""
import http.server
import re
import socketserver
import threading
import unittest
import urllib.request
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class SilentHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def log_message(self, format, *args):  # noqa: A002
        pass


class RaastaAuditTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.html = (ROOT / "index.html").read_text(encoding="utf-8")
        cls.css = (ROOT / "src" / "css" / "styles.css").read_text(encoding="utf-8")
        cls.js_files = sorted((ROOT / "src" / "js").glob("*.js"))

    def test_six_required_sections_present(self) -> None:
        for section_id in ("home", "ride", "shop", "roads", "agent", "budget"):
            self.assertIn(f'id="{section_id}"', self.html)
            self.assertIn(f'data-page="{section_id}"', self.html)

    def test_no_duplicate_html_ids(self) -> None:
        ids = re.findall(r'\bid="([^"]+)"', self.html)
        dupes = [k for k, v in Counter(ids).items() if v > 1]
        self.assertEqual(dupes, [], f"Duplicate HTML IDs found: {dupes}")

    def test_all_local_assets_exist(self) -> None:
        srcs = re.findall(r'(?:src|href)="(src/[^"]+)"', self.html)
        self.assertGreaterEqual(len(srcs), 7)
        for rel in srcs:
            self.assertTrue((ROOT / rel).exists(), f"Missing asset: {rel}")

    def test_no_blocking_browser_dialogs_in_js(self) -> None:
        for path in self.js_files:
            content = path.read_text(encoding="utf-8")
            self.assertNotRegex(content, r"\b(alert|confirm|prompt)\s*\(", f"Blocking dialog in {path.name}")

    def test_food_category_present_in_filter(self) -> None:
        self.assertIn('<option value="Food">Food</option>', self.html)
        data_js = (ROOT / "src" / "js" / "data.js").read_text(encoding="utf-8")
        self.assertIn('cat: "Food"', data_js)

    def test_six_guided_demo_steps_and_controls(self) -> None:
        data_js = (ROOT / "src" / "js" / "data.js").read_text(encoding="utf-8")
        self.assertIn("STEP 6 OF 6", data_js)
        for btn_id in ("demoSkipBtn", "demoPrevBtn", "demoNextBtn", "demoRestartBtn"):
            self.assertIn(f'id="{btn_id}"', self.html)

    def test_new_dashboard_and_route_elements_present(self) -> None:
        for el_id in ("homeTripForm", "homeInsightSavings", "homeActivity", "rideInsight", "routeForm", "routeCheckResult"):
            self.assertIn(f'id="{el_id}"', self.html)
        self.assertIn('<option value="Standard">Standard car</option>', self.html)

    def test_login_and_picker_elements_present(self) -> None:
        for el_id in ("loginScreen", "googleSignInBtn", "guestLoginBtn", "signOutBtn", "pickerMap", "placeSearchForm", "useGpsBtn", "homeGpsBtn"):
            self.assertIn(f'id="{el_id}"', self.html)

    def test_no_secrets_in_frontend_config(self) -> None:
        config = (ROOT / "src" / "js" / "config.js").read_text(encoding="utf-8")
        self.assertNotRegex(config, r"AIza[0-9A-Za-z_\-]{20,}")  # Google API key pattern
        self.assertNotIn("GOCSPX-", config)  # Google OAuth client secret prefix

    def test_agent_handles_essentials_and_exact_bike_savings(self) -> None:
        logic_js = (ROOT / "src" / "js" / "logic.js").read_text(encoding="utf-8")
        self.assertIn("essentials?", logic_js)
        self.assertIn("bikeOptionsAll", logic_js)

    def test_http_server_serves_all_assets(self) -> None:
        with socketserver.TCPServer(("127.0.0.1", 0), SilentHandler) as httpd:
            port = httpd.server_address[1]
            thread = threading.Thread(target=httpd.serve_forever, daemon=True)
            thread.start()
            try:
                paths = [
                    "/",
                    "/src/css/styles.css",
                    "/src/js/config.js",
                    "/src/js/auth.js",
                    "/src/js/picker.js",
                    "/src/js/data.js",
                    "/src/js/logic.js",
                    "/src/js/state.js",
                    "/src/js/map.js",
                    "/src/js/ui.js",
                    "/src/js/app.js",
                ]
                for path in paths:
                    with urllib.request.urlopen(f"http://127.0.0.1:{port}{path}", timeout=5) as resp:
                        self.assertEqual(resp.status, 200, f"Failed HTTP 200 for {path}")
            finally:
                httpd.shutdown()


if __name__ == "__main__":
    unittest.main()
