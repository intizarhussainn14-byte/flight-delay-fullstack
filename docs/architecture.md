# Architecture

## Components

| Component | Technology | Role |
| --- | --- | --- |
| Frontend | Angular 22, served by Nginx in Docker | Prediction forms and results |
| Gateway | PHP 8.2 on Apache | Checks request format and forwards to Flask |
| Backend | Flask on Gunicorn | Validates features, runs the models, applies thresholds |
| Models | scikit-learn Random Forests | One original model and four research models |

All inference happens in Flask. The gateway and the frontend contain no model logic or thresholds.

## Local development

```mermaid
flowchart LR
    B["Browser"] --> NG["Angular dev server<br/>localhost:4200"]
    NG -->|"/research/*"| PHP["PHP gateway<br/>127.0.0.1:8000"]
    PHP --> F["Flask<br/>127.0.0.1:5000"]
    NG -->|"/api/predict (original form)"| F
    F --> R["Four research models"]
    F --> O["Original model"]
```

In development, the original form goes straight from the dev server to Flask. The research form always uses the gateway.

## Docker and AWS production

```mermaid
flowchart LR
    B["Browser"] -->|"HTTP port 80"| N
    subgraph EC2["EC2 t3.small, Docker Compose"]
        N["Nginx frontend<br/>public port 80"] -->|"/research/*"| P["PHP gateway<br/>internal port 80"]
        N -->|"/predict (original form)"| P
        P --> F["Flask and Gunicorn<br/>internal port 5000"]
        F --> R["Research model artifacts"]
        F --> O["Original model bundle"]
        H["Ubuntu host"]
    end
    OP["Operator"] -->|"SSH port 22, one IP only"| H
```

Only Nginx is published. The gateway and Flask can be reached only on the internal Docker network.

With the default `compose.yaml` on a development computer, the frontend uses port 4200 and the gateway is also published on port 8000. `compose.aws.yaml` changes this for the server.

## Older hosted version

This version is separate from EC2 and has no gateway.

```mermaid
flowchart LR
    B["Browser"] --> GP["GitHub Pages<br/>older Angular build"]
    B -->|"HTTPS /predict"| V["Vercel<br/>older Flask API"]
    V --> O["Original model"]
```

It cannot simply be pointed at EC2: browsers block an HTTPS page from calling a plain HTTP API.

## Prediction routes

| Route | Used by | Model | Features |
| --- | --- | --- | ---: |
| `POST /research/predict` | Research models section | One of four research models | 34 |
| `POST /predict` | Original form | Original Random Forest | 41 |

## When a service is down

| Failure | Response |
| --- | --- |
| Flask is stopped | The gateway returns 503 with a JSON error |
| The gateway is stopped | Nginx returns 502, or 504 after 5 seconds |

Flask runs one worker with four threads, so each research model is loaded into memory once, on first use.
