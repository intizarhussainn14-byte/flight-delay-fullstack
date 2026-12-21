# AWS deployment

The application runs on one EC2 server: **http://54.160.28.153**

> **Do not submit sensitive information.** The site uses plain HTTP without TLS, and has no login or rate limiting.

## Configuration

| Setting | Value |
| --- | --- |
| Instance | `i-0cd0f3f087b841598`, `t3.small`, `us-east-1` |
| System | Ubuntu 24.04 LTS, x86-64 |
| Disk | 20 GB gp3, encrypted, deleted when the instance is terminated |
| Memory | 2 GB plus a 2 GB swap file |
| Software | Docker Engine and Compose from Docker's official repository |
| Application folder | `/home/ubuntu/flight-delay` |

Three containers run behind one public port. See [architecture.md](architecture.md).

`compose.aws.yaml` adds the server settings to `compose.yaml`: only port 80 is published, containers restart automatically, and logs are limited in size.

## Network access

| Port | Access |
| --- | --- |
| 80 | Public |
| 22 (SSH) | The operator's IP address only |
| 5000 (Flask), 8000 (gateway) | Not reachable from outside |

If the operator's IP address changes, SSH and Ansible stop working until the security group rule is updated.

## Deploy with Ansible

Ansible runs in Docker, so Windows needs only Docker Desktop and the SSH private key, which stays outside the repository. Setup and all options are in [ansible/README.md](../ansible/README.md).

The playbook checks that it has the right server and the approved models, prepares the server, uploads changed files, rebuilds images if needed, and verifies the result. It does not create, stop or change AWS resources.

## Update and redeploy

1. Change the code and run the tests.
2. Preview, from the repository root:

   ```powershell
   docker compose -f ansible/compose.yaml run --rm ansible ansible-playbook site.yml --check --diff
   ```

3. Deploy:

   ```powershell
   docker compose -f ansible/compose.yaml run --rm ansible ansible-playbook site.yml --diff
   ```

The playbook backs up the old application files on the server before changing them. If a build fails, the running application is left alone. Expect a short interruption when containers are replaced.

## Check health

From any computer:

```powershell
curl.exe -i http://54.160.28.153/research/health
```

A healthy server returns `200`, `"status":"ok"` and four models.

Full check with Ansible, which changes nothing:

```powershell
docker compose -f ansible/compose.yaml run --rm ansible ansible-playbook site.yml --tags verify
```

On the server:

```bash
cd ~/flight-delay
sudo docker compose ps
sudo docker compose logs --tail 50
```

## Cost

Estimated on 2026-12-21 for a server that runs all the time: **about $0.67 a day, or $20.40 a month**. This is an estimate, not a quote. Actual AWS charges vary with usage, data transfer, tax and price changes.

- The account is on the **paid plan**, and its Free Tier plan state showed **$0 in remaining credits**. Expect real charges.
- A $25 monthly budget sends email alerts at 80% and 100% of actual spending, and at 100% of forecasted spending. **It is a notification, not a spending cap.** Nothing stops automatically.

## Stopping and terminating

| | Stop | Terminate |
| --- | --- | --- |
| Can it be started again? | Yes | No, it is permanent |
| Server charge | Ends | Ends |
| Disk (EBS) charge | **Continues** | Ends; the root disk is deleted |
| Public IPv4 address | The current automatic address is released, so the URL changes on restart. An Elastic IP, which this server does not use, would still be charged | Released |

After a stop and start, update the address in `ansible/inventory/hosts.yml`, `ansible/inventory/known_hosts` and this documentation.

Before terminating, make sure that the project is safely stored elsewhere. To end all charges for this server, terminate it, then check the Billing page over the following days.

## Known limits

- One server, with no failover.
- No HTTPS, which needs a domain name.
- Ubuntu packages are not upgraded by the playbook.
- A full server reboot has not been tested. A Docker service restart has.
