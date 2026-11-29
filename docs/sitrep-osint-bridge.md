# Optional SITREP OSINT bridge (development only)

Reference: https://github.com/alexandephilia/sitrep-osint (MIT).
The existing OSINT collector needs a persistent Node/Python process and disk. Faktavia consumes its existing /api/x and /api/threads snapshots; Vercel does not run the collector.
Use an instance you operate and are authorized to access. Configure public-post collection only; never use sessions that can see non-public posts. Follow platform terms, respect rate limits and revocations; do not use account rotation to evade limits.
Keep the collector behind an authenticated HTTPS endpoint and restrict access to read-only snapshots. Upstream tokens belong only in server environments. The upstream response is normalized and private/no-store; this bridge is disabled outside Vercel Preview. Explicit private flags are rejected but the upstream does not consistently provide visibility metadata, so this is not sufficient for public production release.
Set on Faktavia Vercel Preview for dev/faktavia-genz only:
- SITREP_OSINT_URL: HTTPS origin of your collector (no path)
- SITREP_OSINT_TOKEN: authorized upstream token (sensitive)
- SITREP_OSINT_ENABLED: true

No X API credits are purchased by this integration. External hosting may incur charges. No hosted collector is provisioned by this commit. If the source returns a rate limit or is unavailable, the dashboard shows source status rather than invented posts.
