# LocalLink AI

Full-stack local services marketplace with SQLite persistence.

## Local development

```powershell
npm install
npm run dev
```

- Web: `http://localhost:5173`
- API: `http://localhost:4000`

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

## AI assistant

The floating assistant uses the Gemini API. Set `GEMINI_API_KEY` in your hosting provider's
secret environment variables; the key is only used by the server and must never be added to
frontend code or committed. `GEMINI_MODEL` defaults to `gemini-2.5-flash`.
User prompts and a limited worker catalog are sent to Google to generate answers and service
recommendations. Without the key, the rest of the app works and the assistant reports that it
needs configuration.

## CI/CD

The GitHub Actions workflow in `.github/workflows/ci.yml` runs on pushes to `main` and pull
requests targeting `main`. It installs dependencies, runs the TypeScript and server syntax
checks, and builds the frontend. Render is configured with `autoDeployTrigger: checksPass`,
so a connected Render service deploys a commit only after its GitHub checks pass.

Connect the repository's `render.yaml` as a Render Blueprint and set `GEMINI_API_KEY` in the
service's secret environment variables. Protect the `main` branch in GitHub if merges should
also require the CI check.
