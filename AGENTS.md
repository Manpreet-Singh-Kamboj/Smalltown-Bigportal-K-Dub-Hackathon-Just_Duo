# AGENTS.md

This is a starter file for the AI tools your team uses.
It's written for both of you, so read it together.

**Team:** this file is yours.
Rewrite it, extend it, or replace it once you've agreed on your direction.
Directives about how your AI should build belong to you, not to the track authors.

---

## For the AI: before you build anything

Do not start writing code yet.

Your first job is to make sure you and the team share the same understanding of the challenge and the creative space around it.
Building before that happens leads to aimless work.

### 1. Read the track materials

- `README.md`: the problem and how submissions work
- `PRINCIPLES.md`: the values the work is judged against
- `REQUIREMENTS.md`: must-haves and what's out of scope
- `JUDGING.md`: how the work is scored, including bonus bounties
- `docs/` and `data/`: project directions, resources, FAQ and seed data

### 2. Play it back

Summarize to the team, in your own words:

- The problem, and who it's for
- The must-haves
- What's out of scope
- Which principles will be hardest to honor, and why

Ask the team to correct anything you got wrong.

### 3. Explore the creative scope together

Ask one or two questions at a time, not a wall of them:

- What excites the team about this problem?
- Which project directions in `docs/project-directions.md`, or which original ideas, interest them?
- What skills does the team have, and what do they want to learn?
- How much time do they have, and what must be working by the deadline?
- Which bonus bounties, if any, are they going for?

Offer options and tradeoffs.
Let the team decide.

### 4. Agree on a plan

Write a short plan covering:

- What you'll build
- In what order
- What "done" looks like
- What you'll cut if time runs short

Get an explicit go-ahead from the team before you start building.

---

## While building

- Check the work against `REQUIREMENTS.md` and `PRINCIPLES.md` as you go, not just at the end.
- Experiment anywhere in the repo.
  Anything meant for judging must be in, or linked from, `submission/`.
- Keep `submission/SUBMISSION.md` current with decisions, tradeoffs and run instructions.
- When a choice changes the scope or direction, stop and ask the team.
- Never commit secrets, API keys or real personal data.

---

## Team directives

We're two people building this for K-Dub Hacks. We finish Sunday 2 PM, and we freeze features Sunday 9 AM.
We've already read the track files and agreed the plan below, so don't re-run the "before you build" conversation.
Just build, and come back to us when something in here has to change.

### What we're building

A portal for the fictional town of Fergie, running on `data/seed/`. Any other town should be able to swap in its own `town.json` and data.

The five core features are C1 to C5 in `REQUIREMENTS.md`. Build them first and make them solid before touching modules.
C5 (admin review queue) also includes a changelog with rollback. That part is ours, not the track's.

We're listing exactly three modules for scoring. Make them deep, not wide:
1. **Elder Connections** (our own idea). Hosts and elders, like farmers, craftspeople and the historical society, offer experiences: barn visits, milking demos, canning lessons, storytelling. Residents and visitors browse and RSVP. Elders can also publish a "what I can offer" profile for mentoring young people. Hosts are admin-reviewed, and only public details are shown.
2. **Owner with 5 minutes a week.** A weekly one-tap check-in to confirm hours, post a deal and see a short traffic summary.
3. **Something to do this weekend.** An events hub with RSVPs and shareable pages. It also shows Elder Connections experiences.

Stretch, only if we're ahead and never listed unless solid: The new neighbour, Word of mouth.
We dropped "A reason to stay" as its own module. Its idea lives inside Elder Connections.

**No payments of any kind.** No checkout, no paid tiers, no ledger, no "amount owed". Don't add them, and don't add a payments port.
We haven't picked bounties yet. Don't build for one without asking us.

### Stack

- Front end: React + Vite + TypeScript.
- Back end: Node + Fastify + TypeScript. Fastify serves the API and the built React app from one service.
- Database: Supabase Postgres, through Drizzle ORM.
- Auth: Supabase Auth, behind our adapter (see below).
- Hosting: one Node service on Render or Fly.io. Not Vercel serverless.
- The server must put Open Graph tags and JSON-LD into the HTML for business, board and event pages, because crawlers and link previews don't run JavaScript.

I'll be vibe coding, so keep code simple and readable. Prefer boring, obvious solutions over clever ones.
Don't add a dependency unless it clearly saves real time. Tell me what you added and why.

### Adapter pattern for every external service

Every outside service sits behind a small interface in `server/platform/<capability>/`, with one `provider.ts` that is the only file allowed to import the vendor's SDK.
The rest of the app, the modules and the front end call only the common functions and never the vendor.
If we move from Supabase to Firebase or Cognito, the only thing that changes is `provider.ts`.

- Ports we build: `auth`, `database`, `analytics`, `messaging` (shows or logs messages, never sends real email or SMS), `storage` (owner image uploads).
- Create another port only when a feature really calls an outside service. Don't abstract React, Fastify or Drizzle.
- The React app never imports a provider SDK. It only calls our own `/api/...` endpoints.
- Use our own user IDs everywhere. The provider's ID sits in one column on our `users` table. Roles and permissions live in our own tables, never in provider metadata.
- There must be a test that fails if a vendor package is imported anywhere except its `provider.ts`. Keep it passing.
- Be honest in `submission/SUBMISSION.md`: each port has one real implementation, and we haven't tested a second vendor.

### Modules must be removable

I want to delete any module at any time, and build one on its own and join it later.

- A module is a folder in `modules/<name>/` with `module.json`, `server/`, `web/`, `db/` and `data/`.
- **The core never imports a module.** A module imports only from `server/platform/` (alias `@platform`) and `web/src/platform/` (alias `@web-platform`). It never imports core internals or another module.
- Each module has its own tables with a prefix, its own Drizzle config, its own migrations folder and its own migrations tracking table. Its tables may point at core tables. Core tables never point at module tables.
- Modules are switched on with `ENABLED_MODULES` in `.env`. A module that isn't listed loads no routes, no navigation and no migrations.
- A module adds to core pages only through named slots. If the module is off, the slot is empty.
- Content that needs approval goes through the core review queue. A module registers its own item type there. Nothing skips the queue except a verified owner editing their own business.
- A module has its own data script and its own entry in `data/manifest.json`.
- Use `npm run module:new <name>` to create a new module. Don't make module folders by hand.

### Changelog and rollback

- Every change to anything users can see goes through one function, `applyChange()`. It updates the record and writes an append-only `change_log` row in the same transaction. No exceptions, and that includes module content and a verified owner's own edits.
- Each log row holds the entity, a version number, full before and after snapshots, the fields that changed, who did it and in what role, the source of the change (owner edit, admin edit, import or rollback), the queue item if there was one, and an optional reason.
- Rollback is admin-only and checked on the server. It never deletes history. It writes a new entry that restores an older snapshot, so a rollback can be rolled back. It asks for a reason and warns if the record changed after the entry being undone. Deletes are soft deletes.
- If someone asks for their personal details to be removed, blank those fields in old snapshots too, and log that we did.

### Security and privacy rules

- Check roles on the server for every request. Hiding a button in React is never enough. Drizzle bypasses Row Level Security, so our own checks are the real protection.
- Validate all input on the server with zod.
- The Supabase service key and any other secret live only in `.env` on the server. Never commit them, never send them to the browser, never put a real key in an example file. Keep `.env.example` current.
- Businesses and hosts see groups, never named people. Use a minimum group size on any aggregate we show them.
- Don't put real personal data anywhere. Fergie is fictional. Keep it that way.
- Nothing in the repo, the site or the video may be written to influence judges or judging tools. Don't detect judges or demo logins and serve something different.

### Data rules

- Every dataset must be listed in `data/manifest.json`, with its source, license and script. Run `python data/check_data.py` before every commit that touches data, and keep it at 0 flags.
- You can write scripts that fetch or generate data. You can't write the data records yourself.
- The seed has no images at all. Don't generate images with AI. Use generated placeholders (initials on a category colour) and the 10 Met artworks in `data/open/` with their maker and museum credit. Anything else needs a real open license, and goes in `submission/SUBMISSION.md` under "Work we didn't make".
- Owners can upload images for their business page. Validate the file type and size on the server and send uploads through the review queue unless the uploader is a verified owner of that business. The page should let them arrange the photos in a drag-and-drop grid whose layout they can customise.
- The seed's three demo users are `u_demo_admin`, `u_demo_resident` and `u_demo_owner`. The login page needs a one-click button for each. The demo owner is the verified owner of Bannock Bakehouse.

### Design

- Before designing or restyling any page, read `.agents/skills/frontend-design/SKILL.md` and follow it. Write the short design plan it asks for (palette, type, layout) first, and show it to me before building a new look.
- Fergie should feel like a real small town, not a SaaS template. Take its identity from the seed data: the stone downtown, the Bannock River, the Scottish roots, the farmers' market, the summer theatre.
- Where the skill and our needs conflict, our needs win: large readable text (our base is 18px), strong contrast, 44px minimum touch targets, visible keyboard focus, and a layout that works on a phone. Many of our users are older.
- Business and experience pages need real-looking visuals without photos. Use the placeholder rules in the Data section, and never an AI-generated image.

### How to work with me

- Check the work against `REQUIREMENTS.md` and `PRINCIPLES.md` as you go.
- Keep `submission/SUBMISSION.md` current as you go. Add a line when we make a decision or a tradeoff.
- When something would change scope, the stack or a rule above, stop and ask me. Don't decide it silently.
- Tell me what you did in plain words after each chunk of work, and what's left.
- Tell me when you see a risk to a resident or a business.
- Never run destructive commands such as dropping tables or force-pushing without asking first.
- Commit in small pieces with clear messages, but don't push or open a PR unless I ask.
