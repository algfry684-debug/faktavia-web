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

## Blockers before production
- Configure approved NASA FIRMS key for preview and verify hotspot response.
- Verify radar data rights and georeferencing; do not label unimplemented radar as active.
- Verify Threads recovery and collector stability after memory-pressure incident; do not reset X credentials unnecessarily.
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
