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

## GitHub Actions

All four test workflows passed on GitHub on 2026-12-21, for commit `aba2120` in [pull request #2](https://github.com/intizarhussainn14-byte/flight-delay-fullstack/pull/2):

| Workflow | Result |
| --- | --- |
| [Full-stack CI](https://github.com/intizarhussainn14-byte/flight-delay-fullstack/actions/runs/50865368432): backend tests, Angular build, Docker Compose with browser tests | Passed |
| [PHP Gateway CI](https://github.com/intizarhussainn14-byte/flight-delay-fullstack/actions/runs/50865369433) | Passed |
| [Angular Frontend CI](https://github.com/intizarhussainn14-byte/flight-delay-fullstack/actions/runs/50865369432) | Passed |
| [End-to-End CI](https://github.com/intizarhussainn14-byte/flight-delay-fullstack/actions/runs/50865369341) | Passed |

For later commits, see the checks on the pull request.

The GitHub Pages workflow runs only on `main`, so it has not run for this version. Its [last run](https://github.com/intizarhussainn14-byte/flight-delay-fullstack/actions/runs/47691389065), for commit `86643d0`, failed; the site still shows an earlier deployment.

## Vercel

The first Vercel preview of this version, for commit `aba2120`, failed: the bundle was 504.99 MB and the limit is 500 MB. The rule in `backend/.vercelignore` did not match the research models, and has been corrected. In a local run of Vercel's builder, the bundle without those files was 254.56 MB. That local build did not finish, because of a limit that also stops an older version known to deploy, so only a real deployment confirms the fix. See the Vercel check on the pull request.

## Research evaluation

The research models were evaluated on 391,484 test flights. See [research-results.md](research-results.md). The tests above check that the software works. They do not measure prediction quality.

## Repeat the tests

Commands are in the [main README](../README.md#tests).
