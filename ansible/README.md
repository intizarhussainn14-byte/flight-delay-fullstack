# Ansible deployment

Configures the existing EC2 server and deploys the application to it with Docker Compose. It never creates, stops or changes AWS resources.

Ansible runs in a Docker container, so Windows needs only Docker Desktop.

## Before you start

- Docker Desktop is running.
- The private key is at `%USERPROFILE%\.ssh\flight-delay-deployment`. If it is elsewhere, set `SSH_KEY` to its full path.
- The AWS security group allows SSH from your current public IP address.

The key stays outside the repository. It is mounted read-only and copied to the container's memory, which is cleared when the command ends.

## Commands

Run these from the repository root, in PowerShell or Command Prompt.

Build the Ansible image (once, and after changing `Dockerfile` or a `requirements` file):

```powershell
docker compose -f ansible/compose.yaml build
```

Test the connection:

```powershell
docker compose -f ansible/compose.yaml run --rm ansible ansible flight_delay -m ping
```

Check the syntax:

```powershell
docker compose -f ansible/compose.yaml run --rm ansible ansible-playbook site.yml --syntax-check
```

Preview the changes without making them:

```powershell
docker compose -f ansible/compose.yaml run --rm ansible ansible-playbook site.yml --check --diff
```

**Deploy:**

```powershell
docker compose -f ansible/compose.yaml run --rm ansible ansible-playbook site.yml --diff
```

Useful options:

| Option | Effect |
| --- | --- |
| `--tags app` | Deploy the application only, without the server setup |
| `--tags verify` | Only check that the application is healthy |
| `-e app_force_build=true` | Rebuild the images even if no file changed |

## What it does

| Role | Purpose |
| --- | --- |
| `preflight` | Stops unless the target is the expected EC2 instance running Ubuntu 24.04 and the local models are the approved ones |
| `common` | Base packages and the 2 GB swap file |
| `docker` | Docker Engine and the Compose plugin from Docker's official repository, started at boot |
| `app` | Backs up, uploads, builds and starts the application |
| `verify` | Checks container health, model files, the website, the API, and that ports 5000 and 8000 are closed |

- **Nothing changed means nothing restarts.** Files are compared by content. Images are rebuilt only if a file changed or the previous run did not finish.
- **A failed build leaves the running application alone.** Fix the problem and run the playbook again.
- **Packages are installed but not upgraded**, because a Docker upgrade restarts the application.
- **Files deleted from the project stay on the server.** The playbook never deletes application files there.
- **Check mode needs a server that is already set up.** On a new server, tasks that depend on Docker fail in check mode.

## Settings

- `inventory/hosts.yml`: server address and expected instance ID.
- `inventory/group_vars/flight_delay.yml`: everything else, including the approved model hashes.
- `inventory/known_hosts`: the server's public SSH key, which proves it is the right machine.

If the server gets a new IP address, update it in both `hosts.yml` and `known_hosts`. The key itself does not change.

If you intentionally replace a model, update its hash in `flight_delay.yml`.

## Restore a backup

Before changing application files, the playbook saves the old ones in `/home/ubuntu/flight-delay-backups` on the server. Model `.joblib` files are not included. Old backups are not removed automatically.

On the server, replace `<backup>` with a file name from that folder:

```bash
cd ~/flight-delay
tar -xzf ~/flight-delay-backups/<backup>.tar.gz
sudo docker compose build backend
sudo docker compose build gateway
sudo docker compose build frontend
sudo docker compose up -d --wait
```

The next playbook run uploads your local files again, so fix those first.
