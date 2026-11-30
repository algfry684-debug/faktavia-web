# Faktavia Newsroom — development architecture

Production remains on main and the existing Markdown pipeline. No production database changes or secrets in Git. Provision a separate Supabase development project before integration.

## Modules
- Supabase Auth: invite-only staff; no public signup; MFA for administrators before release.
- Staff membership: database-controlled roles (admin, editor, reporter, commercial); never trust user metadata.
- Editorial: categories, articles, revisions, review decisions, audit events; draft -> review -> approved -> scheduled/published; editor-only publication; reporter owns drafts; published public read only after publish_at.
- Advertising: advertisers, campaigns, creatives, placements, schedules; commercial staff cannot edit editorial content. Public delivery only active approved creatives within schedule; validate destination URLs and label sponsored content.
- Storage: private draft media, separate approved public media; restrict upload type and size.
- Admin: /newsroom/ with authenticated data requests; RLS enforced independently of UI. Never expose service-role credentials.

## Rollout
1. Confirm organization and provision isolated development project in Singapore.
2. Review current Supabase docs; create schema, explicit grants and RLS, verify with anon and each staff role; run advisors.
3. Configure preview-only public URL and publishable key, invite initial admin securely.
4. Implement login and CMS with audit trail, then Ads Manager.
5. Test preview and migrate existing articles non-destructively; preserve slugs. Keep production Markdown source until explicit cutover approval.

## Release gates
No production deployment, no production database writes, no main merge without approval. Verify role isolation, publication timing, draft privacy, accessibility, mobile behavior, backups and rollback. No ad tracking or personal data collection until privacy requirements are defined.


## Publication bridge for initial Vercel release

Audit found that Astro homepage, channels, article routes and RSS only read Markdown `src/content/berita`. The CMS status action deliberately did not publish a public article. To preserve the static architecture and staff-only database, add a manual reviewed export: an authenticated admin/editor downloads a fresh due/published CMS article JSON package (no internal IDs, account/session data, or private cover). Export converts rich text to plain text; Markdown source is also treated as text during import. The operator reviews byline, formatting, cover rights and SEO; the import command `node scripts/import-newsroom-publication.mjs <package.json> --reviewed-preview` validates status, timestamp, slug/category/format, escapes text, rejects private/signed cover URLs, and creates a new Markdown file without overwrite. It does not push or deploy. Review Git diff, commit only to dev/faktavia-genz, verify preview article, channel, search, RSS and sitemap, then separately approve production release. Revisions/archives require manual Git review/removal; scheduling alone does not publish automatically. No anonymous CMS grants, GitHub tokens in browser, deploy hooks or production writes. This is a manual bridge, not real-time CMS publishing. Production integration and automatic publication are separate work. Fixture test command: `node scripts/test-newsroom-publication.mjs`; run before claiming pass.
