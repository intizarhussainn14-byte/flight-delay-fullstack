# PHP API gateway

A thin REST gateway in front of the Flask API. It checks the shape of each request, forwards it to Flask and returns Flask's answer. Models, features, preprocessing and thresholds are handled only by Flask.

Requires PHP 8.1 or later with the `curl` extension. Composer is not needed.

## Configuration

| Environment variable | Default | Purpose |
| --- | --- | --- |
| `FLASK_API_URL` | `http://127.0.0.1:5000` | Base URL of the Flask API |
| `FLASK_TIMEOUT_SECONDS` | `30` | Longest wait for a Flask response, in whole seconds |

## Run locally

From the repository root in PowerShell. If `php` is not on your PATH, use its full path, for example `C:\xampp\php\php.exe`.

Terminal 1, Flask:

```powershell
.\.venv\Scripts\python.exe backend\app.py
```

Terminal 2, gateway:

```powershell
$env:FLASK_API_URL = 'http://127.0.0.1:5000'
php -S 127.0.0.1:8000 gateway/public/index.php
```

Check it: `curl.exe http://127.0.0.1:8000/research/health`

`php -S` is a development server. The Docker image (`gateway/Dockerfile`) serves the gateway with Apache; `docker compose up --build` in the repository root starts it with the whole application. For any other server, send all requests to `gateway/public/index.php` and make `gateway/public` the web root.

## Endpoints

| Method | Path | Request |
| --- | --- | --- |
| GET | `/research/health` | None |
| POST | `/predict` | JSON object with the 41 features of the original model |
| POST | `/research/predict` | JSON object with `model` (string) and `features` (object with the 34 research features) |

`/research/health` lists the available models. Successful responses are exactly what Flask returns.

Errors are JSON objects with an `error` message:

| Status | Meaning |
| --- | --- |
| 400 | Invalid JSON, `model` or `features`, or Flask rejected the input (includes Flask's details) |
| 404, 405 | Unknown path or wrong method |
| 413, 415 | Body over 64 KB, or `Content-Type` is not `application/json` |
| 500 | Gateway misconfigured, or Flask failed to process the prediction |
| 502 | Flask returned an unexpected response |
| 503 | Flask or its research models are unavailable |
| 504 | Flask took too long to respond |

## Tests

```powershell
php gateway/tests/run.php
php gateway/tests/run.php http://127.0.0.1:5000
```

The first command uses a stand-in for Flask. The second also checks all four models against a running Flask API.
