# Testing and evidence

All runs below took place on 2026-12-21. Each evidence file records the start time in UTC, the command, the exit status and the output.

## Tests run locally

Run on Windows 11 against the current working files, one after another.

| Test | Result | Evidence |
| --- | --- | --- |
| Flask backend | 90 passed | [backend-tests.txt](evidence/backend-tests.txt) |
| PHP gateway with a stub Flask | 34 passed | [gateway-stub-tests.txt](evidence/gateway-stub-tests.txt) |
| PHP gateway, including a running Flask API | 42 passed (the same 34 and 8 live) | [gateway-live-tests.txt](evidence/gateway-live-tests.txt) |
| Angular unit tests | 14 passed | [angular-unit-tests.txt](evidence/angular-unit-tests.txt) |
| Angular production build | Succeeded | [angular-build.txt](evidence/angular-build.txt) |
| End-to-end in Chrome: Angular, PHP and Flask | 14 passed | [e2e-local-tests.txt](evidence/e2e-local-tests.txt) |
| Syntax of workflows, Compose files, PHP and the playbook | All valid | [config-checks.txt](evidence/config-checks.txt) |

The Docker images were not rebuilt locally for this evidence. The EC2 checks below cover the containers built on the server.

## Tests run against EC2

Run from the same computer against `http://54.160.28.153`.

| Test | Result | Evidence |
| --- | --- | --- |
| End-to-end in Chrome | 12 passed, 2 skipped | [e2e-ec2-tests.txt](evidence/e2e-ec2-tests.txt) |
| Website, all models, ports, container health and model hashes | All passed | [ec2-live-checks.txt](evidence/ec2-live-checks.txt), [script](evidence/ec2_checks.py) |

The two skipped tests simulate a stopped Flask service. They need a second gateway that only the local setup starts, and they passed locally.

## Ansible on production

Two production runs succeeded, both with `ok=30 changed=0 failed=0`. The record is based on the operator's terminal output and is not a raw log: [ansible-production-runs.md](evidence/ansible-production-runs.md).

## Not yet run on GitHub

**The current code has not been pushed, so no GitHub Actions result exists for it.** This includes three workflows that have never run on GitHub (`php-gateway.yml`, `frontend.yml`, `e2e.yml`) and the updated Docker job in `ci.yml`. So far only their syntax has been checked.

The last pushed commit, `86643d0`, is an older version of the project:

| Workflow | Result |
| --- | --- |
| [Full-stack CI](https://github.com/intizarhussainn14-byte/flight-delay-fullstack/actions/runs/47691388910) | Passed |
| [GitHub Pages deployment](https://github.com/intizarhussainn14-byte/flight-delay-fullstack/actions/runs/47691389065) | Failed; the site still shows an earlier deployment |

## Research evaluation

The research models were evaluated on 391,484 test flights. See [research-results.md](research-results.md). The tests above check that the software works. They do not measure prediction quality.

## Repeat the tests

Commands are in the [main README](../README.md#tests).
