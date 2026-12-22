# R3X Chat

A professional, futuristic AI companion web app — neon-branded chat with history, daily free usage limits, a ₦5,000 / 3-month premium pass (Flutterwave with server-side verification), admin operations area, PWA install support, and full setup documentation.

## Quick start (local)

```bash
npm install
npm run dev
```

## Connect Ollama (primary AI provider)

R3X uses free, open-source [Ollama](https://ollama.com) as its primary AI. A built-in cloud fallback keeps chat working when Ollama is unreachable.

1. Install Ollama: `curl -fsSL https://ollama.com/install.sh | sh`
2. Pull a model: `ollama pull llama3.1`
3. Ensure it runs: `ollama serve`
4. Expose it over HTTPS for the cloud app (e.g. a free Cloudflare Tunnel):
   `cloudflared tunnel --url http://localhost:11434`
   Protect the public endpoint (e.g. proxy requiring a bearer token → set `OLLAMA_API_KEY`).
5. Set environment variables (server-side secrets, never in the browser):
   - `OLLAMA_BASE_URL` — your HTTPS Ollama URL, e.g. `https://my-ollama.example.com`
   - `OLLAMA_API_KEY` — optional bearer token if your endpoint requires auth
6. Choose the model in the app's Admin → Operations tab (default `llama3.1`).

## Premium payments (Flutterwave)

- Create an account at dashboard.flutterwave.com → Settings → API → copy the **Secret Key**.
- Set `FLUTTERWAVE_SECRET_KEY` as a server-side environment variable.
- Users buy the premium pass at `/upgrade` (₦5,000, 3 months unlimited).
- Payments are verified **server-side** via Flutterwave's verify API — the browser's status parameter is never trusted. Only verified ≥ ₦5,000 NGN payments activate the 90-day pass.
- Test with Flutterwave test keys first, then switch to live keys.

## Google AdSense

- AdSense is currently disabled. Do not add its Auto ads script globally to `index.html`: this is a single-page app with chat, account, admin, and utility screens that do not contain publisher content.
- If enabling ads later, place them only on substantive editorial pages (such as original guides) and verify that no ads appear on app, authentication, or utility routes before requesting review.

## Google Gemini chat

Chat requests use the existing server/backend route (`/api/r3xChat`). Configure any Gemini credential in the backend's server-side environment only; do not use a `VITE_` variable, because Vite embeds those values in public browser assets. The backend URL can be set for local development with:

```bash
VITE_BACKEND_URL=
VITE_APP_ID=
```

The `/api/r3xChat` backend handler must be configured to use the selected AI provider. Never commit `.env.local` or place provider credentials in client-side environment variables.

## Vertex AI image generation

The Studio image tab uses a server-side Vertex AI Imagen endpoint. Configure the server with:

```bash
GOOGLE_CLOUD_PROJECT=your-google-cloud-project
GOOGLE_CLOUD_LOCATION=us-central1
VERTEX_IMAGE_MODEL=imagen-4.0-generate-001
```

For a service account, set:

```bash
GOOGLE_APPLICATION_CREDENTIALS=/absolute/path/to/service-account.json
```

The service account needs Vertex AI User permissions and the Vertex AI API must be enabled. For temporary local testing, `GOOGLE_ACCESS_TOKEN` can be set instead. Keep credentials out of `VITE_` variables and never expose service-account JSON in the browser.

## Deployment & Android app

- Build with `npm run build`, then start the Node runtime with `npm start`. The server serves `dist/` and proxies `/auth`, `/api`, and `/upload` to the backend configured by the server-side `BACKEND_URL` environment variable. Point it at the `the-real-app` backend; do not put backend secrets in a `VITE_` variable.
- Publish from the app dashboard for your live HTTPS URL (PWA install, payment redirects, and AdSense all depend on it).
- **Desktop app:** Chrome/Edge → Install R3X Chat (PWA).
- **Android APK:** PWABuilder (paste your live URL → Android → download signed APK/AAB) or Capacitor:
  1. `npm install @capacitor/core @capacitor/cli @capacitor/android`
  2. `npx cap init "R3X Chat" com.yourname.r3xchat --web-dir=dist`
  3. In `capacitor.config.json`: `{ "server": { "url": "https://YOUR-APP-URL" } }`
  4. `npm run build && npx cap add android && npx cap open android`
  5. Android Studio → Build → Build Bundle(s)/APK(s) → Build APK(s).

## Security

- All AI and payment credentials live in server-side environment variables.
- Sign-in is enforced app-wide; admin pages verify the admin role server-side and client-side.
- Row-level security keeps each user's chats and payment records private.
- Daily usage limits and message length caps are enforced server-side.

## Usage limits

- Free accounts: 25 messages/day by default (admin-adjustable), reset at midnight UTC.
- Premium: ₦5,000 for unlimited messages for 90 days.

The in-app Setup Guide (`/docs`) mirrors this documentation.