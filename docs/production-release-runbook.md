# Faktavia production release preparation — 30 November 2026

## Freeze and recovery anchor
- Release candidate source before this documentation commit: 74ea8fa0dfeced4dd4714a43bafcc45fcdc0cf16, branch dev/faktavia-genz.
- Verified preview: https://faktavia-7urojuqq9-faktavia.vercel.app (commit 74ea8fa); 15 HTTP checks passed. Browser role and interaction tests remain pending.
- Existing production: dpl_7usu4zm5iKraCj8dz36XPxE3XR5t, commit ab09b7939435eadb90254177e74fd765023a27dc, main. Retain as rollback target; verify active domain association before release.
- No production DNS, branch or deployment change made. Keep IDwebhost nameservers and Zoho/Sender records unchanged.

## Database preparation
- Supabase organization is Free; both active free project slots are in use (faktavia-dev and si-pdbk-skripsi). Do not pause, alter or delete SI-PDBK. Separate Faktavia production project requires an available slot or approved paid plan.
- Nine historical Faktavia development migrations are archived in supabase/migrations, in original order, including schema, RLS, functions, triggers, storage bucket and initial reference seeds. These are not a full backup and have not been replay-tested. Do not run them again on the existing database.
- Before using a fresh project, replay and verify against clean Supabase, compare schema/grants/policies, test auth/storage, invite actual staff individually, assign roles, confirm production project URL, no test data or existing auth sessions copied.
- Obtain encrypted off-site logical backup through Supabase CLI db dump and separate storage export; test restore before switch. No database contents, credentials, tokens or user data in GitHub.
- Development newsletter subscriber table intentionally accepts synthetic @example.test only. Sender is source of truth for real subscribers. Do not migrate demo subscribers or incidents.

## Release gates
- Decide hosting: current Vercel Hobby is personal/non-commercial only. For commercial Faktavia use eligible hosting/plan; no paid upgrade without owner approval.
- Provision isolated production database, review source guards hardcoded to development ref or preview target. Configure production env explicitly (public publishable key only, server-only sensitive secrets). Keep test-only features disabled. Review canonical domain and indexing, public editorial content and actual CMS publishing flow (static build content versus database).
- Keep AI disabled pending payment eligibility, budget and privacy approval. Newsletter signup disabled pending Sender account approval, publication and single opt-in abuse/consent/unsubscribe tests. Verify real analytics events, privacy and production gating. Keep restricted SiPongi/radar integrations disabled until rights verified; rotate FIRMS key before production. Verify X collector.
- Verify staff roles, session logout, editorial workflow, media approval, commercial role limits, UI/mobile/globe, and actual backend interactions. Resolve leaked-password protection advisory as plan permits. Review privacy policy and tax/contract/hosting requirements.
- Stage a production-equivalent build without assigning live domain where supported. Test and verify exact build. Only promote or merge main after explicit release approval.
- After promotion, smoke-test homepage, articles, RSS/sitemap, login, SITREP, email links, analytics consent, and check runtime errors. If severe regression, roll back to recorded previously healthy deployment, verify live domain; database restore is separate and must not overwrite new data without review.
- Finance/Billing and reporting deferred until after launching. No additional feature development.
