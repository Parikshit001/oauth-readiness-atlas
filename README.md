# OAuth Readiness Atlas

* **Live Experience:** https://oauth-readiness-atlas-red.vercel.app/
* **Source Repository:** https://github.com/Parikshit001/oauth-readiness-atlas

A developer workbench for checking what it actually takes to set up and get approval for a provider OAuth 2.0 app before wiring an integration into an agent or workflow. It combines 6 reference guides with live lookup for unfamiliar apps.

## 1. Local Setup

1. **Clone and install dependencies:**
   ```bash
   git clone [https://github.com/Parikshit001/oauth-readiness-atlas.git](https://github.com/Parikshit001/oauth-readiness-atlas.git)
   cd oauth-readiness-atlas
   npm install

2. **Set up environment variables:**
```bash
cp .env.example .env.local

```


Put your Google AI Studio key in `.env.local` as `GEMINI_API_KEY=...`. Keep `.env.local` out of git.
3. **Start the dev server:**
```bash
npm run dev

```


Open http://localhost:3000.

## 2. How I Framed the Problem & Key Decisions

**What trips builders up in practice**

When you integrate external apps into automated workflows or agents, setup is rarely blocked by writing OAuth code. Instead, it gets stuck on portal quirks, redirect rules, and review queues that nobody notices until late in testing. Starting with a shared or managed OAuth setup gets things moving fast, while bringing your own custom provider OAuth app matters once you care about your own brand on consent screens, isolated quotas, or specific app scopes.

**Design choices**

* **Separate build time from review wait:** Putting "15 minutes of setup" and "3 weeks of review" into a single estimate hides the real schedule risk. Each guide keeps hands-on setup effort separate from provider approval wait times.
* **Split agent vs. human steps:** An agent or script can help inspect scopes, prepare redirect URLs, and check token exchange logic, while a human still has to log into portals, handle org or workspace permissions, and submit review materials. Making that handoff explicit avoids dead ends.
* **Probe `.well-known` before guessing docs:** For unfamiliar apps or domains, `/api/investigate` checks `/.well-known/oauth-authorization-server` and `/.well-known/openid-configuration` first when a domain is present, then pulls setup guidance and states clearly what still needs portal verification.
* **URL state & Markdown export:** Guides can be shared via query params (`?app=` and `?custom=`) or exported as Markdown so you can drop a checklist straight into a ticket or doc without needing a database.

## 3. What I Learned, Corrected & Couldn't Verify

**What stood out while building & testing**

* **Portal rules are stricter than docs imply:** On GitHub, an OAuth App only takes a single callback URL, so mixing local callback testing and production callbacks in one app causes friction right away. Slack enforces HTTPS rather than plain `http://localhost` callbacks and splits bot vs. user token scopes in ways that catch people off guard.
* **Distribution mode changes the whole flow:** On Notion, an internal integration doesn't give you public OAuth credentials until you fill out public app details and switch distribution. Treating internal and public setups as the same checklist leads to confusion.
* **Testing status has hidden lifecycle traps:** In Google Cloud, keeping an app in Testing mode caps users and expires refresh tokens on a 7-day cycle, while broader or restricted scopes bring video verification and security assessment overhead.

**Mistakes I caught & fixed**

* **Broken deep portal link on Cal.com:** When testing Cal.com live (`https://oauth-readiness-atlas-red.vercel.app/?app=cal-com`), the `.well-known` probe succeeded and returned the v2 authorize and token endpoints, but the suggested portal link pointed to a sub-path (`app.cal.com/settings/developer/oauth-clients`) that returned a 404. I added `verifyUrl()` in `src/app/api/investigate/route.ts` so unverified deep paths fall back to a verified base or root URL instead of surfacing a dead link.
* **Shared URLs dropping custom app state:** Sharing a newly investigated app (such as Figma) dropped the custom query parameter when the encoded payload was large, falling back to the default app on reload. Removing that length cutoff in `src/app/page.tsx` fixed share links for investigated apps.
* **Dark OS theme making light-surface text hard to read:** Default dark-mode rules clashed with light input and surface styling early on. Locking explicit light surface and text colors in `src/app/globals.css` kept inputs and endpoints legible.

**What I could not verify without live accounts or submissions**

* Exact review queue turnaround times for public app directories, partner marketplaces, or restricted scope reviews when you haven't submitted a real production app under review.
* Workspace-specific UI labels or org-level admin restrictions inside paid or enterprise accounts I didn't log into during testing.

## 4. Limits & Scaling Toward 100 Apps

**Current limits:** Live discovery depends on public endpoints and public documentation; anything gated behind authenticated workspaces or paid review tiers still needs a human to confirm in the portal. Custom guides passed in URLs are stateless rather than stored in a database.

**Scaling to 100 apps:** Use `/api/investigate` to draft structured entries in batches, have a human sanity-check high-use connectors against real portals, and re-check `.well-known` metadata and docs periodically so endpoint or policy changes don't go unnoticed.
EOF

```

Once that pushes, check GitHub to confirm the clean render, upload `~/Desktop/composio-apm-submission.md` to the Google Form, and hit **Submit**.

```
