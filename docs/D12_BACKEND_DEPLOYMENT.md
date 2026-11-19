# D12: Backend Deployment

**Project:** YantraVE  
**Company:** ITYantra  
**Document:** `docs/D12_BACKEND_DEPLOYMENT.md`  
**Milestone:** D12 — Security, Backend Deployment and Dashboard Restoration  
**Date:** 2026-11-19  
**Workspace:** `/opt/yantrave-debian/yantrave/`

---

## 1. Overview

D12.3 deploys the YantraVE Flask backend as a production service using gunicorn
(a production WSGI server) managed by systemd. The Flask development server is
not used. The API binds to localhost only and is not exposed publicly.

---

## 2. Service Architecture

| Component | Detail |
|-----------|--------|
| WSGI server | gunicorn 20.1.0 (`python3 -m gunicorn`) |
| Application | Flask 3.0.2 via `backend.wsgi:app` |
| Bind address | `127.0.0.1:8443` (localhost only) |
| Workers | 2 sync workers |
| Service account | `yantrave` (uid 995, gid 987) |
| Supplementary groups | `kvm`, `libvirt` |
| Systemd unit | `/etc/systemd/system/yantrave-backend.service` |
| Environment config | `/etc/yantrave/yantrave.env` |
| Log directory | `/var/log/yantrave/` |
| Runtime directory | `/run/yantrave/` |

---

## 3. Files

### 3.1 `backend/wsgi.py` (new)

WSGI entry point that imports `create_app()` from `backend.api.app` and exposes
the `app` object for gunicorn.

### 3.2 `/etc/yantrave/yantrave.env` (new)

Protected environment configuration (mode 0640, root:yantrave). Contains:
- API bind host/port (localhost:8443)
- TLS settings (disabled for local socket; production should use certs)
- Libvirt URI (`qemu:///system`)
- Audit log path (`/var/log/yantrave/audit.log`)
- CORS origins
- Rate limiting
- `YANTRAVE_JWT_SECRET` (set to the value from `/etc/yantrave/jwt_secret`)
- `YANTRAVE_ADMIN_PASSWORD` (fixed admin password for first run)

### 3.3 `/etc/systemd/system/yantrave-backend.service` (new)

systemd unit with:
- `User=yantrave`, `Group=yantrave`, `SupplementaryGroups=kvm libvirt`
- `EnvironmentFile=/etc/yantrave/yantrave.env`
- `ExecStart=/usr/bin/python3 -m gunicorn --bind 127.0.0.1:8443 ... backend.wsgi:app`
- `Restart=on-failure`, `RestartSec=5`
- `StandardOutput=append:/var/log/yantrave/stdout.log`
- `StandardError=append:/var/log/yantrave/stderr.log`
- Hardening: `NoNewPrivileges=true`, `PrivateTmp=true`, `ProtectSystem=full`, `SystemCallFilter=@system-service`, `RestrictAddressFamilies=AF_INET AF_UNIX`

### 3.4 `backend/api/config.py` (modified)

Configuration values read from environment variables with `YANTRAVE_*` prefix.
`validate_config()` returns errors; `create_app()` raises `RuntimeError` if
validation fails.

### 3.5 `backend/auth/manager.py` (modified)

JWT secret and admin password loaded from protected configuration at startup.
Fails fast if JWT secret is unavailable.

---

## 4. Service Management

```bash
# Start the service
sudo systemctl start yantrave-backend

# Stop the service
sudo systemctl stop yantrave-backend

# Restart the service
sudo systemctl restart yantrave-backend

# Check status
sudo systemctl status yantrave-backend

# View logs
sudo journalctl -u yantrave-backend
tail -f /var/log/yantrave/stdout.log
tail -f /var/log/yantrave/stderr.log
```

The service is enabled on boot (`WantedBy=multi-user.target`).

---

## 5. Security

- API binds to `127.0.0.1` only; not exposed on public interfaces
- Service runs as non-root `yantrave` user
- `yantrave` user is in `kvm` and `libvirt` groups for `/dev/kvm` and libvirt socket access
- No `sudo` or `root` required at runtime
- Environment file and JWT secret are mode 0640, root:yantrave
- `ProtectSystem=full` with `ReadWritePaths` limited to log, runtime, and workspace directories
- `NoNewPrivileges=true` prevents privilege escalation

---

## 6. Verification

The service was verified running:

```
$ curl http://127.0.0.1:8443/api/health
{"libvirt_connected":true,"service":"yantrave-backend","status":"ok"}
```

- libvirt connection: `qemu:///system` connected
- HTTP 200 on health endpoint
- Service active under systemd
- VM disk images preserved (`debian-test.img` unchanged)
