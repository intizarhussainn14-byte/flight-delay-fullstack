# Ansible production runs, 2026-12-21

**Source:** operator-captured terminal output supplied during project handover. This page is a summary written from that output. It is not a raw terminal log, and the full output is not stored in this repository.

| Item | Value |
| --- | --- |
| Date | 2026-12-21 |
| Target | EC2 instance `i-0cd0f3f087b841598` in `us-east-1` |
| Playbook | `ansible/site.yml` |
| Runs | 2, both successful |

## Recaps

| Run | Recap |
| --- | --- |
| 1 | `ok=30 changed=0 unreachable=0 failed=0 skipped=8 rescued=0 ignored=0` |
| 2 | `ok=30 changed=0 unreachable=0 failed=0 skipped=8 rescued=0 ignored=0` |

The server was already set up by hand to the state that the playbook describes, so `changed=0` was expected in both runs. The runs show that the playbook matches the server and leaves a correct server alone. They do not show it installing or updating anything on production.

## What the runs confirmed

The playbook fails if any of these checks fails:

- The target is the expected EC2 instance.
- The local model files, and those inside the backend container, match the approved SHA-256 values.
- All three containers are healthy.
- The public website loads.
- A request passes through Nginx, PHP and Flask, and four research models are listed.
- Ports 5000 (Flask) and 8000 (gateway) cannot be reached from outside.

## Independent support

The server's system log was read separately on the same day. It shows two complete sequences of the playbook's module calls, 21 calls each, at 17:33:55–17:34:57 and 17:37:11–17:38:38 UTC. All containers had been running since before the first one, so neither restarted them.

The log does not record the recap lines, nor whether a run used check mode. Those details rest on the operator's output.

The same conditions were checked again later, without Ansible: see [ec2-live-checks.txt](ec2-live-checks.txt).
