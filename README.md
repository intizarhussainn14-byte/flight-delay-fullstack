# FlightInsight — Flight Delay Prediction

A full-stack machine learning project that predicts whether a flight will arrive late. It has an Angular interface, a PHP gateway and a Flask API, and runs with Docker Compose on an AWS EC2 server.

It offers two kinds of prediction:

- **Research models:** four Random Forests that compare ordinary and severity-weighted training, for delays of at least 15 or 45 minutes.
- **Original model:** one Random Forest for delays of at least 15 minutes.

This is a research and teaching prototype, not a flight-status service.

## Links

- **Application on AWS EC2:** http://54.160.28.153
- [Repository](https://github.com/intizarhussainn14-byte/flight-delay-fullstack) and [GitHub Actions runs](https://github.com/intizarhussainn14-byte/flight-delay-fullstack/actions)

> The EC2 site uses plain HTTP and has no login. Do not submit sensitive information.

| Document | Contents |
| --- | --- |
| [docs/architecture.md](docs/architecture.md) | Diagrams and request paths |
| [docs/aws-deployment.md](docs/aws-deployment.md) | Server, security, updates, costs and shutdown |
| [docs/research-results.md](docs/research-results.md) | Method, results and limitations |
| [docs/testing-and-evidence.md](docs/testing-and-evidence.md) | Test results and evidence files |
| [ansible/README.md](ansible/README.md) | Automated deployment |
| [gateway/README.md](gateway/README.md) | PHP gateway setup, endpoints and errors |
| [frontend/README.md](frontend/README.md) | Angular development |

## Architecture

```text
Browser → Nginx (Angular) → PHP gateway → Flask → model files
```

| Folder | Purpose |
| --- | --- |
| `frontend/` | Angular interface and its Nginx image |
| `gateway/` | PHP gateway that checks request format and forwards to Flask |
| `backend/` | Flask API and model files |
| `e2e/` | Browser tests of the whole application |
| `ansible/` | Deployment to the EC2 server |
| `docs/` | Documentation, evidence and the research evaluation report |
| `src/`, `models/` | Preparation, training and results of the original model |

### Deployments

| Deployment | Version | Includes research models |
| --- | --- | --- |
| **AWS EC2**, http://54.160.28.153 | Current | Yes |
| [GitHub Pages frontend](https://intizarhussainn14-byte.github.io/flight-delay-fullstack/) | Older | No |
| [Vercel API](https://flight-delay-fullstack.vercel.app/health) | Older; used only by GitHub Pages | No |

GitHub Pages is **not** connected to the EC2 gateway. It calls the Vercel API, which serves only the original model.

## Try it

1. Open http://54.160.28.153.
2. In **Research models**, choose a model, select **Load sample**, then **Predict delay**.
3. In the original form, select **Load sample**, then **Analyze flight**. The sample returns **No 15-minute delay predicted**, with a delay probability of about **39.5%**.

A correct sample result shows that the application works. It does not measure prediction quality.

## Environment

Verified development environment:

| Component | Version |
| --- | --- |
| Python | 3.12.10 |
| scikit-learn | 1.9.1 |
| pandas | 3.0.6 |
| NumPy | 2.5.3 |
| SciPy | 1.18.1 |
| joblib | 1.6.0 |
| Node.js | 24.22.0 |
| npm | 11.19.1 |
| Angular | 22 |
| Docker Engine | 29.9.3 |
| Docker Compose | 5.7.1 |
| PHP | 8.2.12 |

Backend runtime dependencies are declared in `backend/requirements.txt`; `backend/requirements-dev.txt` adds pytest for testing. Frontend dependencies are recorded in `frontend/package-lock.json`. The backend Python version is configured in `backend/.python-version`.

## Installation on Windows

Run in Command Prompt:

```bat
git clone https://github.com/intizarhussainn14-byte/flight-delay-fullstack.git
cd flight-delay-fullstack
py -3.12 -m venv .venv
.venv\Scripts\activate.bat
python -m pip install -r backend\requirements-dev.txt
cd frontend
npm ci
cd ..
```

In PowerShell, activate the environment using `.\.venv\Scripts\Activate.ps1`.

To run the PHP gateway without Docker, you also need PHP 8.1 or later with the `curl` extension.

## Run locally

Start all three services, each in its own PowerShell window, from the repository root. If `php` is not on your PATH, use its full path, for example `C:\xampp\php\php.exe`.

1. Flask:

   ```powershell
   .\.venv\Scripts\python.exe backend\app.py
   ```

2. PHP gateway:

   ```powershell
   php -S 127.0.0.1:8000 gateway/public/index.php
   ```

3. Angular:

   ```powershell
   cd frontend
   npm start
   ```

Open `http://localhost:4200`. The Angular development server forwards `/research/*` to the gateway and `/api/*` (the original form) to Flask. To use other addresses, see [frontend/README.md](frontend/README.md#gateway-and-proxy).

## Run with Docker Compose

Requires Docker Desktop with the engine running. From the repository root:

```bat
docker compose up --build
```

Then open `http://localhost:4200`.

| Service | Container | Image base | URL |
| --- | --- | --- | --- |
| Angular production build (Nginx) | `flight-frontend` | `nginx:stable-alpine` | `http://localhost:4200` |
| PHP gateway (Apache) | `flight-gateway` | `php:8.2-apache` | `http://localhost:8000/research/health` |
| Flask API (Gunicorn) | `flight-backend` | `python:3.12-slim` | Internal only |

- Requests go from the browser to Nginx, then to the PHP gateway, then to Flask. Both the original and the research predictions use this path.
- The backend image contains the original model and the four research models. It runs one Gunicorn worker with four threads as a non-root user, so each model is loaded into memory only once.
- Each service starts only after the one behind it passes its health check.
- The frontend image uses the `docker` build configuration in `angular.json`, which sends all requests to the same origin instead of the hosted API.
- `.dockerignore` files keep virtual environments, `node_modules`, build output, caches, tests, and `.env` files out of the build context.

Useful commands:

| Command | Purpose |
| --- | --- |
| `docker compose up -d` | Start in the background |
| `docker compose ps` | Show container status and health |
| `docker compose logs -f` | Follow logs |
| `docker compose down` | Stop and remove containers and network |

Optional environment variables, set in the shell or in a `.env` file next to `compose.yaml`:

| Variable | Default | Purpose |
| --- | --- | --- |
| `FRONTEND_PORT` | `4200` | Host port of the application |
| `GATEWAY_PORT` | `8000` | Host port of the PHP gateway |
| `FLASK_TIMEOUT_SECONDS` | `30` | Longest wait for a Flask response |

## Deploy to AWS

The EC2 server is configured and updated with Ansible, which runs in Docker. You need Docker Desktop, the SSH private key, and an IP address that the server's firewall allows.

```powershell
docker compose -f ansible/compose.yaml build
docker compose -f ansible/compose.yaml run --rm ansible ansible-playbook site.yml --check --diff
docker compose -f ansible/compose.yaml run --rm ansible ansible-playbook site.yml --diff
```

The first command builds the Ansible image, the second previews the changes, and the third deploys. Details: [ansible/README.md](ansible/README.md) and [docs/aws-deployment.md](docs/aws-deployment.md).

## API

These paths are available through the gateway, on EC2 and in Docker:

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/research/health` | Status, available models and thresholds |
| POST | `/research/predict` | Prediction from a research model, with 34 features |
| POST | `/predict` | Prediction from the original model, with 41 features |

Flask also has `GET /health` for the original model. The gateway does not expose it. The hosted Vercel API offers only `/health` and `/predict`.

### Research prediction

| `model` | Predicts | Training |
| --- | --- | --- |
| `model_a_baseline` | Delay of 15 minutes or more | Class balancing |
| `model_a_severity_weighted` | Delay of 15 minutes or more | Class balancing and severity weights |
| `model_b_baseline` | Delay of 45 minutes or more | Class balancing |
| `model_b_severity_weighted` | Delay of 45 minutes or more | Class balancing and severity weights |

All four need the same **34 features** (25 numeric, 9 categorical), all known before departure. They are listed in [docs/research-results.md](docs/research-results.md#inputs-the-34-feature-contract). Actual arrival delay (`ArrDelay`) is rejected.

Example, from the repository root, using [docs/examples/research_request.json](docs/examples/research_request.json):

```powershell
curl.exe -X POST "http://54.160.28.153/research/predict" -H "Content-Type: application/json" --data-binary "@docs/examples/research_request.json"
```

Response:

```json
{
  "decision_threshold": 0.5082978151728585,
  "delay_probability": 0.3815455927305697,
  "delay_threshold_minutes": 15,
  "disclaimer": "Research prototype; not a guarantee of flight status.",
  "label": "Not delayed by 15 minutes or more",
  "model": "model_a_baseline",
  "prediction": 0,
  "severity_weighted": false,
  "unknown_categories": []
}
```

`prediction` is `1` when `delay_probability` is at least `decision_threshold`.

### Original prediction

```powershell
curl.exe -X POST "http://54.160.28.153/predict" -H "Content-Type: application/json" --data-binary "@backend/test_payload.json"
```

Example sample response:

```json
{
  "classes": [0, 1],
  "delay_probability": 0.39497275308848623,
  "disclaimer": "Teaching prototype; not a guarantee of flight status.",
  "label": "Not delayed by 15 minutes or more",
  "model_version": "1.0",
  "prediction": 0,
  "probabilities": [0.6050272469115138, 0.39497275308848623],
  "task": "classification"
}
```

The last digits of a probability can vary slightly between calls.

### Validation

The API rejects malformed JSON, missing or extra fields, wrong types, and empty categorical values. It does not check every feature's range or whether related fields agree, so a successful response does not mean that the flight is realistic. For error codes, see [gateway/README.md](gateway/README.md#endpoints).

## Tests

Results from 2026-12-21, with recorded output in [docs/testing-and-evidence.md](docs/testing-and-evidence.md):

| Test | Result |
| --- | --- |
| Flask backend | 90 passed |
| PHP gateway | 34 passed; 42 including a running Flask API |
| Angular unit tests | 14 passed |
| End-to-end, local | 14 passed |
| End-to-end, EC2 | 12 passed, 2 skipped (they need the local setup) |

Run them from the repository root:

```powershell
.\.venv\Scripts\python.exe -m pytest -q backend\tests
php gateway/tests/run.php
cd frontend
npm test -- --watch=false
```

### End-to-end tests

The Playwright tests start Flask, the PHP gateway and Angular, then test the application in Chrome. They need Chrome, installed frontend dependencies, and free ports 4200, 5000, 8000 and 8001.

```powershell
cd e2e
npm ci
$env:PYTHON = "$PWD\..\.venv\Scripts\python.exe"
$env:PHP = 'C:\xampp\php\php.exe'
npm test
```

`PYTHON` and `PHP` are optional when both programs are on your PATH.

To test an application that is already running, set its address first. Two tests are then skipped.

```powershell
$env:E2E_BASE_URL = 'http://localhost:4200'
npm test
```

## GitHub Actions

| Workflow | What it does |
| --- | --- |
| `ci.yml` | Backend tests, Angular build, and a Docker Compose build with browser tests |
| `php-gateway.yml` | PHP syntax and gateway tests with a stub Flask |
| `frontend.yml` | Angular unit tests and production build |
| `e2e.yml` | End-to-end tests with Flask, PHP and Angular |
| `pages.yml` | Builds Angular and deploys it to GitHub Pages, on pushes to `main` |

The first four run on pushes and pull requests to `main`. None of them deploys to EC2, and `pages.yml` does not wait for the tests to pass.

For which results exist on GitHub, see [docs/testing-and-evidence.md](docs/testing-and-evidence.md#not-yet-run-on-github).

The Vercel project deploys the `backend` folder separately. `backend/.vercelignore` is meant to leave the research models out of it; this has not been tested in a real deployment.

## Research results

Test set: 391,484 flights, July 12–31, 2022.

| Model | F1 | PR-AUC | ROC-AUC | Recall |
| --- | ---: | ---: | ---: | ---: |
| A baseline (15 min) | 0.4675 | 0.4138 | 0.6821 | 0.6134 |
| A severity-weighted (15 min) | 0.4549 | 0.3803 | 0.6586 | 0.6255 |
| B baseline (45 min) | 0.2865 | 0.2087 | 0.6666 | 0.4080 |
| B severity-weighted (45 min) | 0.2655 | 0.1974 | 0.6483 | 0.3480 |

**Severity weighting did not improve overall performance.** For the method, full results and limitations, see [docs/research-results.md](docs/research-results.md).

## Dataset and research reference

Dataset: [Flight Delay Dataset (2018–2022)](https://www.kaggle.com/datasets/robikscube/flight-delay-dataset-20182022), published on Kaggle by robikscube.

Both model sets use `Combined_Flights_2022.csv`. For the original model, the preparation script:

- Excludes cancelled and diverted flights.
- Removes records with a missing target.
- Samples 25% of the remaining records within each processing chunk, using seed 42.
- Adds five engineered features.
- Exports `flights_sample.csv`.

Large datasets are excluded from Git. Obtain the source data from Kaggle and review its usage terms before redistribution.

Research reference:

AlBassam, S. A. A., & AlShahrani, S. D. N. (2025). Flight delay prediction: Evaluating machine learning algorithms for enhanced accuracy. *PLOS ONE, 20*(12), e0335141. https://doi.org/10.1371/journal.pone.0335141

This student implementation uses its own training configuration and evaluation results. It does not reproduce the paper’s complete experimental methodology.

## Original model

### Evaluation

Decision Tree and Random Forest classifiers were trained using an 80/20 stratified split with random seed 42. Both use balanced class weights.

| Model | Accuracy | Precision | Recall | F1 | ROC-AUC |
| --- | ---: | ---: | ---: | ---: | ---: |
| Decision Tree | 0.6608 | 0.3366 | 0.5849 | 0.4273 | 0.6843 |
| Random Forest | 0.6848 | 0.3602 | 0.5891 | 0.4471 | 0.7074 |

These are recorded hold-out results from `models/results.csv`. Precision, recall, and F1 describe the delayed class.

Random Forest was selected because it had the higher F1 score on this split. The application serves this selected model; it does not combine both classifiers.

Because model selection used the same hold-out results shown above, these scores are not an independent final evaluation of the selected model.

### Target and input schema

Target: `ArrDel15`.

- `0`: arrival delay below 15 minutes.
- `1`: arrival delay of at least 15 minutes.

The model predicts a class and class probabilities; it does not predict delay duration.

The input contains **41 features: 27 numeric and 14 categorical**. Exact names, order, and types are recorded in `models/model_metadata.json`.

#### Numeric features

`Quarter`, `Month`, `DayofMonth`, `DayOfWeek`, `CRSDepTime`, `CRSArrTime`, `CRSElapsedTime`, `Distance`, `DistanceGroup`, `Flight_Number_Marketing_Airline`, `Flight_Number_Operating_Airline`, `DOT_ID_Marketing_Airline`, `DOT_ID_Operating_Airline`, `OriginAirportID`, `OriginAirportSeqID`, `OriginCityMarketID`, `OriginStateFips`, `OriginWac`, `DestAirportID`, `DestAirportSeqID`, `DestCityMarketID`, `DestStateFips`, `DestWac`, `DepHour`, `ArrHour`, `DayOfYear`, `IsWeekend`.

#### Categorical features

`Airline`, `Origin`, `Dest`, `OriginState`, `DestState`, `Marketing_Airline_Network`, `Operated_or_Branded_Code_Share_Partners`, `DepTimeBlk`, `ArrTimeBlk`, `Operating_Airline`, `IATA_Code_Marketing_Airline`, `IATA_Code_Operating_Airline`, `Tail_Number`, `Route`.

#### Engineered features

| Feature | Calculation |
| --- | --- |
| `DepHour` | `(CRSDepTime // 100) % 24` |
| `ArrHour` | `(CRSArrTime // 100) % 24` |
| `DayOfYear` | Day number derived from `FlightDate` |
| `IsWeekend` | `1` when `DayOfWeek` is 6 or 7; otherwise `0` |
| `Route` | `Origin + "_" + Dest` |

Feature engineering occurs in the dataset preparation script, outside the saved preprocessing pipeline. The original form supplies all 41 features explicitly. Related fields must remain consistent. Never include the target in prediction requests.

### Saved preprocessing and model

`backend/models/model_bundle.joblib` contains:

- A fitted pipeline containing a `ColumnTransformer` and Random Forest classifier.
- An `OrdinalEncoder` for categorical features and numeric passthrough.
- Feature names, task, class labels, and model version.

Unknown categories are encoded as `-1` by the fitted encoder. Supply meaningful values consistent with the training schema. Load only trusted model artifacts. No retraining is required to run the application.

### Training and preparation scripts

`src/` contains dataset inspection, preparation, training, and original model-testing scripts. Re-running training requires the source dataset under `data/` and an existing `models/` output folder. Training dependencies are listed in `requirements-training.txt`.

Some development utilities require files intentionally excluded from the repository:

| Utility | Required excluded files |
| --- | --- |
| `backend/package_model.py` | Original `models/flight_delay_model.pkl` |
| `backend/make_payload.py` | `data/flights_sample.csv` |
| `backend/test_pipeline.py` | Original `models/flight_delay_model.pkl` |
| `src/test_model.py` | Original model and sample CSV |

These files remain in the original training workspace. They are not needed to run Flask, the Angular form, Docker Compose, or the backend API tests because the packaged bundle and sample JSON are included.

## Limitations

- Research and teaching prototype, not an operational flight-status service.
- Trained on historical 2022 flights; performance on other periods may differ.
- Cancelled and diverted flights were excluded.
- Probabilities have not been calibrated.
- No live airline, weather or airport data is connected.
- The original model was compared on one random split. The research models were tested on later dates, but only on 20 days in one summer.
- The EC2 deployment is one server, without HTTPS, login or rate limiting.
