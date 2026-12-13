# Pomodoro (Next.js + shadcn/ui + Postgres)

A Pomodoro timer with tasks, a public profile, a 100-day chart, an "active now" page, random banners, and PWA support.
Built with Next.js only: no separate backend, no Docker.

## Getting started

```bash
cp .env.example .env.local     # fill in DATABASE_URL
pnpm install                   # also updates the lockfile (pg was added)
pnpm dev                       # development
# or
pnpm build && pnpm start       # production
```

Tables are created automatically on the first request (`CREATE TABLE IF NOT EXISTS`). You only need an empty database:

```bash
createdb pomodoro
```

Schema changes are additive only (new tables and nullable columns are added with `IF NOT EXISTS`). Nothing is dropped or rewritten, so existing data is preserved on upgrade.

## Structure

| Route | Purpose |
|---|---|
| `/` | Timer and tasks (login required; guests are sent to `/live`) |
| `/live` | Who is focusing right now, plus the explanation shown to guests (public) |
| `/u/[username]` | Public profile: stats, 100-day chart, and each day's sessions |
| `/u/[username]/report` | Personal report for a date range (owner only) |
| `/groups` | Create a group or join one with an invite code |
| `/g/[id]` | Group page: group tasks, who is working on each one now, members (members only) |
| `/g/[id]/report` | Group report with date-range and member filters (members only) |
| `/settings` | Focus / break durations, PWA install, project links, logout |
| `/login` `/register` | Username and password. There is no account recovery. |

## Behaviour notes

- **Task privacy:** a private task appears to others only as "Private task". Its name is never sent to other browsers. The account owner sees the real name.
- **Session notes:** you can add a note when you start a focus session. Only you can see it, on your profile and in your reports.
- **Groups:** groups are hidden. They are visible only to their members and can be joined only with an invite code. Group tasks are visible to members. Non-members who see a session from a group see only "Group task". When a group is deleted, the sessions already recorded stay on members' profiles with the group name.
- **Timer:** state is stored on the server, so the timer keeps running when you close or reopen the tab or switch devices. Stopping a timer manually after at least 1 minute of focus records that time.
- **Deleting a task** archives it, so the history in your charts is preserved.
- **Time zone:** each user's time zone is taken from the browser at registration and used to group days. Dates are shown in the Persian (Solar Hijri) calendar. Report date ranges are entered in the Persian calendar as well.

## Banners

Put images in `public/banners/`. They should all be the same size and format (recommended: 1800×600 WebP). One is picked at random on each load.
Optionally, images inside `morning/`, `noon/`, `evening/`, and `night/` are shown only during those times of day. See `public/banners/README.txt`.

## PWA

`app/manifest.ts`, `public/sw.js`, and the icons in `public/icons/`. The service worker is registered only in production and requires HTTPS.
The settings page shows an install button (and iOS instructions).

## Note for reverse proxies

Server Actions compare the `Origin` header with `Host` / `X-Forwarded-Host`. If nginx does not forward these headers correctly, forms will fail:

```nginx
proxy_set_header Host $host;
proxy_set_header X-Forwarded-Host $host;
proxy_set_header X-Forwarded-Proto $scheme;
proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
```

## About this project

The architecture and product design of this project were created by a human. All implementation and code were written by Claude (Claude Haiku 5.5) through a coding agent. The author did not write any of the code and did not take part in the technical implementation. The author managed the agent and made the product decisions.

The app reflects personal taste, so some of its choices may look unusual. This is the first project for which the author decided to hand over its maintenance and development entirely to AI, with no technical involvement in the process.
