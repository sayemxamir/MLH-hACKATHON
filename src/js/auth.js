/* Login panel: "Continue with Google" (Google Identity Services) or guest mode.
 *
 * Security note: this app has no backend session on the static deployment, so the Google
 * ID token is decoded in the browser only to show the user's name and photo. It is NOT
 * verified and must not be trusted for authorization. To protect real user data, send the
 * credential to a server and verify it with Google's libraries first. */
(function (root) {
  const STORAGE_KEY = "raasta.user";

  function decodeJwtPayload(token) {
    const part = String(token || "").split(".")[1];
    if (!part) throw new Error("Malformed credential");
    const b64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(b64.padEnd(b64.length + ((4 - (b64.length % 4)) % 4), "="));
    const utf8 = decodeURIComponent(
      Array.from(bin, (c) => "%" + c.charCodeAt(0).toString(16).padStart(2, "0")).join("")
    );
    return JSON.parse(utf8);
  }

  function getUser() {
    try {
      const u = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      return u && typeof u.name === "string" ? u : null;
    } catch (_e) {
      return null;
    }
  }

  function saveUser(user) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
    } catch (_e) {
      /* private mode: keep session in memory only */
    }
  }

  function signOut() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (_e) {
      /* ignore */
    }
    if (root.google && root.google.accounts && root.google.accounts.id) {
      root.google.accounts.id.disableAutoSelect();
    }
  }

  function waitForGoogle(timeoutMs) {
    return new Promise((resolve) => {
      const start = Date.now();
      (function check() {
        if (root.google && root.google.accounts && root.google.accounts.id) return resolve(true);
        if (Date.now() - start > timeoutMs) return resolve(false);
        setTimeout(check, 150);
      })();
    });
  }

  /**
   * Renders the Google button into #googleSignInBtn.
   * onSignedIn(user) is called with { name, email, picture, provider }.
   * onStatus(message) reports why Google sign-in is unavailable.
   */
  async function initGoogle(onSignedIn, onStatus) {
    const clientId = ((root.RAASTA && root.RAASTA.CONFIG) || {}).GOOGLE_CLIENT_ID;
    if (!clientId) {
      onStatus("Google sign-in is not configured yet (add GOOGLE_CLIENT_ID in src/js/config.js). Use guest mode for the demo.");
      return;
    }
    const ready = await waitForGoogle(6000);
    if (!ready) {
      onStatus("Could not load Google sign-in (check your internet connection). Use guest mode.");
      return;
    }
    root.google.accounts.id.initialize({
      client_id: clientId,
      callback: (resp) => {
        try {
          const p = decodeJwtPayload(resp.credential);
          const user = {
            name: String(p.name || p.given_name || "RAASTA user"),
            firstName: String(p.given_name || p.name || "there"),
            email: String(p.email || ""),
            picture: typeof p.picture === "string" && p.picture.startsWith("https://") ? p.picture : "",
            provider: "google"
          };
          saveUser(user);
          onSignedIn(user);
        } catch (_e) {
          onStatus("Google sign-in failed. Please try again or use guest mode.");
        }
      }
    });
    const target = document.getElementById("googleSignInBtn");
    if (target) {
      root.google.accounts.id.renderButton(target, {
        theme: "filled_black",
        size: "large",
        text: "continue_with",
        shape: "pill",
        width: 300
      });
    }
  }

  function continueAsGuest() {
    const user = { name: "Guest", firstName: "Guest", email: "", picture: "", provider: "guest" };
    saveUser(user);
    return user;
  }

  root.RAASTA = root.RAASTA || {};
  root.RAASTA.AUTH = { getUser, signOut, initGoogle, continueAsGuest, decodeJwtPayload };
})(window);
