# Work Search Log

A small, private log for tracking job-search activity — built to satisfy the kind of work-search
record most U.S. state unemployment agencies can ask a claimant to produce, at any time, for any
week of their benefit year.

<img width="2516" height="2378" alt="2026-09-02 at 2 06 AM" src="https://github.com/user-attachments/assets/33d3b3e1-2871-4b6f-b593-a8450ebabd94" />

Everything is entered by hand, grouped by week with a "did I hit my required number of activities
this week" indicator, and exportable as CSV or a JSON backup. There is no account, and by default
no server — your data lives only in your browser's local storage, on your machine. An optional
setting can also keep a second copy on a small server running on that same computer (see
[below](#optional-keep-a-copy-on-a-local-server)).

> Not affiliated with or endorsed by any state workforce agency. It's a personal record-keeping
> tool shaped by the kind of work-search log those agencies typically require, not an official
> form.

## Features

- Log activities with the fields a typical state work-search log asks for: date, activity type,
  job sought, employer, contact info, contact method, result, notes
- Entries grouped by week, each week showing a met/short badge against a configurable required
  count
- Edit or delete any entry
- Add your own options to the Site or source list in Preferences, kept in your browser
- Export to CSV (for printing or attaching to a claim)
- Export/import a full JSON backup — the only copy of this data lives in your browser, so back it
  up before you clear browser data, switch devices, or reinstall
- Print / save-as-PDF view
- Light and dark themes, responsive down to phone width
- Optional Chrome extension that starts an entry from the job posting you have open: title,
  employer, posting URL and today's date (see [below](#optional-start-an-entry-from-a-job-posting))
- Optional second copy on a local server, for Chrome: off by default, and it only ever talks to your
  own computer
- Nothing leaves your browser by default: no accounts, no analytics, and no network calls unless you
  turn on the local server, which can only reach addresses on your own machine

## Running it yourself

```bash
npm install
npm run dev
```

Then open the printed local URL. To produce a static build:

```bash
npm run build   # outputs to dist/
npm run preview # serve that build locally to sanity-check it
```

## Deploying your own copy

The build is a static site (`dist/`), so any static host works, but the simplest path is GitHub
Pages — it needs nothing beyond the repo you already have, no extra account, no signup.

1. Fork this repo.
2. In your fork, go to **Settings → Pages**. Under "Build and deployment", set **Source** to
   **GitHub Actions**. That's the only manual step — the `.github/workflows/pages.yml` workflow
   already in the repo handles the rest.
3. That setting change alone doesn't trigger a deploy — push any commit to `main` (or go to
   **Actions → "Deploy to GitHub Pages" → Run workflow** to trigger it without waiting for one).
4. Watch it under the **Actions** tab. Once it finishes (about 30 seconds to build, then a minute
   or so for Pages to actually serve it the first time), your copy is live at
   `https://<your-username>.github.io/work-search-log/`.

Every future push to `main` redeploys automatically.

You don't need a branch of your own to use this for a particular state. Which state the app follows
is a runtime choice stored in your browser, not something baked into the build, so the deployed copy
works for whoever opens it — including you. Your entries stay in your browser; there's no server to
share them with anyone.

> If Pages ever serves a blank page with a 404 for `/src/main.ts` in the console, GitHub fell back
> to its own generic deploy instead of running this repo's workflow — usually because the
> workflow hadn't run yet when Pages was first enabled. Push any commit (or re-run the workflow
> manually) and it self-corrects.

### Pull request previews (optional)

`vercel.json` is here so pull requests get a preview URL. It's entirely optional — connect the repo
in Vercel and previews start appearing on PRs; ignore it and nothing changes. GitHub Pages stays
the production deploy either way, which is what `deploymentEnabled.main: false` in that file is
for.

## Optional: start an entry from a job posting

The [`extension/`](./extension/) folder holds a small Chrome extension. Click its button on a job
posting or application page and the log opens with the job title, employer, posting URL and today's
date filled in. You choose what you did and press **Add to log**; it never saves for you, and it uses
no AI and sends nothing anywhere. [`extension/README.md`](./extension/README.md) covers installing
it and how it works.

## Optional: keep a copy on a local server

By default the log lives only in your browser, so clearing site data loses it. **Preferences →
Storage → Local server** adds a second copy in a small service you run on your own computer. It is
off unless you turn it on, it works in Chrome, and your entries stay in the browser either way.

- **Only your own computer.** The address must be `127.0.0.1`, `localhost` or `[::1]`; anything else
  is refused in the form and again in the code, and requests never follow a redirect. The usual port
  is 8765.
- **Nothing is sent while it is off**, except when you press Test connection. Once it is on, each
  change is copied as you make it, and the app catches up each time you open it. The token you enter
  is kept in this browser only, and never appears in the JSON backup, the CSV or the printed sheet.
- **Turning it on copies your log** to the server, after you confirm, the next time you open the app.
  Nothing is deleted from the browser.
- **Copying goes one way.** Your log in the browser is the record, and nothing on the server is ever
  written back to it: no entry is added, changed or restored from the server, so one you removed
  can't come back.
- **The server copy isn't a backup.** Removing an entry, Clear all or importing a backup changes the
  server too, and a cleared browser isn't restored from it, so keep exporting a JSON backup now and
  then.
- **Turning it off** goes back to browser storage, leaves whatever is on the server alone, and forgets
  the token.
- **A server that is down never stops you logging.** The entry is saved in the browser and the
  settings panel shows how many changes are waiting.

Chrome asks you once, per site, and holds the first request until you answer. The prompt reads
"_oak-wildwood.github.io_ wants to / Access other apps and services on this device", with **Block** and
**Allow** buttons (the site name will be whichever address you use the app from). If you chose Block,
or want to undo an Allow, click the site icon at the left of Chrome's address bar, choose **Site
settings**, and change **Apps on device** to Ask or Allow.

If the test doesn't say **Connected**, the page can't tell these apart, so check each in turn: you
chose Block on that prompt, the server isn't running, the port or address is wrong, or this site's
address isn't on the server's list of allowed origins. Chrome reports all four the same way.

On GitHub Pages every project site under one account shares an origin, and so shares the browser
storage the token sits in. See [ADR 0008](./docs/decisions/0008-optional-local-server-storage.md) for
that trust boundary and the rest of the design.

## Adapting it for your state

Everything state-specific lives in a JSON file under `src/config/states/` — activity types and how
each one counts, result options, contact methods, which fields the state's log asks for, which day
its week starts on, and where its rules are published. Pick your state from the header; anything
without a bundled config falls back to `generic-us.json`, so the tool still works in all 50 states.

Two states ship with real configs, verified against the agency's own published rules:

- **Texas** (TWC) — weekly count varies by county, so the app asks for yours
- **Washington** (ESD) — fixed statewide count, much larger activity taxonomy

Both are states where you keep your own log and produce it if the agency asks. Some states instead
make you enter work search in their portal before you can file a weekly claim, which makes a tool
like this a personal backup copy rather than the record itself.

**Forking is the expected path here** — writing a config for your own state is usually the only
change needed, and it's yours to keep. PRs aren't closed off, just slow. See
[CONTRIBUTING.md](./CONTRIBUTING.md) for the config format.

The required number of activities per week is only in a config where the state actually fixes one
for everybody — Washington's 3 is statewide, so it's offered as a starting value. Texas sets it per
county, so the app asks instead, and links you to TWC's county table. Either way your determination
letter is the authority and always wins. The number is recorded with the date it took effect, so if
it changes mid-claim, weeks you already logged are still scored against the number that applied
then.

On first run a short setup step asks your name, your state, and that weekly number. It's reachable
afterwards from **Preferences** in the header. Nothing is sent anywhere unless you turn on the local
server, and the app never asks for a Social Security number — a browser-only app has nowhere safe to
keep one.

## Using an AI coding agent

If you fork this and work on it with an AI agent, the instructions it needs are already here.
[AGENTS.md](./AGENTS.md) holds them, and `CLAUDE.md` imports that same file, so Claude Code and any
other agent that reads `AGENTS.md` get one set of rules rather than two that drift apart.

They cover the things this codebase can't tell you by being read. Chiefly that its records are
evidence in a benefits determination, so an agent must never generate, suggest, or autofill an
activity entry — an invented employer or date is a fabricated record in a document going to a
government agency. Alongside that are the invariants a reasonable-looking edit breaks quietly:
requirement changes are effective-dated and never rescore past weeks, and activity ids are permanent
because logged entries store them.

Adding a state is the one job most forks need, so it ships as a skill at
`.claude/skills/add-state-config/`. Ask Claude Code to add a state and it picks the skill up on its
own. The reason it exists is worth stating plainly: a model's recollection of a state's work-search
rules is not a verified value. Requirements change, counties get reclassified, activity lists get
rewritten — so the skill's central instruction is that every field comes from the agency's live page
read that day, or stays at its default. A field left blank beats a confidently wrong one, and the
app surfaces a staleness notice rather than pretending otherwise.

The skill format is Claude Code's. `AGENTS.md` is not tied to any particular tool, so if you use
something else, that file still applies and you'd write the state-config workflow in whatever form
your tool wants.

## Tech stack

Vue 3 (`<script setup>`, TypeScript) + Vite, Vitest for unit tests, ESLint + Prettier. No backend,
no state-management library — a couple of small composables over `localStorage` cover it.

The reasoning behind these choices — and the ones that most look like they could be simplified
away — is recorded in [`docs/decisions/`](./docs/decisions/).

```
src/
  config/       per-state JSON rules, plus the loader that validates and resolves them
  lib/          pure functions: localStorage wrapper, weekly grouping, requirement scoring, CSV, JSON backup
  composables/  reactive stores built on lib/ (entries, settings, state config, theme)
  components/   presentational Vue components
```

## Roadmap

This is intentionally a local-only, no-backend v1. A hosted version — so someone non-technical
could use this without installing anything, syncing entries across devices — is a plausible future
phase, but it needs real auth and a real backend, and isn't part of this repo yet.

## License

MIT — see [LICENSE](./LICENSE).
