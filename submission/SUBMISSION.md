# Submission

Judging starts here.
Fill in every section before the deadline.

You can link to code and files anywhere in the repo.
If judges can't reach it from this file, they can't judge it.

---

## Team

**Team name:** Just Duo!

| Name | Role on the team | Contact (optional) |
|---|---|---|
| Manpreet Singh | Full Stack Developer | manpreetkamboj60.net@gmail.com |
| Divyesh Kuchhadia | Researcher, Analyst | divyeshkuchhadia@gmail.com |

---

## What we built

A portal for the fictional town of Fergie, for residents, visitors and the people who run local businesses. Residents find shops and services, read and post on the community board, and see what is on this weekend. Owners keep their own page up to date in five minutes a week. It also works for machines and for paper: pages are readable by search engines and AI assistants, an MCP server lets people ask their own AI tools about the town, and shop windows and the corkboard get printable QR posters and flyers. Our own module, Community Connections, lets farmers, makers and long-time neighbours open their doors (barn visits, canning lessons, stories) and offer to mentor younger people. Any other town can swap in its own `town.json` and data.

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
| Demo admin | Yes | Open Admin: decide queue items (a host application, a mentoring profile, board posts), then open History and roll one back. |
| Demo resident | Yes | Post on the community board, say you are going to an event, reserve a place at a barn visit, say hello to a mentor. |
| Demo business owner | Yes (owner of Bannock Bakehouse) | Open "My business": edit the page, upload a logo or photos, then open "My week": confirm hours, post a deal, read the traffic summary. |

---

## How to run it locally

<!-- Team: Exact steps a newcomer can follow on a fresh machine. Never include real secrets. Use an .env.example instead. -->

```bash
cp .env.example .env        # fill in the Supabase values and DEMO_PASSWORD (never commit .env)
npm install
npm run db:migrate          # core tables, plus each enabled module's own tables
npm run storage:setup       # creates the public "images" bucket (once)
npm run db:seed             # Fergie businesses, people, board and consented activity (safe to re-run)
npm run db:seed-modules     # events, RSVPs and Community Connections data for the enabled modules
npm run dev                 # web on :5173, API on :3000
# or, as one service:  npm run build && npm start
npm test                    # unit and architecture tests
python3 data/check_data.py  # data checks (0 flags)
```

Switch modules with `ENABLED_MODULES` in `.env`: `*` for all, a comma list (for example `weekend-events,owner-weekly`), or an empty value for none.
Deploying: a `Dockerfile` and `render.yaml` are included. It is one Node service that serves both the API and the built React app. Set the secrets in the host's dashboard, and set `PUBLIC_BASE_URL` to the live address (QR codes, the sitemap and structured data use it). In `npm run dev`, Vite forwards `/api`, `/mcp`, `/llms.txt`, `/robots.txt` and `/sitemap.xml` to the server on :3000.
Tests: `npm test` runs 70 tests, including an architecture test (vendor packages only in `provider.ts`), module on/off checks, opening-hours logic, business structured data, and the bounty features (MCP tools are read-only and leak no owner details, QR codes only for our own pages, sitemap and robots).

---

## Core features checklist

<!-- Team: Mark each core feature from REQUIREMENTS.md and say where to find it. The minimum bar for each is in REQUIREMENTS.md. -->

| Core feature | Done? | Where to see it | Video timestamp |
|---|---|---|---|
| C1. Logins, with roles enforced on the server | Yes | `/login`; every route checks the role on the server (`requireRole`, `requireSignedIn`, `managerRole`) | |
| C2. Business directory, useful without logging in | Yes | `/directory`, `/` | |
| C3. Claimable business pages that verified owners can edit | Yes. A claim needs a business registration ID (demo: `0000-0000-0000`) that an admin checks. Residents see all their claims and their status. Owners can ask to take a page down or give it up. | `/business/:id`, `/my-business` | |
| C4. Community board, with shareable posts | Yes. Anyone can read approved posts. Only signed-in residents can post, reply or react, and every new post waits in the review queue. Each post has its own link with Open Graph tags and JSON-LD (`DiscussionForumPosting`) in the HTML. | `/board`, `/board/:id`, `/board/new` | |
| C5. Admin review queue | Yes, with changelog and rollback. The queue is a filterable list with the chosen item beside it, and moves to the next item after each decision. | `/admin` (Queue and History tabs) | |

---

## Modules we chose to build

<!-- Team: List at least one module beyond the core. Judges score each one for depth (A2) and average them. List only what you want scored. -->

| Module | What it does | Where to see it |
|---|---|---|
| Community Connections (our idea) | Hosts (farms, makers, groups, retired neighbours) offer experiences with dated sessions. Residents reserve places. Older residents publish a "what I can offer" mentoring profile; younger residents say hello and the elder decides. Hosts and profiles are admin-reviewed. Only first name and last initial, or a business or group name, are public. Hosts see counts, never names, and only counts of 5 or more. | `/community-connections`; `modules/elder-connections/` |
| Owner with 5 minutes a week | A weekly one-tap "my hours are right" (or a short note about this week), post or take down a deal, and a short traffic summary (grouped, with a minimum group size of 5). Owners only. A public "hours confirmed this week" line shows on the business page. | `/my-week`; `modules/owner-weekly/` |
| Something to do this weekend | Events hub: this weekend and coming up, repeating events expanded in Toronto time, RSVPs (counts only), add to calendar (.ics), share, suggest an event through the review queue. It also shows Community Connections sessions, through a shared feed (no module imports another). | `/events`; `modules/weekend-events/` |

---

## Data

<!-- Team: Your demo must run on the Fergie seed data. List anything you added. Every dataset must be in data/manifest.json. See data/README.md. -->

| Dataset (manifest id) | Kind (fetched, synthetic, hand-entered) | Source and license | Why you needed it |
|---|---|---|---|
| fergie-seed | synthetic | Track seed data, The Unlicense | Required |
| elder-connections | synthetic (fictional) | Generated by `modules/elder-connections/data/generate.py` from the seed's businesses, groups and residents aged 65 and over. The Unlicense | Hosts, experiences and mentoring profiles for our own module. The script is deterministic: `check_data.py --rerun` reproduces the file exactly. |
| census-2021-weights, met-open-access-works | fetched | Came with the track in `data/open/` (scripts included); see `data/manifest.json` | Weights for the seed, and ten public-domain artworks on the Makers tab |
| town-photos | fetched (by us) | `data/team/town_photos/fetch_town_photos.py` pulls five openly licensed Wikimedia Commons photos; credits are in `photos.json` | The seed has no images, so these are credited stand-ins on the home page |

**What is ours and what was given.** The businesses, people, board posts, replies, events, RSVPs, groups, news, notices, makers and activity all come from the seed and are imported by scripts, never edited by hand. The only records we made ourselves are the Community Connections data (generated by script) and the five photos (fetched by script). Placeholder logos and category banners are generated on the page, not images. Everything else in the demo (RSVPs, deals, check-ins, claims) is created by using the site.

The weekend-events and owner-weekly modules add no dataset of their own. They load the seed's `events.json`, `rsvps.json` and `activity.csv` (only rows where the visitor accepted the cookie banner), so they have no separate manifest entry.

**Output of `python data/check_data.py`:** `0 flag(s), 0 warning(s)` (also with `--rerun`).

---

## Principles

- **Groups, never named people.** Businesses and hosts see counts only, and a count under 5 is hidden (`MIN_GROUP_SIZE`). Owner traffic summaries are built from sessions of visitors who accepted the cookie banner, with no account or cookie id kept. Event and experience RSVPs show counts to others.
- **Nothing public without a human check, except a verified owner editing their own page.** Hosts, mentoring profiles, new experiences, suggested events, board posts, claims and edits all go through the review queue. Replies are the one exception: they appear at once and are checked after the fact (three reports hide one automatically), because a board with every reply held would not feel like a conversation.
- **Older readers first.** 18px text, 44px targets, visible focus, a mobile menu, and plain buttons for everything that also has drag and drop.
- **Hardest to honour: safety around mentoring.** Community Connections puts older and younger residents in touch. We reduced the risk: only first name and last initial are shown; no phone, email or address is ever shown; the elder decides whether to answer; every profile and host is reviewed; the page tells people to meet in a public place or at a host's site. **This is still a risk a real town would need a policy for** (checks for people who work with children, an age rule for requests), and we did not build that.
- **Risk to businesses:** a verified owner's deal goes live straight away (it is their own page). Every deal is in the page's history and an admin can roll it back.
- **Risk to businesses: someone claiming a page that is not theirs.** A claim needs the business registration ID, an admin checks it against the town's register, and a rejected claimant cannot claim that page again. The ID is only visible to admins: it is not on the public page and not in the changelog. Verification is still a human step; we do not check the ID automatically.
- **Risk to businesses: pages removed by mistake or by someone else.** Only a verified owner can ask for a take-down, the page stays public until an admin approves, and nothing is deleted (the page is hidden and can be put back). Admins cannot take a page down on their own.
- **Public board, residents post.** Anyone can read approved posts and share them (principle 1: useful without an account). Signed-in residents also see a separate "not checked yet" list of waiting posts, clearly marked, because a lost-pet or road-closure notice can matter before an admin gets to it; they cannot reply or react to those, and visitors never see them. Posting, replying and reacting need an account, and posts are held for review. The cost: a bad actor can sign up and try to post, which is why posts are checked first, replies are checked after (three reports hide one) and each reply can be reported.

---

## Key decisions and tradeoffs

- **Look: "Retro Calligraphic" letterpress poster style.** Chosen for Fergie's Scottish roots, hand-painted shop signs and summer-theatre posters. We adjusted it for older readers: 18px body text, long paragraphs in a plain readable font (Macondo is used for headings, navigation and buttons only), darker link blue for contrast, dark text on blue buttons, 44px minimum touch targets and a thick focus ring. Fonts are self-hosted through `@fontsource` (no Google request).
- **Town photos are real stand-ins.** Five openly licensed Wikimedia Commons photos of Ontario places (Fergus, St. Marys, Guelph) are shown on the home page, each credited with its licence and labelled as a stand-in because Fergie is fictional. We left out a photo with identifiable crowds.

- **One shared feed instead of module-to-module imports.** The weekend hub shows Community Connections sessions. Community Connections registers a source in the platform's `weekend` feed and the hub reads it. If Community Connections is off, the hub simply has nothing from it. Neither module imports the other.
- **Board is public to read, residents only to write.** The API allows signed-out reads of approved posts and refuses signed-out posts, replies, reactions and reports (401). Shared posts carry full link previews. We briefly made the board members-only and reversed it because it broke the requirement that approved posts are public.
- **Profile page and "do you live here?".** `/profile` lets a person change their name, say whether they live in Fergie all year, part of the year, nearby or are just visiting, and add a neighbourhood and a short line. Sign-up asks the same question. Only the display name is ever shown to others (on posts), so a name change goes through `applyChange` and an admin can undo it; the rest is private, is not copied into the changelog and never reaches businesses. A person who says they are visiting can read the board but the server refuses their posts, replies, reactions and reports. We take their word for it: nobody checks where anyone lives (out of scope in the requirements).
- **Claims need a registration ID.** The form asks for it (format `XXXX-XXXX-XXXX`, validated on the server). An admin sees it in the queue and decides by hand; the demo accepts `0000-0000-0000`. A resident's claims (waiting, approved, not approved, given up) are listed under "My business".
- **Take-down is a request, give-up is immediate.** Owners ask the admin to hide a page (queue type `takedown_request`); putting it back is immediate and asks for confirmation. An owner can also unclaim a page: it goes back to "unclaimed" and anyone can claim it again. Both are logged.
- **Home page.** Local news is a looping card carousel; Fergie's year sits next to the events section; long lists load more as you scroll (with a button as a fallback); Makers and artists are a tab inside Shops and services.
- **Our module is called Community Connections** (routes under `/community-connections`; the old `/elders` links redirect). The code folder keeps the name `elder-connections`.
- **Named slots.** Modules add to core pages only through `home-sections`, `business-page-sidebar`, `business-manage-top` and the events page's `things-to-do-top`. Switch a module off and its slot is empty.
- **Migrations for modules.** Each module has its own Drizzle config and `__migrations_<id>` table. A tiny stand-in for the core `users` or `businesses` table sits in each module schema so foreign keys can point at core tables, and the config filters to the module's own table prefix (`tablesFilter`), so a module never creates or alters a core table.
- **Events, experiences, offers and check-ins are stored as one JSON record each** and registered with the changelog, so every change is logged and can be rolled back. RSVPs, reactions and introduction requests are not logged this way: they are per-person actions rather than published content.
- **Seed content that is read-only:** groups, makers, owner updates, shoutouts and follower counts come from the town's data files and are shown without being editable. Maker prices and "print" options in the seed are deliberately not shown (no payments).
- **Traffic summary window.** The week ends at that business's newest recorded visit, so the seeded 90 days (which end on 20 Nov 2026) still show a full week. With live traffic this is simply the last 7 days.
- **No payments anywhere.** Experiences and events show "Free" or "See organizer". No tickets, checkout or fees are sold here.
- **Reminders are logged, never sent.** The admin "remind owners" endpoint writes to the messaging port's log; there is no email or SMS.
- **A real bug the tests found:** an empty `ENABLED_MODULES=` used to load every module. It now loads none (unset still means all).

- **Stack:** React + Vite front end, Fastify back end, Supabase Postgres through Drizzle, Supabase Auth. One Node service serves the API and the built front end so the server can write Open Graph tags and JSON-LD into the HTML (crawlers do not run JavaScript).
- **Adapter pattern:** every outside service (auth, storage, analytics, messaging, database) sits behind a small interface in `server/platform/`. Only one `provider.ts` per port imports a vendor SDK. A test (`server/src/architecture.test.ts`) fails if that rule is broken. Only one real provider exists per port; we have not tested a second.
- **Removable modules:** each module is a folder in `modules/` with its own routes, pages, tables and migrations, and is switched on by `ENABLED_MODULES`. Core never imports a module; a test enforces it.
- **Changelog and rollback:** every change to a business goes through `applyChange()`, which saves it and writes an append-only `change_log` row in one transaction. Admin rollback writes a new entry rather than deleting history.
- **No payments:** we did not build paid tiers or any payment tracking. Every business is listed the same way and search results are alphabetical, so there is no paid placement.
- **Seed users cannot sign in:** the seed has no passwords, so only the three demo accounts have real logins. The other 177 seed people exist as records that cannot sign in.
- **Open hours:** "open now" is computed on the server in the town's time zone, including past-midnight hours, holiday exceptions and seasonal closures.

---

## What's not done

- **Not deployed from this repo yet.** `Dockerfile` and `render.yaml` are written but untested; the live URL and demo video are still to do.
- **One real implementation per port.** Auth, database, storage, analytics and messaging each have one provider (Supabase, Postgres, Supabase Storage, our own tables, and a log). We have not tested a second vendor.
- **Seed people cannot sign in.** The seed has no passwords; only the three demo accounts can.
- **Erasure.** Asking for personal details to be removed does not yet scrub old changelog snapshots.
- **Gallery column count** cannot be chosen.
- **Events:** a resident cannot edit or cancel an event they suggested after approval, and an admin edits events only through rollback or the database. Seed queue items of kind `event` and `creator_work` have no structured payload and can be rejected but not approved.
- **Community Connections:** no age rule or background check on mentoring requests; introductions show only the request text, with no back-and-forth chat. Sessions are generated relative to the seed's "today" (20 Nov 2026).
- **Untested paths:** the board's three-reports auto-hide was only code-reviewed because the seed replies could not reach it; the Dockerfile and `render.yaml` were only run on Render for the first time on Saturday evening; check the live site once more before the deadline.
- **Stretch modules not built:** The new neighbour, Word of mouth.
- **Visitor versus resident is not asked at sign-up.** Anyone who signs up is a resident; "visitor" only means signed out. Nothing checks that a resident lives in town (out of scope per the requirements).
- **Rolling back an unclaim** restores the page's "verified" status but not the person's owner link, so they would have to claim it again.
- **Business links from other pages** (for example a group's venue) show "not found" while that business is taken down.
- **Demo-login cookie in production mode:** when we ran the built app locally over plain http, the admin session did not survive a page reload in the browser. Check the demo logins on the live URL before the deadline.
- **Bounties:** we are claiming three: The Lighthouse Keeper, Teach the Town to Fish and The Corkboard at the General Store (see "Bonus bounties claimed").
- **MCP server is public and read-only.** It calls only the site's own public API with no login, so an AI tool sees what a signed-out visitor sees. It has no write tools. Its events lookup calls the Weekend events module's public URL and says "not switched on" if that module is off.
- **QR codes** can only be made for our own page paths (business, board, event, experience), so the endpoint cannot make a code for any web address.
- **Not validated offline:** we could not run Google's Rich Results Test or the Schema.org validator without a public URL. Run them on the live site before submitting.

---

## How we used AI

Cursor with an AI coding assistant wrote most of the code, under a rules file we wrote (`AGENTS.md`) that fixed the stack, the adapter pattern, removable modules, the changelog and the no-payments rule. It helped most with the scaffolding, the changelog and queue plumbing, and writing the tests. We overruled it on the look (the first design was rejected and redone), on colours that touched each other, on scope (payments and AI-generated images were ruled out), and on the rules around claims and take-downs: we decided an owner may only ask for a page to be taken down, and that a claim needs a registration ID. **No data was written by AI by hand.** The Community Connections records are produced by a script that always gives the same output.

---

## Work we didn't make

<!-- Team: Libraries, templates, fonts, images, art, data or services you used but didn't create, with their licenses. Everything your team made is covered by submission/LICENSE. -->

| What | Source | License |
|---|---|---|
| React, React Router, Vite, Fastify, Drizzle ORM, zod, vitest, Supabase client, `qrcode` (QR images), `@modelcontextprotocol/sdk` (MCP server) | npm | MIT / Apache-2.0 |
| Macondo, Plus Jakarta Sans, JetBrains Mono (self-hosted via `@fontsource`) | Fontsource | SIL Open Font License |
| Five town photos (Ontario places, shown as stand-ins) | Wikimedia Commons, credited in `data/team/town_photos/photos.json` | CC0, CC BY-SA 2.0 and 4.0 |
| Ten public-domain artworks (Makers page) | The Metropolitan Museum of Art Open Access | CC0 1.0 |
| 2021 Census group counts (weights for the seed) | Statistics Canada | Statistics Canada Open Licence |
| The Fergie seed data | The track | The Unlicense |

---

## Bonus bounties claimed

<!-- Team: Claim up to three. We score only the first three you list. Bounties only count if your core features are solid and working. List each bounty from JUDGING.md you're claiming, with evidence a judge can check quickly. -->

| Bounty | Evidence | Video timestamp |
|---|---|---|
| The Lighthouse Keeper | Every business page carries Schema.org JSON-LD (LocalBusiness subtype, address, geo, phone, `openingHoursSpecification`, `dateModified`) and the same facts as plain HTML in the first server response, so a crawler or AI assistant that runs no JavaScript still reads name, place and hours. Also `/sitemap.xml` (about 370 pages), `/robots.txt`, `/llms.txt`, and home-page WebSite/City data. Tests: `server/src/core/businesses/jsonld.test.ts`. Check: view-source on any `/business/<id>` page, or paste the live URL into the Rich Results Test and validator.schema.org. | TODO |
| Teach the Town to Fish | A read-only MCP server at `/mcp` (five lookups: search businesses, one business, categories, what's on, community board) plus a plain-language `/ai` page: how to connect, four things to try with copy buttons, and how to check an AI's answer. Public data only, no write tools. Check: `/ai`, and connect any MCP-capable assistant to `<live URL>/mcp`. | TODO |
| The Corkboard at the General Store | Printable shop-window poster with a QR code for each business (`/business/<id>/poster`, owners find it under "Window poster" when managing their page) and a printable flyer with a QR code for any approved board post (`/board/<id>/flyer`). Scans are counted as a "qr" source in the owner's weekly summary, shown only as a group of 5 or more. Check: open a poster, print preview, scan the code. | TODO |

## Logos, photos and category cards (decisions)
- Business cards and the business page header use a banner coloured and patterned by category (generated shapes, not images). The logo sits on a white plate. With no logo, the business name is shown as a text logo.
- Verified owners and admins can upload a logo and up to 12 photos, rearrange them (drag and drop, or buttons for keyboard users) and remove them. Every change goes through `applyChange()` and is logged as `owner_edit` or `admin_edit`. Removing a photo only takes it off the page; the file stays in storage so a rollback can bring it back.
- Uploads: JPEG, PNG or WebP, up to 5 MB, file contents checked against the type, on the server. The image bucket is created with `npm run storage:setup`.
- Photos and logos from people who are not verified owners wait in the review queue (`business_image`) until an admin approves them.
- Not built yet: choosing the number of grid columns for the gallery.

## Claims, edits and the review queue (decisions)
- A signed-in resident can claim a page by giving the business registration ID. The page then says "pending" (logged through `applyChange`) and an item waits in the queue. Approving also records the date and an "ownership verified by an admin" source on the page. The resident sees every claim and its status under "My business", and a page whose claim was rejected no longer offers them the claim form. Approving makes them the verified owner; rejecting returns the page to "unclaimed" unless someone else is still waiting.
- Verified owners edit their own page and it goes live at once. Everyone else's edits wait as suggestions. Residents need to say how they know, and they can have at most 3 items waiting per page.
- Admins can edit any page too. This is a moderation override, labelled "Admin tools", logged as `admin_edit` and can be undone.
- The admin page has the queue (with before and after for suggested changes) and the change history with rollback. Rollback needs a reason, warns if the record changed since, and never deletes history.
- Queue items from a part of the site that is switched off, or with no structured details (creators' works, and seed `event` items), are listed but cannot be approved.
- Approving a "request to remove" soft-deletes the listing; a rollback restores it.
- Not built: erasing a person's details from old log snapshots.
- Admin queue layout: a list with kind filters, search and counts on one side and the chosen item on the other. Deciding moves to the next item.

## Readable by machines, usable on paper (decisions)
- **Pages for crawlers and AI assistants.** The server writes each business page's facts (name, address, phone, opening hours) into the first HTML response and adds Schema.org JSON-LD, so a tool that runs no JavaScript still answers "who, where, when". The directory page lists every business the same way. `robots.txt`, `sitemap.xml` and `llms.txt` are generated from live data. Every link in them uses `PUBLIC_BASE_URL`, so it must be set to the live address.
- **MCP server (`/mcp`).** Five lookups, all read-only: search businesses, one business, categories, what's on, community board. It calls our own public API with no login, so an AI tool sees what a signed-out visitor sees. It keeps no sessions. The `/ai` page explains it in plain words, lets anyone run each lookup in the browser, and gives the setup for Cursor and Claude Desktop. We tested it with direct calls and in the browser; testing it with a chat app needs the live address.
- **QR codes, posters and flyers.** Created on our own server (no outside service) and only for our own page paths. Printed codes add `?src=qr`; a visit that starts from one counts as "qr" in the owner's weekly traffic, shown only as a group of 5 or more, and only when the visitor accepted the cookie banner. Flyers exist only for approved board posts.
- **What we did not build for the bounties:** a phone or text line (the Corkboard bounty allows one of several bridges); a chatbot (the track says a chatbot alone is not enough).
- **Risk:** a poster or flyer is a paper copy that outlives the post. The flyer says to take it down when it is no longer needed, but we cannot recall printed copies.

## Deals and menu flyers (decisions)
- **What it is.** A verified owner (or an admin) builds a flyer from one of three templates (menu or price list, special offer, notice), picks a colour, fills in a title and items, drags the items into order (or uses Up and Down buttons) and sees a live preview. Visitors press "See deals" on the business page and the running flyers open in a pop-up. Each flyer can be printed with a QR code to the business page.
- **Where it lives.** In core, as part of the business page. It is stored on the business record, so saving, editing or removing a flyer goes through `applyChange()` and appears in the page history, where an admin can roll it back. Up to 6 flyers per page.
- **Dates.** A flyer can have a start and end date (Toronto time). The server only sends visitors the flyers running today; the owner and admins see all of them.
- **Not payments.** Prices on a menu are plain text the owner types. There is no checkout, order or payment.
- **Not built:** photos inside a flyer, and free-form placement of elements (templates only, by choice).

## Home page layout editor (decisions)
- **What it does.** An admin can drag the home page sections into any order and hide the ones a town does not want (Admin, "Home page layout"). Admins also see a small bar on the home page that links to the editor. Every section can move, including the welcome banner, but at least one must stay visible. There is a "Reset to the default layout" button with a confirmation.
- **Checks and history.** Reading the layout is public. Changing it is admin-only and checked on the server. The layout is saved through `applyChange()` into a small `site_settings` table, so each change is in the change history and an admin can roll it back. Reset is also a logged change.
- **Modules.** Sections that modules add (for example "this weekend") are moved or hidden together as one block called "Sections from switched-on modules"; we did not make each module section movable on its own. If every module is off, that block is empty.
- **New sections** added to the site after a layout was saved appear at the end, shown.

## Sign in, then come back (decisions)
- Every "Sign in" link carries the page the person was on as `?next=<path>`, and after signing in (or creating an account) they go back to it. The address is only used if it is a page on this site: other sites, `//host`, backslashes and the login page itself are ignored and the person lands on the home page.
- If their account cannot open that page, they go to the home page instead: `/admin` needs an admin, `/board/new` needs someone who is not marked as a visitor, `/my-week` needs a verified business, and `/my-business` needs a business or a claim.
- These rules only decide where to send people. The server still checks every request, so a wrong guess shows a normal "not allowed" page and gives no extra access.

## Forgot password (decisions)
- **How it works.** "Forgot your password?" on the sign-in page asks for an email. If that email has an account, Supabase Auth emails a link to `/reset-password`; that page lets the person choose a new password. The answer on screen is the same whether or not the email has an account, so the form cannot be used to find out who is signed up. Requests are limited (3 per address and 10 per visitor per hour).
- **One exception to "we never send real email".** Our own messaging port still never sends email. The password-reset email is sent by Supabase Auth itself, and the app never sees the link. The Supabase calls are only in `server/platform/auth/provider.ts`, so another provider only needs to replace that file.
- **Demo accounts cannot be reset.** Their passwords are fixed for the one-click buttons.
- **If the link lands on the home page.** When the live address is missing from Supabase's Redirect URLs, the email link opens the site's home address with the token after the "#". The app notices a reset token on any page and passes it on to `/reset-password`, so the flow still works.
- **Known tradeoff.** The reset link carries a short-lived Supabase token, and the new-password page uses that token as proof. It is read from the address once and removed from the address bar, but it is not a separate single-purpose token.

