# Forest_Management
A forest management app designed to help forestry consultants and private landowners organize property maps, feature data, client records, and management plans, with action timelines and reminders that support healthier, sustainably managed forests.

# Tech Stack

- **Frontend:** Next.js, in `app/`
- **Backend:** Next.js
- **Database:** Supabase
  - **Local:** Supabase CLI and Docker. From `app/`, run `npx supabase start`. Postgres is at `postgresql://postgres:postgres@127.0.0.1:54322/postgres`. Studio is at `http://127.0.0.1:54323`.
  - **Production:** [hosted project](https://supabase.com/dashboard/project/mhmncmwxzkduyxfyrmyj)
- **Testing:** Vitest, in `app/`
- **CI/CD:** GitHub Actions
- **Frontend host:** Vercel

Copy `.example.env.local` to `app/.env.local` and fill in the values.

# Development rules

- **No polling.** Do not poll for data: no timers, no refetch on focus or tab change, no recurring `router.refresh()`. Data loads when the page loads, and users refresh the page to see the latest. A one-time load, a server component read, and a write the user starts are fine. The same rule is in `.cursor/rules/no-polling.mdc`.
