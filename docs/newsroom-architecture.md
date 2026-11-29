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
