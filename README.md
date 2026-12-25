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

Set `LOCALLINK_DB_PATH` to a persistent volume location, for example:

```text
LOCALLINK_DB_PATH=/app/data/locallink.db
```

The included `Dockerfile` builds the frontend and runs the Express server. Mount `/app/data`
as persistent storage so users, bookings, favorites, notifications, and chat messages survive
deployments and restarts.
