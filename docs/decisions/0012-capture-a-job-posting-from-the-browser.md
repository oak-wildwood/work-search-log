# 12. Capture a job posting from the browser

## Context

Logging an application means copying the job title, employer and posting URL out of the tab the
claimant is applying in, then setting the date. It's tedious, and retyping invites typos in exactly
the fields an agency would use to check the activity.

[ADR 0004](./0004-no-autofill-no-compliance-claims.md) forbids autofilling an Entry and names
"autofill from a resume" as out of scope. The concern is the app inventing a record. Copying facts
off the posting the claimant has open, at their request, is a different thing, but it reads like
autofill, so this record amends 0004 for that one case rather than letting it erode.

## Decision

A small Chrome extension, kept in [`extension/`](../../extension/), adds a toolbar button. When the
claimant clicks it on a job posting or application page, it reads that page and opens the log with a
link of the form `#capture?title=…&employer=…&url=…`. The app reads that link once, clears it from
the address bar, and opens a new Entry with:

- **Filled from the page, editable:** `jobType` (the job title), `employer` and `address` (the
  posting URL). The title and employer come from the page's schema.org `JobPosting` data where it
  has some, and otherwise from its `og:` tags and `<title>`. No model, no ranking, no guessing
  beyond those fixed rules, and no network call: the values travel in the URL fragment, which the
  browser never sends to the server.
- **Date set to today.** The claimant pressed the button while looking at the job, so today is the
  date they're acting on; it is a visible, editable value, the same one the Today button sets.
- **Activity and result preselected from the state config.** A config may name one of its own
  activity ids as `capture_activity` and one of its result options as `capture_result`, the same
  way `follow_up_activity` works ([ADR 0011](./0011-follow-up-preselects-an-activity.md)). They are
  set to that state's wording for an online application, e.g. "Applied online for a job" and
  "Application submitted" in Texas. These are starting values for the usual case: the claimant
  presses the button on the page where they apply. Being on the page doesn't prove they sent the
  application, so both are marked as filled in, sit in plain view, and can be changed before saving.
  This was a deliberate choice over leaving them blank, made by the person who uses the tool.
- **Blank:** the site, contact fields and notes.

Nothing saves until the claimant presses Add to log. A banner names the page the values came from.

## Consequences

- The extension reads a page only when its button is clicked (`activeTab`), and needs host access
  only to the log itself, so it can reuse an already-open log tab instead of opening another.
- A capture link is just a URL fragment, so anything that can open a URL can fill the form the same
  way. That's acceptable: it only fills the form, never saves, and every value is visible first.
- Neither preselected value is read from the page or inferred from earlier Entries. They come only
  from config, and a config that names neither leaves both blank.
- 0004 still forbids every other form of autofill. A request to fill any other field from a page,
  to infer the activity or result from what the page says, or to save without the claimant pressing
  Add to log, needs a new record.
