# Work Search Log capture (Chrome extension)

A toolbar button that starts a log entry from the job posting you have open. Click it on a posting
or application page and the log opens with these filled in:

- **Job sought**: the job title
- **Employer**
- **Job posting URL or employer address**: the posting's URL, minus tracking parameters
- **Date**: today
- **What you did** and **Result**: your state's wording for an online application, such as
  "Applied online for a job" and "Application submitted"

Nothing is saved for you. Check the filled fields, change anything that's wrong (say, if you only
looked at the posting and didn't apply), pick the site, and press **Add to log**. Fields still
holding what the extension filled in are marked **from page**. See [ADR 0012](../docs/decisions/0012-capture-a-job-posting-from-the-browser.md) for
why the extension fills these fields and no others.

## Install

The extension isn't in the Chrome Web Store, so it's loaded from this folder:

1. Get this repo onto your computer (`git clone`, or **Code → Download ZIP** on GitHub and unzip
   it).
2. In Chrome, open `chrome://extensions`.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and choose this `extension` folder.
5. Optional: click the puzzle-piece icon in the toolbar and pin **Work Search Log capture** so its
   button is always visible.

After pulling changes to this folder, press the reload icon on the extension's card in
`chrome://extensions`.

## Use

1. Open the job posting or application page.
2. Click the extension's button, or press **Alt+Shift+L** (**Option+Shift+L** on a Mac). To change
   the shortcut, open `chrome://extensions/shortcuts`.
3. The log opens with the job filled in. If it's already open in a tab, that tab is reused.
4. Choose what you did, the site and the result, check the rest, and press **Add to log**.

## What it reads, and where it goes

- **Only the page you click it on, and only when you click.** It uses Chrome's `activeTab`
  permission, so it can't see other tabs or run on its own. The only site it has standing access to
  is the log itself, which lets it find an open log tab.
- **No AI.** It reads the job's structured data (`JobPosting`) that most job boards, including
  Greenhouse, Lever, Ashby, Workday and LinkedIn, publish for search engines. Without that it falls
  back to the page's title tags, which can be rough, so check the title and employer before saving.
- **Nothing leaves your browser.** The values travel to the log in the part of the address after
  `#`, which browsers never send to a server. The log reads them once and removes them from the
  address bar.

## Using it with your own copy

The extension opens the published log at `https://oak-wildwood.github.io/work-search-log/`. For a
fork, or for `npm run dev`, change both:

- `APP_URL` at the top of [`background.js`](./background.js), and
- the matching entry in `host_permissions` in [`manifest.json`](./manifest.json), e.g.
  `http://localhost:5173/*`.

Then reload the extension. A dev build keeps its sample data apart from a real log (its storage keys
end in `:demo`), so captures made against `npm run dev` land in that sample log.
