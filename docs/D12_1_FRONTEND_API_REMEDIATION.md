# D12.1: Frontend API Remediation

**Project:** YantraVE  
**Company:** ITYantra  
**Document:** `docs/D12_1_FRONTEND_API_REMEDIATION.md`  
**Milestone:** D12.1 — Critical Remediation  
**Date:** 2026-11-19  
**Workspace:** `/opt/yantrave-debian/yantrave/`

---

## 1. Problem

The D12 acceptance audit identified a critical blocker: browser-side API calls used a hardcoded
`http://127.0.0.1:8443/api` base URL. When the dashboard is accessed from a remote browser
via HTTPS, `127.0.0.1` resolves to the client's own machine, not the server. The API requests
would fail or be blocked by mixed-content policies.

## 2. Changes

### 2.1 `frontend/src/lib/api.ts` (line 6)

**Before:**
```typescript
const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "http://127.0.0.1:8443/api";
```

**After:**
```typescript
const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "/api";
```

The default fallback is now a same-origin relative path `/api`. When the dashboard is served
by nginx on the same origin (e.g., `https://<host>/`), API requests go to
`https://<host>/api/...`, which nginx reverse-proxies to `http://127.0.0.1:8443/api/...`.

### 2.2 `frontend/src/app/login/page.tsx` (line 38)

**Before:**
```typescript
const res = await fetch(`${api.backendAvailable() ? (process.env.NEXT_PUBLIC_API_BASE || "http://127.0.0.1:8443/api") : ""}/auth/login`, {
```

**After:**
```typescript
const res = await fetch(`${api.backendAvailable() ? (process.env.NEXT_PUBLIC_API_BASE || "/api") : ""}/auth/login`, {
```

### 2.3 `frontend/src/app/login/page.tsx` (line 139)

**Before:**
```html
API base: <code>http://127.0.0.1:8443/api</code>
```

**After:**
```html
API base: <code>/api</code>
```

### 2.4 `frontend/src/app/api/page.tsx` (line 19)

**Before:**
```typescript
const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE || "http://127.0.0.1:8080/api/v1";
```

**After:**
```typescript
const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE || "/api";
```

## 3. What Was NOT Changed

- Backend bind address remains `127.0.0.1:8443` (localhost only, not publicly exposed)
- Gunicorn WSGI entry point unchanged
- Dashboard design, branding, typography, colors, layout, and UX preserved
- No new dependencies introduced

## 4. Architectural Flow

```
Browser (remote) -> https://<host>/api/vms
                  |
                  | nginx same-origin reverse proxy
                  v
              http://127.0.0.1:8443/api/vms
                  |
                  v
             Gunicorn + Flask (localhost only)
```

## 5. Verification

- `curl -sk https://127.0.0.1/api/health` returns `{"status":"ok","libvirt_connected":true}`
- `curl -s http://127.0.0.1/` returns HTTP 301 redirect to `https://127.0.0.1/`
- Frontend production build (`npm run build`) completes successfully
- All 32 unit tests pass
- All 26 integration tests pass
