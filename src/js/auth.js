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
      // Show the familiar button anyway; explain on click instead of failing silently.
      const slot = document.getElementById("googleSignInBtn");
      if (slot) {
        slot.innerHTML =
          '<button type="button" class="google-fallback-btn" id="googleFallbackBtn">' +
          '<svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 6.9-10.3 6.9-17.7z"/><path fill="#FBBC05" d="M10.6 28.6A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.6l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.7l8-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.1 1.4-4.9 2.3-8.2 2.3-6.2 0-11.5-4.1-13.4-9.8l-8 6.1C6.6 42.6 14.6 48 24 48z"/></svg>' +
          "<span>Continue with Google</span></button>";
        document.getElementById("googleFallbackBtn").addEventListener("click", () =>
          onStatus("Google sign-in needs a Google OAuth Client ID (see README → \"Turn on Google login\"). Use guest mode for the demo.")
        );
      }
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
