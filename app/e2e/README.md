# Resources e2e

Playwright covers the main action Resources flows on the map page.

## Env

| Variable | Purpose |
|---|---|
| `PLAYWRIGHT_BASE_URL` | App origin (default `http://127.0.0.1:3000`) |
| `E2E_EDITOR_EMAIL` / `E2E_EDITOR_PASSWORD` | Project editor (or owner) |
| `E2E_VIEWER_EMAIL` / `E2E_VIEWER_PASSWORD` | Project viewer |
| `E2E_PROJECT_ID` | Shared project id both users can open |
| `E2E_SECOND_PROJECT_ID` | Second project both users belong to (library follows the account) |
| `PLAYWRIGHT_SKIP_WEBSERVER` | Set to skip starting `npm run dev` |

## Local seed users

After `supabase db reset`, Oakdale project id is usually `1` and Maple Ridge is `2`:

| Role | Email | Password |
|---|---|---|
| Editor | `forester@forest.test` | `forester-local` |
| Viewer | `user@forest.test` | `user-local` |

```bash
export E2E_PROJECT_ID=1
export E2E_SECOND_PROJECT_ID=2
export E2E_EDITOR_EMAIL=forester@forest.test
export E2E_EDITOR_PASSWORD=forester-local
export E2E_VIEWER_EMAIL=user@forest.test
export E2E_VIEWER_PASSWORD=user-local
```

## Run

```bash
npx playwright install chromium
npm run test:e2e
```
