# Submission

Judging starts here.
Fill in every section before the deadline.

You can link to code and files anywhere in the repo.
If judges can't reach it from this file, they can't judge it.

---

## Team

**Team name:**

| Name | Role on the team | Contact (optional) |
|---|---|---|
| | | |

---

## What we built

<!-- Team: Two or three sentences. What is it, and who is it for? -->

**Live URL:** <!-- Team: Required. Must work for the whole judging period. The video doesn't replace it. -->

**Demo video:** <!-- Team: Required. Link to your video. It must meet the event's rules and show the live site running. -->

**Public repo:** <!-- Team: Required. Link to your repo. It must be public by the deadline. -->

**Code:** <!-- Team: links to the main folders or files, inside or outside submission/ -->

**Integrity:** <!-- Team: Replace this with "Confirmed" once it's true. See "Judging integrity" in JUDGING.md. --> Nothing in our repo, live site or video is written to influence judges or judging tools, and judges see exactly what every other user sees.

---

## Demo logins

<!-- Team: Your login page must have a one-click button for each of these roles. Confirm each one works. -->

| Role | One-click button on the login page? | What a judge should try |
|---|---|---|
| Demo admin | | |
| Demo resident | | |
| Demo business owner | | |

---

## How to run it locally

<!-- Team: Exact steps a newcomer can follow on a fresh machine. Never include real secrets. Use an .env.example instead. -->

```bash

```

---

## Core features checklist

<!-- Team: Mark each core feature from REQUIREMENTS.md and say where to find it. The minimum bar for each is in REQUIREMENTS.md. -->

| Core feature | Done? | Where to see it | Video timestamp |
|---|---|---|---|
| C1. Logins, with roles enforced on the server | | | |
| C2. Business directory, useful without logging in | | | |
| C3. Claimable business pages that verified owners can edit | | | |
| C4. Community board, with shareable posts | | | |
| C5. Admin review queue | | | |

---

## Modules we chose to build

<!-- Team: List at least one module beyond the core. Judges score each one for depth (A2) and average them. List only what you want scored. -->

| Module | What it does | Where to see it |
|---|---|---|
| | | |

---

## Data

<!-- Team: Your demo must run on the Fergie seed data. List anything you added. Every dataset must be in data/manifest.json. See data/README.md. -->

| Dataset (manifest id) | Kind (fetched, synthetic, hand-entered) | Source and license | Why you needed it |
|---|---|---|---|
| fergie-seed | synthetic | Track seed data, The Unlicense | Required |
| | | | |

**Output of `python data/check_data.py`:** <!-- Team: Paste the last line, like "0 flag(s), 0 warning(s)". If anything is flagged, explain it here. -->

---

## Principles

<!-- Team: For each principle in PRINCIPLES.md, how did your build honor it? Where was it hard? Where two principles conflicted, what did you choose and why? Where could your build hurt a resident or a business, and what did you do about it? -->

---

## Key decisions and tradeoffs

- **Look: "Retro Calligraphic" letterpress poster style.** Chosen for Fergie's Scottish roots, hand-painted shop signs and summer-theatre posters. We adjusted it for older readers: 18px body text, long paragraphs in a plain readable font (Macondo is used for headings, navigation and buttons only), darker link blue for contrast, dark text on blue buttons, 44px minimum touch targets and a thick focus ring. Fonts are self-hosted through `@fontsource` (no Google request).
- **Town photos are real stand-ins.** Five openly licensed Wikimedia Commons photos of Ontario places (Fergus, St. Marys, Guelph) are shown on the home page, each credited with its licence and labelled as a stand-in because Fergie is fictional. We left out a photo with identifiable crowds.

<!-- Team: What did you choose, what did you give up, and why? Include build vs. use-existing choices. -->

- **Stack:** React + Vite front end, Fastify back end, Supabase Postgres through Drizzle, Supabase Auth. One Node service serves the API and the built front end so the server can write Open Graph tags and JSON-LD into the HTML (crawlers do not run JavaScript).
- **Adapter pattern:** every outside service (auth, storage, analytics, messaging, database) sits behind a small interface in `server/platform/`. Only one `provider.ts` per port imports a vendor SDK. A test (`server/src/architecture.test.ts`) fails if that rule is broken. Only one real provider exists per port; we have not tested a second.
- **Removable modules:** each module is a folder in `modules/` with its own routes, pages, tables and migrations, and is switched on by `ENABLED_MODULES`. Core never imports a module; a test enforces it.
- **Changelog and rollback:** every change to a business goes through `applyChange()`, which saves it and writes an append-only `change_log` row in one transaction. Admin rollback writes a new entry rather than deleting history.
- **No payments:** we did not build paid tiers or any payment tracking. Every business is listed the same way and search results are alphabetical, so there is no paid placement.
- **Seed users cannot sign in:** the seed has no passwords, so only the three demo accounts have real logins. The other 177 seed people exist as records that cannot sign in.
- **Open hours:** "open now" is computed on the server in the town's time zone, including past-midnight hours, holiday exceptions and seasonal closures.

---

## What's not done

<!-- Team: Be honest. Known bugs, gaps, and what you'd do with another week. -->

---

## How we used AI

<!-- Team: Which tools. Where they helped most. Where you overruled them, and why. -->

---

## Work we didn't make

<!-- Team: Libraries, templates, fonts, images, art, data or services you used but didn't create, with their licenses. Everything your team made is covered by submission/LICENSE. -->

| What | Source | License |
|---|---|---|
| | | |

---

## Bonus bounties claimed

<!-- Team: Claim up to three. We score only the first three you list. Bounties only count if your core features are solid and working. List each bounty from JUDGING.md you're claiming, with evidence a judge can check quickly. -->

| Bounty | Evidence | Video timestamp |
|---|---|---|
| | | |

## Logos, photos and category cards (decisions)
- Business cards and the business page header use a banner coloured and patterned by category (generated shapes, not images). The logo sits on a white plate. With no logo, the business name is shown as a text logo.
- Verified owners and admins can upload a logo and up to 12 photos, rearrange them (drag and drop, or buttons for keyboard users) and remove them. Every change goes through `applyChange()` and is logged as `owner_edit` or `admin_edit`. Removing a photo only takes it off the page; the file stays in storage so a rollback can bring it back.
- Uploads: JPEG, PNG or WebP, up to 5 MB, file contents checked against the type, on the server. The image bucket is created with `npm run storage:setup`.
- Not built yet: photos from people who are not verified owners should go to the review queue. For now the server refuses them (403).
- Not built yet: choosing the number of grid columns for the gallery.

## Claims, edits and the review queue (decisions)
- A signed-in resident can claim a page. The page then says "pending" (logged through `applyChange`) and an item waits in the queue. Approving makes them the verified owner; rejecting returns the page to "unclaimed" unless someone else is still waiting.
- Verified owners edit their own page and it goes live at once. Everyone else's edits wait as suggestions. Residents need to say how they know, and they can have at most 3 items waiting per page.
- Admins can edit any page too. This is a moderation override, labelled "Admin tools", logged as `admin_edit` and can be undone.
- The admin page has the queue (with before and after for suggested changes) and the change history with rollback. Rollback needs a reason, warns if the record changed since, and never deletes history.
- Queue items from a part of the site that is switched off (events, creators' works, reported replies until the board is built) are listed but cannot be decided.
- Approving a "request to remove" soft-deletes the listing; a rollback restores it.
- Not built: erasing a person's details from old log snapshots.
