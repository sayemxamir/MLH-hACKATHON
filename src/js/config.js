/* Public front-end config. An OAuth *Client ID* is public by design (it is not a secret).
 * Never put API keys or client secrets here.
 *
 * GOOGLE_CLIENT_ID: create one at https://console.cloud.google.com/apis/credentials
 *   → Create credentials → OAuth client ID → Web application
 *   → Authorized JavaScript origins: http://localhost:5500 and your Vercel URL
 * Leave empty to show only "Continue as guest". */
window.RAASTA = window.RAASTA || {};
window.RAASTA.CONFIG = {
  GOOGLE_CLIENT_ID: ""
};
