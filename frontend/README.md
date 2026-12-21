# Frontend

The Angular 22 interface for FlightInsight. It has two forms: the original 41-feature prediction and the **Research models** section with four models.

## Structure

| Path | Purpose |
| --- | --- |
| `src/app/app.*` | Page and original prediction form |
| `src/app/prediction.service.ts` | Calls the original `/predict` |
| `src/app/research-prediction.*` | Research models form and results |
| `src/app/research.service.ts` | Calls `/research/health` and `/research/predict` |
| `src/app/feature-schema.ts` | Fields and options of the forms |
| `src/environments/` | API addresses for each build |
| `proxy.conf.cjs` | Development proxy |
| `Dockerfile`, `nginx.conf.template` | Production image and Nginx configuration |

The available models and their thresholds come from the API. They are not stored in the frontend.

## Local setup

Requires Node.js 24. Run in this folder:

```powershell
npm ci
npm start
```

Open `http://localhost:4200`. For predictions, also start Flask and the PHP gateway as described in the [main README](../README.md#run-locally).

## Gateway and proxy

The development server forwards API requests, so the browser uses only one address:

| Request | Forwarded to | Variable to change it |
| --- | --- | --- |
| `/research/*` | PHP gateway, `http://127.0.0.1:8000` | `GATEWAY_TARGET` |
| `/api/*` | Flask, `http://127.0.0.1:5000` | `API_TARGET` |

If the gateway or Flask is not running, the research section shows that the models are unavailable. Start the service and select **Try again**.

## Docker

The image builds Angular with `--configuration production,docker` and serves it with Nginx, which sends `/research/*` and `/predict` to the PHP gateway. From the repository root:

```powershell
docker compose up --build
```

## Unit tests and production build

```powershell
npm test -- --watch=false
npm run build
```

The build goes to `dist/frontend/browser`. A plain `npm run build` is the GitHub Pages version, which sends the original form to the Vercel API and has no gateway.

## End-to-end tests

These are in the separate `e2e/` folder and use Playwright with the installed Chrome. See the [main README](../README.md#end-to-end-tests).
