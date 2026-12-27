# Private deployment checklist

1. Review the environment template. Create a fresh database with TLS and limited privileges. [Neon](https://neon.com/pricing) offers a free tier. Check current quotas and connection limits.
2. The [Render free web service](https://render.com/docs/free) can run the Dockerfile and serve the client. It can sleep when idle. Use the included Blueprint, fill in a direct DATABASE_URL and the final HTTPS ORIGIN. Keep DEMO false. Use one instance and restrict access during review. The container applies migrations before listening.
3. [Cloudflare Pages](https://developers.cloudflare.com/pages/platform/limits/) can host dist separately if a same-origin proxy routes /api to the service. Avoid cross-origin cookies.
4. Validate /api/health and session cookies. Back up persistent data before migrating. Free quotas and enrollment requirements can change. Review provider billing before enabling services.
5. Before the first private launch set OWNER_NAME, OWNER_EMAIL and a unique OWNER_PASSWORD in the provider's secret manager. Run npx tsx server/bootstrap.ts once against the migrated database. Remove those bootstrap variables afterward. Anonymous registration is disabled.
