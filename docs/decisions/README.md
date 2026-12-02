# Architecture decision records

Short records of the decisions that shape this codebase in ways a comment on one line can't
explain — the alternatives considered, and what would make us revisit it. A comment explains a
line; these explain why the line's neighborhood looks the way it does.

Format is lightweight on purpose: context, decision, consequences, a page at most. If one starts
growing sections, that's usually a sign it's actually two decisions.

1. [No backend, no accounts, browser storage only](./0001-browser-only-storage.md)
2. [Module-scoped composables instead of Pinia](./0002-module-scoped-composables.md)
3. [State rules as runtime-normalized JSON](./0003-runtime-normalized-state-config.md)
4. [No autofill, no compliance claims](./0004-no-autofill-no-compliance-claims.md)
5. [Effective-dated requirement schedule](./0005-effective-dated-requirements.md)
6. [Agent instructions in one file, with procedure in a skill](./0006-agent-instructions-layering.md)
7. [Entry storage behind an EntryRepository interface](./0007-entry-repository.md)
8. [Optional local-server storage](./0008-optional-local-server-storage.md)
9. [Follow up copies the job's own fields](./0009-follow-up-copies-the-jobs-own-fields.md)
10. [Entries from past weeks can't be deleted](./0010-past-week-entries-cannot-be-deleted.md)
11. [Follow up preselects the state's follow-up activity](./0011-follow-up-preselects-an-activity.md)
12. [Capture a job posting from the browser](./0012-capture-a-job-posting-from-the-browser.md)
