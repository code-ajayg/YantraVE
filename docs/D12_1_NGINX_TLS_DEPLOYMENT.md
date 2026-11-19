# D12.1: Nginx TLS Deployment

**Project:** YantraVE  
**Company:** ITYantra  
**Document:** `docs/D12_1_NGINX_TLS_DEPLOYMENT.md`  
**Milestone:** D12.1 — Critical Remediation  
**Date:** 2026-11-19  
**Workspace:** `/opt/yantrave-debian/yantrave/`

---

## 1. Overview

Nginx was installed and configured as an HTTPS reverse proxy for the YantraVE backend.
The desired production design is:

```
Browser -> HTTPS -> Nginx -> localhost:8443 -> Flask/Gunicorn
```

Gunicorn remains bound to `127.0.0.1:8443` only (localhost-only, not publicly exposed).

## 2. Installation

- Package: `nginx` 1.24.0 (Ubuntu 24.04 apt repository)
- Service: `nginx` (systemd, enabled on boot)
- Config file: `/etc/nginx/sites-available/yantrave`
- Symlink: `/etc/nginx/sites-enabled/yantrave` -> `../sites-available/yantrave`
- Default site disabled: `/etc/nginx/sites-enabled/default` removed

## 3. TLS Certificate (LAB-ONLY)

A self-signed TLS certificate was generated for lab testing:

| File | Owner | Mode | Purpose |
|------|-------|------|---------|
| `/etc/yantrave/tls/server.crt` | root:root | 0644 | Lab TLS certificate |
| `/etc/yantrave/tls/server.key` | root:ownhv | 0600 | Lab TLS private key |

**WARNING:** This is a lab-only self-signed certificate. Browsers will show a certificate
warning. For production, replace with a CA-signed certificate and update
`ssl_certificate` / `ssl_certificate_key` in the nginx config.

Certificate subject: `/CN=yantrave.local/O=ITYantra/C=US`  
Validity: 365 days

## 4. Nginx Configuration

### 4.1 HTTP to HTTPS redirect (port 80)

All HTTP requests are redirected to HTTPS with a 301 permanent redirect.

### 4.2 HTTPS server (port 443)

- TLS protocols: TLSv1.2, TLSv1.3
- TLS ciphers: `HIGH:!aNULL:!MD5`
- Security headers:
  - `X-Frame-Options: DENY`
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: same-origin`
  - `Strict-Transport-Security: max-age=31536000; includeSubDomains`

### 4.3 Static file serving

The Next.js static export (`/opt/yantrave-debian/yantrave/frontend/out/`) is served at
the root location `/`. Fallback to `/index.html` for client-side routing.

### 4.4 Same-origin /api reverse proxy

All requests to `/api/` are proxied to `http://127.0.0.1:8443` with forwarding headers:

| Header | Value |
|--------|-------|
| Host | `$host` |
| X-Real-IP | `$remote_addr` |
| X-Forwarded-For | `$proxy_add_x_forwarded_for` |
| X-Forwarded-Proto | `$scheme` |
| X-Forwarded-Port | `$server_port` |
| Connection | `upgrade` |
| Upgrade | `$http_upgrade` |

Proxy settings:
- `proxy_cache off`
- `proxy_buffering off`
- `proxy_connect_timeout 10s`
- `proxy_send_timeout 30s`
- `proxy_read_timeout 30s`
- `client_max_body_size 16M`

WebSocket upgrade handling is included via the `Connection` and `Upgrade` headers.

## 5. Verification

| Test | Result |
|------|--------|
| `nginx -t` | PASS — configuration valid |
| HTTP port 80 listening | PASS |
| HTTPS port 443 listening | PASS |
| HTTP -> HTTPS redirect (301) | PASS |
| `https://127.0.0.1/` dashboard (HTTP 200) | PASS |
| `https://127.0.0.1/api/health` via nginx | PASS — `{"status":"ok","libvirt_connected":true}` |
| Gunicorn remains on 127.0.0.1:8443 only | PASS |
| Nginx worker processes | PASS — running as www-data |

## 6. Production Notes

- Replace the lab self-signed certificate with a CA-signed certificate
- Update `server_name _` to the actual hostname
- Consider enabling HTTP/2 (`listen 443 ssl http2;`)
- Add rate limiting at the nginx level if needed
- Configure log rotation for nginx access/error logs
