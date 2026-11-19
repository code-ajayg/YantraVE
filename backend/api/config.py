"""YantraVE D12 Backend API configuration.

All values may be overridden via environment variables (YANTRAVE_* prefix).
Required secrets are validated at import time; the application fails to
start if they are missing.
"""

import os
from typing import List

# Service account configuration
SERVICE_USER = "yantrave"
SERVICE_GROUP = "yantrave"

# API configuration
HOST = os.environ.get("YANTRAVE_API_HOST", "0.0.0.0")
PORT = int(os.environ.get("YANTRAVE_API_PORT", "8443"))
DEBUG = os.environ.get("YANTRAVE_API_DEBUG", "false").lower() == "true"

# TLS configuration
USE_TLS = os.environ.get("YANTRAVE_USE_TLS", "true").lower() == "true"
SSL_CERT_FILE = os.environ.get("YANTRAVE_SSL_CERT_FILE", "")
SSL_KEY_FILE = os.environ.get("YANTRAVE_SSL_KEY_FILE", "")
# Flask SSL context:
#   - "adhoc" when TLS is enabled but no cert/key files are provided (dev only)
#   - (cert_file, key_file) tuple when both are provided (production)
#   - None when TLS is disabled
if USE_TLS and SSL_CERT_FILE and SSL_KEY_FILE:
    SSL_CONTEXT = (SSL_CERT_FILE, SSL_KEY_FILE)
elif USE_TLS:
    SSL_CONTEXT = "adhoc"
else:
    SSL_CONTEXT = None

# Libvirt connection URI
LIBVIRT_URI = os.environ.get("YANTRAVE_LIBVIRT_URI", "qemu:///system")

# Audit log path (writable by service account)
_WORKSPACE_ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
AUDIT_LOG_PATH = os.environ.get(
    "YANTRAVE_AUDIT_LOG_PATH",
    os.path.join(_WORKSPACE_ROOT, "logs", "audit.log"),
)

# Persistent user database path
USER_DB_PATH = os.environ.get("YANTRAVE_USER_DB_PATH", "/var/lib/yantrave/users.db")

# CORS origins (dashboard origin)
_CORS_ORIGINS_ENV = os.environ.get("YANTRAVE_CORS_ORIGINS", "")
CORS_ORIGINS: List[str] = (
    [o.strip() for o in _CORS_ORIGINS_ENV.split(",") if o.strip()]
    if _CORS_ORIGINS_ENV
    else ["https://localhost:8443", "http://localhost:8443"]
)

# Rate limiting (simple, per-IP)
RATE_LIMIT_REQUESTS = int(os.environ.get("YANTRAVE_RATE_LIMIT_REQUESTS", "100"))
RATE_LIMIT_WINDOW = int(os.environ.get("YANTRAVE_RATE_LIMIT_WINDOW", "60"))

# JWT secret is loaded by auth.manager._load_jwt_secret() from
# YANTRAVE_JWT_SECRET or /etc/yantrave/jwt_secret.


def validate_config():
    """Validate configuration at startup.

    Returns a list of error strings. The application should refuse to
    start if this list is non-empty.
    """
    errors: List[str] = []
    if not SERVICE_USER:
        errors.append("SERVICE_USER is required")
    if PORT < 1024 and os.geteuid() != 0:
        errors.append(
            f"Port {PORT} requires root privileges; use a port >= 1024 "
            "or run as root"
        )
    if USE_TLS and not SSL_CONTEXT and not SSL_CERT_FILE:
        errors.append(
            "TLS is enabled but no SSL certificate/key files are configured. "
            "Set YANTRAVE_SSL_CERT_FILE and YANTRAVE_SSL_KEY_FILE, or use "
            "adhoc TLS only for development."
        )
    if DEBUG:
        errors.append("DEBUG mode is enabled; disable for production")
    return errors
