# Submission

Team Just Duo!, K-Dub Hacks, Smalltown Bigportal.

## Team

| Name | Role | Contact |
|---|---|---|
| Manpreet Singh | Full stack developer | manpreetkamboj60.net@gmail.com |
| Divyesh Kuchhadia | Researcher, analyst | divyeshkuchhadia@gmail.com |

## What we built

A portal for the fictional town of Fergie. Residents find shops, read and post on the community board, and see what's on this weekend. Owners keep their page current in about five minutes a week. A different town can use it by swapping in its own `town.json` and data.

We also wanted the town to be findable outside the site. Pages are readable without JavaScript, there is a small MCP server so people can ask their own AI tool about Fergie, and businesses and board posts can be printed as posters with QR codes.

- Live URL: [https://fergie-portal.onrender.com/](https://fergie-portal.onrender.com/)
- Demo video: TODO
- Public repo: [https://github.com/Manpreet-Singh-Kamboj/Smalltown-Bigportal-K-Dub-Hackathon-Just_Duo](https://github.com/Manpreet-Singh-Kamboj/Smalltown-Bigportal-K-Dub-Hackathon-Just_Duo)
- Main code: `server/` (API), `web/` (React app), `modules/` (our three modules), `data/` (seed and scripts)

Nothing in the repo, the site or the video is written to influence judges or judging tools. Judges see what every other user sees. Integrity: TODO (we'll write "Confirmed" when it's true).

## Demo logins

Each has a one-click button on `/login`.

| Role | What to try |
|---|---|
| Demo admin | Open Admin. Decide a few queue items, then open Change history and roll one back. Try Site design and Home page layout. |
| Demo resident | Post on the board, RSVP to an event, reserve a place at a barn visit, say hello to a mentor. |
| Demo business owner (owns Bannock Bakehouse) | Open My business and edit the page, add a flyer, then open My week and confirm hours, post a deal, read the traffic summary. |

## Running it locally

```bash
cp .env.example .env        # fill in the Supabase values and DEMO_PASSWORD
npm install
npm run db:migrate          # core tables plus each enabled module's own tables
npm run storage:setup       # creates the "images" bucket, once
npm run db:seed             # Fergie seed data (safe to re-run)
npm run db:seed-modules     # events, RSVPs and Community Connections data
npm run dev                 # web on :5173, API on :3000
```

To run it as one service: `npm run build && npm start`. `npm test` runs 84 tests. `python3 data/check_data.py` should print 0 flags.

**Phone apps.** They open whichever site you point them at:

```bash
npm run app:sync       # uses CAP_SERVER_URL from .env; builds, then copies into web/ios and web/android
npm run app:ios        # opens Xcode: pick a simulator or your iPhone and press Run
npm run app:android    # opens Android Studio (needs the Android SDK)
```

For a quick try in the iOS simulator against `npm run dev`, use `CAP_SERVER_URL=http://localhost:5173`. A real phone needs the https live site, because iOS blocks plain http to other machines.

`ENABLED_MODULES` in `.env` switches modules on: `*` for all, a comma list, or empty for none. For deploying there is a `Dockerfile` and a `render.yaml`. Set the secrets in the host's dashboard, and set `PUBLIC_BASE_URL` to the live address, because QR codes, the sitemap and the structured data use it.

## Core features

| Feature | Where | Video |
|---|---|---|
| C1 Logins, roles checked on the server | `/login`. Every route checks the role (`requireRole`, `requireSignedIn`). | TODO |
| C2 Directory, useful signed out | `/directory`, `/` | TODO |
| C3 Claimable business pages | `/business/:id`, `/my-business`. A claim needs a registration ID (demo: `0000-0000-0000`) that an admin checks. | TODO |
| C4 Community board with shareable posts | `/board`. Anyone can read approved posts. Posting needs an account and every post waits for review. Each post has Open Graph tags and JSON-LD in the HTML. | TODO |
| C5 Admin review queue, changelog, rollback | `/admin` | TODO |

## Modules

| Module | What it does | Where |
|---|---|---|
| Community Connections (our idea) | Farms, makers, groups and older neighbours host experiences with dated sessions (barn visits, canning, stories). Residents reserve places. Older residents can publish a "what I can offer" mentoring profile and a younger resident can say hello. Hosts and profiles are reviewed by an admin. Only a first name and last initial, or a business or group name, is ever shown. Hosts see counts of 5 or more, never names. | `/community-connections`, `modules/elder-connections/` |
| Owner with 5 minutes a week | One tap to confirm this week's hours or leave a short note, post or remove a deal, and a short traffic summary (groups of 5 or more only). The business page shows "hours confirmed this week". | `/my-week`, `modules/owner-weekly/` |
| Something to do this weekend | This weekend and coming up, repeating events, RSVPs (counts only), add to calendar, share, suggest an event through the queue. Also lists Community Connections sessions through a shared feed. | `/events`, `modules/weekend-events/` |

The folder is still called `elder-connections` from before we renamed the module.

## Data

Everything is listed in `data/manifest.json` and `check_data.py` reports 0 flags, also with `--rerun`.

| Dataset | Kind | Source | Why |
|---|---|---|---|
| fergie-seed | synthetic | The track, Unlicense | Required |
| elder-connections | synthetic | `modules/elder-connections/data/generate.py`, built from the seed's businesses, groups and residents aged 65 and over | Hosts, experiences and mentoring profiles. The script gives the same output every time. |
| census-2021-weights, met-open-access-works | fetched | Came with the track in `data/open/` | Seed weights, and ten public-domain artworks on the Makers tab |
| town-photos | fetched | `data/team/town_photos/fetch_town_photos.py`, five Wikimedia Commons photos with credits in `photos.json` | The seed has no images, so these stand in on the home page |

We wrote no data records by hand. Businesses, people, posts, events, RSVPs and so on come from the seed through scripts. Placeholder logos and category banners are drawn in the browser, not image files. RSVPs, deals, check-ins and claims in the demo come from using the site. The weekend-events and owner-weekly modules add no dataset of their own, since they read the seed's events, RSVPs and activity.

## Principles

- **Groups, never named people.** Businesses and hosts only see counts, and a count under 5 is hidden. Traffic summaries use visitors who accepted the cookie banner, with no account or cookie id kept.
- **A human checks before it goes public**, except a verified owner editing their own page, and an admin's own board posts and events, which go up straight away because admins are the ones who approve posts. Those are still in the change history and can be rolled back, and an admin can never be marked as spam or blocked. Replies are the exception: they show at once and are checked afterwards (three reports hide one), because a board where every reply waits doesn't feel like a conversation.
- **Older readers first.** 18px text, 44px touch targets, visible focus, a mobile menu, and plain buttons next to anything that uses drag and drop.
- **Public board.** Anyone can read approved posts. Signed-in residents also see a separate, clearly marked "not checked yet" list, because a lost pet or a road closure can matter before an admin gets to it. They can't reply or react to those, and signed-out visitors never see them. The cost is that a bad actor could sign up and try to post, which is why posts are held for review.

Risks we thought about:

- **Mentoring is the hardest one.** Community Connections puts older and younger residents in touch. We show only a first name and last initial, never a phone, email or address. The older person decides whether to reply. Every host and profile is reviewed, and the page says to meet in a public place or at the host's site. A real town would still need a policy for people who work with children and for age rules on requests. We didn't build that.
- **Someone claiming a page that isn't theirs.** A claim needs the registration ID and an admin checks it. A rejected claimant can't claim that page again. The ID is only visible to admins and is not in the changelog. The check is still done by a person.
- **A page taken down by mistake.** Only a verified owner can ask for a take-down, the page stays up until an admin approves, and nothing is deleted.
- **A deal posted by an owner goes live at once.** It's their own page. Every deal is in the history and an admin can roll it back.

## Decisions and tradeoffs

**Look.** The site is styled like a letterpress poster, drawn from Fergie's Scottish roots, painted shop signs and the summer theatre. We changed it for older readers: Macondo is only for headings, buttons and navigation, with a plain font for paragraphs, dark text on buttons, and strong contrast. The first design was rejected and redone. Fonts are self-hosted, so no Google request. An admin can switch the whole site, or one module, to three other looks (Doodle, Neobrutalism, Riso) or a custom theme. Those keep the 18px text and contrast rules, and the server refuses a palette that fails the contrast check.

**Stack.** React and Vite, Fastify, Supabase Postgres through Drizzle, Supabase Auth. One Node service serves the API and the built app, so the server can put Open Graph tags and JSON-LD into the HTML for crawlers.

**Adapters.** Auth, database, storage, analytics, messaging and captcha each sit behind a small interface in `server/src/platform/`, and only one `provider.ts` per port imports a vendor SDK. A test fails if that rule is broken (`server/src/architecture.test.ts`). Each port has one real provider and we haven't tried a second. The captcha port (Cloudflare Turnstile) needs no SDK, just one HTTPS call in its `provider.ts`, but the sign-up widget (`web/src/core/HumanCheck.tsx`) calls Turnstile's browser API, so changing vendor also means changing that file.

**Abuse and spam.** All checked on the server.

- One account can have at most 2 business claims waiting and own at most 3 verified pages. An admin can still approve more by hand.
- Someone who sends 35 or more review requests in an hour is blocked automatically. The limit is high on purpose: ordinary use never comes close, and the demo accounts are shared by everyone trying the site, so a low limit could lock them out. An admin can also press "Spam: remove and block" on any queue item. Blocking takes all of that person's waiting requests out of the queue (each runs its normal "reject" step, so a pending claim goes back to unclaimed, and the item is kept with the note "Removed as spam") and refuses everything they send afterwards. They can still sign in and read. Block and unblock go through `applyChange()`, so they're in the change history and can be rolled back. Admin, Blocked accounts lists them, by name only, with an Unblock button.
- Each IP address gets a request limit, kept in memory (`server/src/core/abuse/guards.ts`, no new package): 600 API calls and 120 writes a minute, 60 sign-ins per 10 minutes, and 20 sign-ups an hour. The limits are generous because a library or an event shares one address. This stops one machine from flooding the site. It does **not** stop a real DDoS, which has to be absorbed before traffic reaches the app (for example Cloudflare in front of the Render service). We haven't set that up. The limits reset when the server restarts, and they only work with one server.
- Sign-up has a "verify you are human" check (Cloudflare Turnstile, free, usually with no puzzle). It's off when the keys aren't set, and the server logs a warning in production.
- Sign-up asks people to accept the privacy policy, and we store when they did. An admin writes the policy in Admin, Privacy policy, using a plain text box with Heading, Bullet point and Bold buttons and a live preview. No HTML is allowed, so nothing unsafe can be put on the page. Every edit is in the change history and can be rolled back. Until an admin saves one, `/privacy` shows a short placeholder that describes how the site already works.

**Removable modules.** Each module is a folder with its own routes, pages, tables and migrations, switched on by `ENABLED_MODULES`. Core never imports a module, and a test checks that. The events hub shows Community Connections sessions through a shared feed, so neither module imports the other. Modules add to core pages only through named slots, and the slot is empty when the module is off.

**Changelog.** Everything users can see changes through `applyChange()`, which saves the record and writes an append-only log row in one transaction. Rollback is admin-only, asks for a reason, warns if the record changed since, and writes a new entry instead of deleting anything. The home page layout, the site design and flyers go through it too.

**No payments.** There is no checkout, tier or ledger. Search results are alphabetical, so there is no paid placement. Events and experiences say "Free" or "See organizer". Menu prices on flyers are plain text.

**Smaller choices.**

- Profile: a person can say whether they live in Fergie all year, part of the year, nearby or are visiting. A visitor can read the board but the server refuses their posts. We take their word for it.
- Owners can ask for a take-down, or give up a page, which returns it to unclaimed.
- Events, experiences, offers and check-ins are stored as one JSON record each, so each is logged and can be rolled back. RSVPs, reactions and introduction requests aren't logged that way, because they're one person's actions and not published content.
- The traffic summary week ends at that business's newest recorded visit, so the seeded data (which ends 20 Nov 2026) still shows a full week.
- The community board has a **Local news** category. Approved local news posts appear in the home page's "Local news" cards next to the newspaper headlines, newest first. A news post can carry an optional link to the full story (web links only, checked on the server, and shown to the reviewer). With a link, the card says "Read full story" and opens that site. Without one, it says "Read the post" and opens the board post. A resident's news waits for review like any post, and an admin's goes up straight away. "From the town office" still comes only from the town's `notices.json` file.
- The home page's "Open right now" lists categories with how many places in each are open, alphabetically, and not individual businesses, so no business is shown ahead of another. In Shops and services, the number on each category follows the search and the "open now" box, so it always matches what you'd see.
- "Open now" is worked out on the server in the town's time zone, including hours past midnight, holidays and seasonal closures.
- The admin reminder to owners is written to a log and never sent. The only real email is the password-reset mail, which Supabase Auth sends itself.
- A bug our tests caught: an empty `ENABLED_MODULES=` used to load every module. It now loads none.
- Sign-in links carry `?next=<page>` so people return where they were. Anything that isn't a page on this site is ignored. These rules only decide where to send people. The server still checks every request.
- Slow connections: the server compresses responses (the `@fastify/compress` package, to cut download size), built files are cached for a year, and the browser retries failed page loads and shows an offline notice. A small service worker (`web/public/sw.js`) caches only built files, the home page and public lists, never logins, the board or admin pages. Every loading spot shows grey skeleton shapes instead of the word "Loading".

## Extra features

- **Flyers.** A verified owner builds a menu, offer or notice from three templates, with drag-and-drop ordering and a live preview. Visitors open them from "See deals" on the business page. Flyers have optional start and end dates and can be printed with a QR code. Up to 6 per page, saved through `applyChange()`.
- **Home page layout.** An admin can drag home page sections into a new order or hide them (Admin, Home page layout). Module sections move together as one block.
- **Site design.** Admin, Site design. Four presets (Retro is the default and is today's look), colour tweaks, a look per module, and a custom theme form. Saved through `applyChange()`, so it can be rolled back. Per-module looks cover a module's own pages and what it adds to core pages. The header, footer and home page always use the site look.
- **Forgot password.** Supabase Auth sends the link. The reply on screen is the same whether or not the email has an account, and requests are limited per address and per visitor each hour. The demo accounts can't be reset. The reset link carries a short-lived Supabase token, and the new-password page uses it as proof. That is not a separate single-purpose token.
- **Fergie on your phone.** Someone who lives in Fergie all year checks it often: what's on this weekend, whether the bakery is open, what's new on the board. They shouldn't have to open a browser and type the address every time. So Fergie can live on their home screen in two ways:
  - **Save it from the browser.** On Android, or Chrome on a computer, a button in the footer adds Fergie to the home screen. On an iPhone, the footer explains how (Share, then Add to Home Screen). It then opens like an app, in its own window.
  - **Install the app.** There is also an iPhone and an Android app. It shows the same Fergie as the website, so news, events and business hours are always the same in both places, and a resident's account works in either. It feels at home on a phone: swipe from the edge of the screen to go back, a one-time tip shows how, and Android's back button works as people expect. If the phone loses its connection, the app says so plainly and offers a "Try again" button instead of a blank screen.

  Both use the same Fergie icon, a blocky "F" on Fergie green, which we drew from plain shapes (no AI, no outside artwork). We have run the iPhone app on an iPhone. The Android app is set up but we haven't run it on an Android phone/simulator yet.
- **Images.** Verified owners and admins can upload a logo and up to 12 photos (JPEG, PNG or WebP, up to 5 MB, checked on the server) and drag them into order. Uploads from anyone else wait in the queue.

**Structured data, checked on the live site (29 Nov 2026).** We tested https://fergie-portal.onrender.com/business/bannock-bakehouse:

- Schema.org validator: 0 errors, 1 warning. The warning is that `dateModified` isn't a recognised property of `Bakery`. Screenshot: `submission/evidence/schema-org-validator.png`.
- Google's Rich Results Test: 2 valid items (Local business and Organization), with non-critical issues. Screenshot: `submission/evidence/google-rich-results.png`.

## What's not done

- Erasing a person's details from old changelog snapshots.
- Choosing the number of columns in a business photo gallery.
- Editing or cancelling an event after you suggested it and it was approved. An admin can only change it through rollback or the database.
- Seed queue items of kind `event` and `creator_work` have no details to apply. They can be rejected but not approved.
- Community Connections has no age rule, no background checks, and no chat. An introduction shows only the request text.
- The seed people can't sign in because the seed has no passwords. Only the three demo accounts can.
- Anyone who signs up counts as a resident. Nothing checks where they live, which the requirements say is out of scope.
- Rolling back an unclaim brings back the page's verified status but not the person's owner link, so they'd have to claim it again.
- A link from another page (for example a group's venue) shows "not found" while that business is taken down.
- The board's three-reports auto-hide was only checked by reading the code, because the seed replies couldn't reach it.
- The demo-login cookie is marked secure in production. When we ran the built app over plain http locally, the admin session didn't survive a reload. Please check the demo logins on the live URL.
- Stretch modules (The new neighbour, Word of mouth) are not built.
- The privacy policy text itself. Admins can now edit it, but nobody has written the real policy yet.
- Protection against a large DDoS (see "Abuse and spam"). The automatic spam block and the claim limits were checked by reading the code and by type and unit tests, not by sending real spam through the live database.

## Bounties

We are claiming three.

| Bounty | Evidence | Video |
|---|---|---|
| The Lighthouse Keeper | Each business page has Schema.org JSON-LD (LocalBusiness subtype, address, geo, phone, opening hours, `dateModified`) and the same facts as plain HTML in the first response, so a crawler with no JavaScript still gets name, place and hours. Also `/sitemap.xml`, `/robots.txt`, `/llms.txt` and WebSite/City data on the home page. Try view-source on any `/business/<id>`. Tests: `server/src/core/businesses/jsonld.test.ts`. | TODO |
| Teach the Town to Fish | A read-only MCP server at `/mcp` with five lookups (search businesses, one business, categories, what's on, community board), and a plain-language `/ai` page that shows how to connect, gives four things to try and lets anyone run the lookups in the browser. It calls only the public API, so an AI tool sees what a signed-out visitor sees. | TODO |
| The Corkboard at the General Store | A printable window poster with a QR code for each business (`/business/<id>/poster`) and a printable flyer for any approved board post (`/board/<id>/flyer`). QR codes are made on our server and only for our own pages. A visit from a scan counts as "qr" in the owner's weekly summary, shown only as a group of 5 or more. | TODO |

For these we didn't build a phone or text line, or a chatbot. A printed poster or flyer outlives the post it came from. The flyer says to take it down when it's no longer needed, but we can't recall printed copies.

## How we used AI

We built this in Cursor with an AI assistant, working from a rules file (`AGENTS.md`) that we wrote first. It fixed the stack, the adapter pattern, removable modules, the changelog and the no-payments rule. The assistant did most of the typing: scaffolding, the changelog and queue plumbing, the pages, and the tests.

We decided the scope and overruled it more than once:

- We rejected its first design and had it redone for older readers.
- We ruled out payments and AI-generated images.
- We decided a claim needs a registration ID, and that an owner can only ask for a page to be taken down.
- We reversed a members-only board it had built, because approved posts have to be public.
- We chose which features to add after the core worked: flyers, the home layout editor, sign-in redirects, forgot password and the site design.

No data was written by AI by hand. Data comes from the seed and from scripts.

## Work we didn't make

| What | Source | License |
|---|---|---|
| React, React Router, Vite, Fastify, Drizzle ORM, zod, vitest, Supabase client, `qrcode`, `@modelcontextprotocol/sdk` | npm | MIT or Apache-2.0 |
| Macondo, Plus Jakarta Sans, JetBrains Mono, Delius Swash Caps, Inter, Space Grotesk, Overpass Mono (self-hosted through `@fontsource`) | Fontsource | SIL Open Font License |
| Five town photos (Ontario places, shown as stand-ins) | Wikimedia Commons, credits in `data/team/town_photos/photos.json` | CC0, CC BY-SA 2.0 and 4.0 |
| Ten public-domain artworks (Makers page) | The Metropolitan Museum of Art Open Access | CC0 1.0 |
| 2021 Census group counts (seed weights) | Statistics Canada | Statistics Canada Open Licence |
| The Fergie seed data | The track | The Unlicense |
