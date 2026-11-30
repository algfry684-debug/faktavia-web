# Faktavia — QA development and release gates

## Verified preview (30 November 2026)
Deployment 109848156134e2580cf48220461bffaa56ae5321, READY.
- Home, Newsroom, SITREP, RSS, sitemap index and sitemap-0: HTTP 200.
- Preview HTML noindex; canonical points to faktavia.web.id.
- Sitemap excludes newsroom, admin, cari, tersimpan. 131 URLs in sampled sitemap.
- Sample article HTTP 200, NewsArticle JSON-LD, canonical, X metadata and article date/category present.
- Market FX HTTP 200: 8 currencies, 32 USD historical points, reference day 2026-11-27.
- AI endpoint GET returns 405; POST authentication, role isolation, actual model requests not yet tested.
- Social API HTTP 200: X received 158 from collector; Bluesky source 30; Threads warming, zero. Final combined response X 56 and Bluesky 4.
- BMKG quake API 28 items; wire API 160 items.
- Hotspot HTTP 503: FIRMS_MAP_KEY not configured.

Counts are observations, not fixed acceptance thresholds.

## Follow-up verification (30 November 2026)
Preview 5cc6afe18f6483dd9c4e4e8ab0d00a190e4404aa, READY. Direct HTTP checks: homepage, newsroom, SITREP, sitemap, RSS, market FX, hotspot, SiPongi, social, quake and wire HTTP 200; AI GET HTTP 405. NASA FIRMS now configured as sensitive branch-scoped preview variable. Four sensor responses succeeded: 4,014 observations, 1,125 selected for map. SiPongi: 1,680 observations in requested 24-hour window, 500 returned; preview-only. Social API returns X and Bluesky only; X collector received 181, no error in sample. SITREP HTML includes SiPongi controls and excludes Threads dropdown. Counts are snapshots, not incident totals. Follow-up commits b055644 and 7815f33 persist hotspot preferences and introduce SiPongi retry cooldown; smoke script updated in fe24bf3 (not run as a single script). Browser interaction and staff role tests remain outstanding.

## Blockers before production
- NASA FIRMS preview verified; rotate the previously shared credential before production and configure production separately after approval.
- SiPongi preview works; confirm permission for production use and redistribution. Do not enable production endpoint without confirmation.
- Verify radar data rights and georeferencing; do not label unimplemented radar as active.
- Threads removed from Faktavia monitor and scheduled monitoring. Original Railway collector remains untouched; verify X and collector stability, do not reset X credentials unnecessarily.
- Establish approved AI Gateway budget, privacy settings and model activation; complete staff role and error-path tests.
- Verify login, logout, article draft/review/approval, media visibility, ads role isolation, audit logs, session expiration and mobile UI using test accounts.
- Verify globe zoom, layers, local preferences, alerts and traffic filters in an actual browser.
- Social Distribution is manual copy preparation, not API posting or scheduling. Analytics collection is not enabled.
- Review production environment and content migration, backups and rollback.
- No production release, main merge, or production database writes without explicit approval.

## Repeatable smoke checks
Run node scripts/qa-preview.mjs <preview-host-url> against an accessible preview.
If deployment protection blocks access, use authorized Vercel tooling; never disable protection just for testing.
The script does not log response bodies, tokens or private material and does not send mutations.

## Deferred final review checklist
- [ ] Remind owner to set up Sender.net (chosen, postponed), verify free plan and sender DNS, complete double opt-in, unsubscribe, privacy and delivery tests before enabling real newsletter signup.
- [ ] Analytics: select provider and verify current pricing/privacy, review actual production privacy policy, activate measurement only after approval. Audience Intelligence provides real static build inventory and local aggregate CSV analysis; no visitor tracking yet.

## Feature freeze — owner decision, 30 November 2026
Stop adding features until the overall Faktavia release is complete. Defer Finance & Billing Desk, invoices, payment recording, automated billing and campaign performance reporting to post-launch; they are not launch requirements. Current commercial scope ends at Ads Manager, lead pipeline, campaign and creative management, editable rate card, media kit and draft proposal generator. No new paid services or production changes without owner approval.

Latest verified preview: commit 1a2119d, https://faktavia-dxtti4beo-faktavia.vercel.app. HTTP 200 checks: homepage (noindex present), Newsroom, SITREP, newsletter, partnerships, privacy, RSS, sitemap index, quake and social API. These are smoke checks, not end-to-end acceptance tests.

Current activation state supersedes earlier historical notes: Zoho mail configured; Sender API read-only authenticated test confirmed by owner screenshot; DNS authentication reported complete by owner; form embed configured but disabled while account review/form draft pending. Owner chose single opt-in with clear consent, CAPTCHA, duplicate/abuse and unsubscribe testing; earlier double opt-in requirement superseded subject to provider rules. Vercel Web Analytics script HTTP 200 in preview and consent gating present, real events not confirmed. AI Gateway still blocked by payment verification; can remain disabled at launch. Finish release QA, review data rights, production configuration, backups/rollback and hosting eligibility before separate production release approval. No automatic promotion.

## Cloudflare Pages trial 1bd015dc — 30 November 2026

Read-only HTTP GET checks against https://1bd015dc.faktavia-preview.pages.dev returned identical 34,990-byte HTML and HTTP 200 at all 16 URLs: home, newsroom, sitrep, newsletter, pasang-iklan, RSS, sitemap-index and nine API paths (newsroom-ai, newsletter-provider, globe-satellite with invalid date, hotspot, social, gempa, wire, market-fx, sipongi). The SHA-256 matches the repository root index.html (4b46461e7c232a65785f7fad11d0e64e91d918427a768db2468cf735497616fc). Preview noindex was absent. This deployment fails routing and artifact checks. Inspect its source branch, commit, build command, output directory, and Functions compilation in the Pages dashboard; these settings were not independently inspected. Repeat checks against the new immutable deployment URL before authenticated or performance QA.

After the owner reported changing Pages branch control, the project alias still served the legacy root HTML at /newsroom/, /api/newsroom-ai and /rss.xml. This development commit requests a new Git-connected build with the updated branch selection. Verify the resulting deployment rather than retrying an old main build.

Cloudflare deployment 0dcba4fe (81e0a02) succeeded after the branch change. Seven public page/feed checks returned distinct Astro pages or XML. BMKG returned 29 records, wire 160, FX 8, and Bluesky returned data. AI GET returned 405 and an invalid satellite date returned 400. X was unconfigured, FIRMS lacked its key, and SiPongi and Newsletter returned Preview only. The subsequent adaptor revision uses Pages request bindings and the exact preview host suffix plus faktavia-dev URL for preview gating. Production promotion, real newsletter sends and authenticated acceptance remain pending.

On deployment 7f846473 (ceb4fa9), Newsletter Desk rejected anonymous requests with 401, and SiPongi reached its upstream path but returned 503. The project alias still reported X not_configured and FIRMS_MAP_KEY missing immediately after the owner's configuration update. Rebuild from this development commit to pick up saved bindings, then check the new immutable host. No provider credentials included.

On 30 November 2026 the owner confirmed the authenticated Newsletter Desk connection check on Cloudflare preview after deployment 11616192. Sender returned group-level counts: Test group had one active subscriber, zero unsubscribes and zero bounces; Faktavia Subscribers had zero in all three categories. The UI reported sending disabled. This verifies authenticated read access to group statistics. Signup, unsubscribe processing and email delivery remain untested in this check.


## Final release preparation — 30 November 2026

Railway sitrep-collector development restarted successfully; no production service, credentials, or code changed. A subsequent read-only Vercel preview check at https://faktavia-fru7drs6e-faktavia.vercel.app returned HTTP 200 for home (noindex), Newsroom, SITREP, RSS, sitemap, social (X 60 / Bluesky 30 source counts), BMKG (29), FX (8), FIRMS (803 points), SiPongi (500 points). AI GET returned 405 and invalid satellite date 400. Newsletter anonymous check could not be completed through Vercel fetch. Counts are snapshots, not thresholds. Cloudflare public requests could not be inspected in the current tool session; owner browser verification on the latest immutable Pages URL is required, including actual social feed and hotspot data. A successful Railway restart does not establish Cloudflare parity.

Read-only Supabase faktavia-dev recheck: RLS enabled on all 13 public tables. Security advisor reports one warning, leaked password protection disabled. No database changes or backups performed. RLS presence does not establish role isolation. See https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection.

Tightened smoke checks: require both social sources to report ok and positive counts (rather than response shape alone); check unauthenticated Newsletter response, invalid satellite date and unknown Pages API. New checks must be run against the exact deployment; no pass claimed for the updated script yet. Release remains blocked on Pages live verification, browser role/workflow QA, verified backup and production database isolation, production configuration and approved domain cutover. AI, public newsletter signup and restricted providers may be deferred/disabled. No main merge or production DNS changes.

Owner confirmed Pages deployment 49876779 / 7dbc6703 successful. Owner API checks: Bluesky ok count 30; X unavailable count 0; FIRMS 1390 source observations, 804 returned points, all four sensors ok, partial false; SiPongi unavailable. Vercel comparator returned X unavailable and SiPongi 878 observations / 500 returned. Added bounded preview upstream failure diagnostics and removed cross-request pending I/O for SiPongi on Pages; this is a compatibility correction, not proof of the failure cause or live recovery. Respect upstream restrictions and cooldowns. Recheck exact new deployment; no production promotion.


## Vercel return — 30 November 2026

Owner chose to retain Vercel. Preview bf8b4f8 https://faktavia-riutqzcv1-faktavia.vercel.app READY. HTTP smoke: homepage noindex, Newsroom, SITREP, partnerships, newsletter, RSS, sitemap, BMKG (29), FX (8), FIRMS (804 points), SiPongi (500 points) and social HTTP 200; Bluesky 30 source items, X unavailable/timeout 0. AI GET 405. No authenticated browser workflow acceptance claimed. Cloudflare parity is no longer a gate. Added Vercel public binding validation with synthetic fixture tests (run node scripts/test-vercel-newsroom-env.mjs); requires fresh preview build verification. No database writes, backup or restore performed. Release remains pending.


## Newsroom publication preflight

Portal static Markdown collection, article route, homepage and RSS inspected; DB status does not affect public pages. Added a reviewed manual export/import bridge (admin/editor, due published only, no private media, safe text-only Markdown, no overwrite). No live article exported or deployed during this change. Browser export, test fixture execution and actual article preview/channel/RSS/sitemap QA remain to be verified. No database policy changes or production writes.
