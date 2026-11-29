# AI Editorial Studio — preview runbook

## Status
Research Desk and AI Editorial Studio are connected to the existing CMS. AI requests are disabled by default. There is no automatic publication, source browsing, or independent fact verification.

## Activation checklist
- Confirm the existing development Supabase project and staff role isolation.
- Configure an explicit project AI Gateway spend cap before enabling usage.
- In Vercel, scope AI_NEWSROOM_MODEL and AI_NEWSROOM_ENABLED to Preview, Git branch dev/faktavia-genz only.
- Candidate model: openai/gpt-4.1-mini (verified in live Gateway catalog on 2026-11-30). Recheck availability and data handling before enabling.
- Use Vercel OIDC or an approved securely stored AI_GATEWAY_API_KEY; never put credentials in browser code or Git.
- Enable AI_NEWSROOM_ENABLED=true only after cost/privacy approval, then redeploy preview.
- Test with invented non-sensitive material, never confidential sources.

## QA gates
1. Unauthenticated calls reject with 401, non-editorial roles with 403.
2. Production calls reject with 404. Disabled preview returns 503.
3. Invalid task/input returns 400 when enabled.
4. Review all five modes, including explicit attribution and uncertainty.
5. Check cancellation/logout during an active request; no result should appear in the next session.
6. Confirm output can be copied, writer/editor text can enter CMS without automatic saving, and editorial review remains mandatory.
7. Test mobile layout and role isolation. Check budget/usage in Gateway.
8. Do not promote development to production without release approval.

AI output is an unverified draft; human review and external source verification remain required.
