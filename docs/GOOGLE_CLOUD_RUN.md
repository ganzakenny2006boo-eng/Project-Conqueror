# Google Cloud Run deployment notes

Project Conqueror is a Vite single-page application. The production server in `server.js` serves the built `dist/` directory, listens on Cloud Run's `PORT`, provides a `/healthz` readiness endpoint, and serves runtime frontend configuration from `/runtime-config.js`.

## Build and start

- Build: `npm run build`
- Start: `npm start`
- Health check: `/healthz`

The runtime server is compatible with a Node.js Cloud Run container that runs the commands above. It does not create a Cloud Run service or change any existing hosting resource.

## Existing service environment variables

Configure these on the existing approved Cloud Run service (or in the existing AI Studio deployment settings that supply its runtime environment):

- `VITE_SUPABASE_URL`: the URL of the existing Project Conqueror Supabase project.
- `VITE_SUPABASE_ANON_KEY`: the existing project's public anon/publishable key only.
- `VITE_SUPABASE_ENABLE_LIVE`: set to `true` only after the deployed origin and Supabase Auth redirect allowlist have been configured and checked.

These values are read by the server at runtime, so changing them does not require rebuilding the frontend. The server exposes only these three allowlisted public frontend values to the browser. It never serializes server environment variables generally and must never be given or configured to expose a Supabase service-role/secret key.

Keep the live flag unset or `false` until the correct existing production origin is known and included in Supabase Auth Site URL and redirect URLs. Invitation redirect environment variables remain server-side Edge Function secrets and are configured separately in Supabase.

## Important

This repository change prepares the application to run as a production web service. It does not deploy the application, create a new Cloud Run service, change Google Cloud billing, configure Auth redirects, or activate administrator accounts.
