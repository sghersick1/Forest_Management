# Resources e2e

Playwright covers the main action Resources flows on the map page.

## Env

| Variable | Purpose |
|---|---|
| `PLAYWRIGHT_BASE_URL` | App origin (default `http://127.0.0.1:3000`) |
| `E2E_EDITOR_EMAIL` / `E2E_EDITOR_PASSWORD` | Project editor (or owner) |
| `E2E_VIEWER_EMAIL` / `E2E_VIEWER_PASSWORD` | Project viewer |
| `E2E_PROJECT_ID` | Shared project id both users can open |
| `PLAYWRIGHT_SKIP_WEBSERVER` | Set to skip starting `npm run dev` |

## Run

```bash
npx playwright install chromium
npm run test:e2e
```
