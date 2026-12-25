# LocalLink AI

Full-stack local services marketplace with SQLite persistence.

## Local development

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

- Web: `http://localhost:5173`
- API: `http://localhost:4000`

Set `RESEND_API_KEY` and `RESEND_FROM_EMAIL` in `.env` before creating accounts. Resend requires
a verified sender domain for sending to arbitrary email addresses.

## Production

```powershell
npm run build
npm start
```

The server serves the built frontend and API on port `4000`.

## Deployment

For the included free Render preview, `LOCALLINK_DB_PATH` is stored on the service's
ephemeral filesystem. SQLite data can be lost when the free service restarts, spins down,
or redeploys.

```text
LOCALLINK_DB_PATH=/app/data/locallink.db
```

The included `Dockerfile` builds the frontend and runs the Express server. For durable SQLite
storage, switch the Render service to a paid plan and attach a persistent disk at `/app/data`.

## Account registration and email

Registration requires a password of at least 12 characters. By default, accounts can be used
immediately without email verification; the server stores password hashes and opaque sessions,
and the browser uses an HttpOnly session cookie. In this mode, email addresses are not confirmed
and no verification or welcome emails are sent.

Set `REQUIRE_EMAIL_VERIFICATION=true` to require verified addresses. In that mode, the server
stores expiring verification tokens and sends the welcome email after successful verification.
Use this only after configuring a sender that can deliver to your users.

Email is sent through Resend. Set these server-side environment variables:

- `RESEND_API_KEY`: Resend API key; keep it in the hosting provider's secret settings.
- `RESEND_FROM_EMAIL`: sender identity on a domain verified in Resend.
- `REQUIRE_EMAIL_VERIFICATION`: set to `true` to require email verification; defaults to `false`.
- `PUBLIC_APP_URL`: public application URL used in verification links.
- `TRUSTED_ORIGINS`: comma-separated allowed browser origins.

The Resend test sender is restricted to approved recipients. To send emails to arbitrary users,
verify a sender domain first. Resend free-tier limits and availability apply; email delivery is
not guaranteed while the provider is unconfigured or unavailable.

## AI assistant

The floating assistant uses the Gemini API. Set `GEMINI_API_KEY` in your hosting provider's
secret environment variables; the key is only used by the server and must never be added to
frontend code or committed. `GEMINI_MODEL` defaults to `gemini-2.5-flash`.
User prompts and a limited worker catalog are sent to Google to generate answers and service
recommendations. Without the key, the rest of the app works and the assistant reports that it
needs configuration.

## CI/CD

The GitHub Actions workflow in `.github/workflows/ci.yml` runs on pushes to `main` and pull
requests targeting `main`. It installs dependencies, runs focused tests, TypeScript and server
syntax checks, and builds the frontend. Render is configured with `autoDeployTrigger: checksPass`,
so a connected Render service deploys a commit only after its GitHub checks pass.

Connect the repository's `render.yaml` as a Render Blueprint and set `GEMINI_API_KEY`,
`RESEND_API_KEY`, and `RESEND_FROM_EMAIL` in the service's secret environment variables.
Protect the `main` branch in GitHub if merges should also require the CI check.
