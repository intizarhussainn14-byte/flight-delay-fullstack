# Ansible control environment, so Windows needs only Docker Desktop.
FROM python:3.12-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends openssh-client rsync \
 && rm -rf /var/lib/apt/lists/*

# Hide a harmless warning from a library that Ansible uses.
ENV PYTHONWARNINGS="ignore:DSA is deprecated"

COPY requirements.txt requirements.yml /tmp/
RUN pip install --no-cache-dir -r /tmp/requirements.txt \
 && ansible-galaxy collection install -r /tmp/requirements.yml -p /usr/share/ansible/collections

# Windows mounts look writable by everyone, so SSH refuses to use the key directly.
# Copy it to memory (/root/.ssh is a tmpfs) with strict permissions; it goes away with the container.
ENTRYPOINT ["sh", "-c", "install -m 600 /run/secrets/ssh_key /root/.ssh/id_deploy && exec \"$@\"", "--"]
CMD ["ansible-playbook", "--version"]
