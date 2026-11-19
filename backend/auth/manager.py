"""Authentication and authorization module.

Provides JWT-based authentication, role-based access control (RBAC),
and input validation. User accounts are stored in a persistent SQLite
database (`backend/auth/user_db.py`) so credentials survive service
restarts and host reboots.

Security:
- JWT signing secret is loaded from protected configuration (environment
  variable or protected file); never hardcoded.
- Startup fails if required secrets are missing.
- Default administrator password is not hardcoded; first-run
  initialization reads from YANTRAVE_ADMIN_PASSWORD or generates a
  one-time secret written to stderr only.
- Passwords are hashed with bcrypt.
- Token expiry and signature verification are enforced.
- Privileged operations require authorization.
- Public registration never creates an administrator.
- Audit logging does not expose secrets.
"""

import bcrypt
import jwt
import logging
import os
import secrets
import sys
import time
from pathlib import Path
from typing import Any, Dict, Optional, Set
from functools import wraps

from .user_db import UserDatabase

logger = logging.getLogger(__name__)

# JWT configuration (algorithm and expiry are constants; secret is loaded at runtime)
JWT_ALGORITHM = "HS256"
JWT_EXPIRY_SECONDS = 3600

# Protected secret file (mode 0600, readable only by the service account)
JWT_SECRET_FILE = "/etc/yantrave/jwt_secret"

# Roles
ROLE_ADMIN = "admin"
ROLE_OPERATOR = "operator"
ROLE_VIEWER = "viewer"

# Least-privileged role for public registration
REGISTRATION_DEFAULT_ROLE = ROLE_VIEWER

# Role hierarchy: which roles can perform which actions
ROLE_PERMISSIONS: Dict[str, Set[str]] = {
    ROLE_VIEWER: {
        "vm:read",
        "host:read",
        "storage:read",
        "network:read",
        "monitoring:read",
        "audit:read",
    },
    ROLE_OPERATOR: {
        "vm:read",
        "vm:start",
        "vm:shutdown",
        "vm:reboot",
        "host:read",
        "storage:read",
        "network:read",
        "monitoring:read",
        "audit:read",
    },
    ROLE_ADMIN: {
        "vm:read",
        "vm:start",
        "vm:shutdown",
        "vm:stop",        # force stop
        "vm:create",
        "vm:delete",
        "vm:reboot",
        "host:read",
        "storage:read",
        "storage:write",
        "network:read",
        "monitoring:read",
        "audit:read",
        "audit:write",
    },
}

# Permissions that constitute privileged operations
PRIVILEGED_PERMISSIONS: Set[str] = {"vm:create", "vm:stop", "vm:delete"}


class AuthError(Exception):
    """Raised when authentication or authorization fails."""
    pass


def _load_jwt_secret() -> str:
    """Load the JWT signing secret from protected configuration.

    Precedence:
      1. YANTRAVE_JWT_SECRET environment variable
      2. Protected file /etc/yantrave/jwt_secret (mode 0600)
      3. First-run: generate a secure random secret and persist it to the
         protected file, then warn that production should set it explicitly.

    Raises RuntimeError if no secret can be obtained.
    """
    # 1. Environment variable (highest precedence)
    env_secret = os.environ.get("YANTRAVE_JWT_SECRET")
    if env_secret:
        return env_secret

    # 2. Protected secret file
    secret_path = Path(JWT_SECRET_FILE)
    if secret_path.exists():
        try:
            return secret_path.read_text(encoding="utf-8").strip()
        except OSError as exc:
            logger.error("Failed to read JWT secret file %s: %s", secret_path, exc)

    # 3. First-run: generate and persist a secure random secret
    try:
        secret_path.parent.mkdir(parents=True, exist_ok=True)
        generated = secrets.token_urlsafe(32)
        secret_path.write_text(generated, encoding="utf-8")
        secret_path.chmod(0o600)
        logger.warning(
            "YANTRAVE_JWT_SECRET not configured; generated first-run signing "
            "secret at %s. Set YANTRAVE_JWT_SECRET for production.",
            secret_path,
        )
        return generated
    except OSError as exc:
        logger.error("Failed to persist JWT secret to %s: %s", secret_path, exc)

    raise RuntimeError(
        "YANTRAVE_JWT_SECRET is not configured and no protected secret file "
        f"exists at {JWT_SECRET_FILE}. Set YANTRAVE_JWT_SECRET in the "
        "environment or ensure {JWT_SECRET_FILE} is writable for "
        "first-run initialization."
    )


def _load_admin_password() -> Optional[str]:
    """Load the initial administrator password from the environment.

    Returns the value of YANTRAVE_ADMIN_PASSWORD, or None if not configured.
    Never returns a hardcoded password.
    """
    return os.environ.get("YANTRAVE_ADMIN_PASSWORD")


class AuthManager:
    """Manages user authentication, JWT tokens, and RBAC with persistent storage."""

    def __init__(self, auto_seed_admin: bool = True, db_path: Optional[str] = None):
        # Load signing secret at construction; fails fast if unavailable.
        self._jwt_secret: str = _load_jwt_secret()

        # Resolve the user database path: parameter > env var > default.
        if db_path is None:
            db_path = os.environ.get("YANTRAVE_USER_DB_PATH", None)

        # Persistent user database (survives restarts and reboots)
        self._db = UserDatabase(db_path=db_path)

        # Seed the default administrator only when no administrator exists.
        if auto_seed_admin:
            self._seed_default_user()

    def _seed_default_user(self):
        """Seed the default admin user only when no administrator exists.

        The admin password is read from YANTRAVE_ADMIN_PASSWORD. If not
        configured, a secure random password is generated once and written
        to stderr (never to any log file). The password is NOT regenerated
        on subsequent restarts because the user already persists in the DB.
        """
        if self._db.admin_exists():
            logger.info("Administrator already exists; skipping default user seed")
            return

        admin_password = _load_admin_password()
        generated = False
        if not admin_password:
            admin_password = secrets.token_urlsafe(24)
            generated = True
            # One-time secret displayed on stderr only, never logged.
            print(
                "YANTRAVE_ADMIN_PASSWORD not set. One-time admin password: "
                f"{admin_password}",
                file=sys.stderr,
            )
            logger.warning(
                "Admin password generated on first run. Set "
                "YANTRAVE_ADMIN_PASSWORD for production."
            )

        pw_hash = bcrypt.hashpw(admin_password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
        user_id = self._db.create_user("admin", pw_hash, ROLE_ADMIN, enabled=True)
        if user_id is None:
            logger.warning("Failed to seed default admin user: username may already exist")
        else:
            logger.info("Seeded default admin user (first-run initialization)")

    def register_user(
        self, username: str, password: str, role: str = REGISTRATION_DEFAULT_ROLE
    ) -> bool:
        """Register a new user. Returns False if user already exists.

        Public registration is restricted to the least-privileged role
        (viewer by default). The caller must explicitly request admin or
        operator roles through an authenticated admin path; this method
        never escalates privileges based on request parameters.
        """
        if self._db.user_exists(username):
            return False
        if role not in ROLE_PERMISSIONS:
            raise ValueError(f"Invalid role: {role}")

        # Public registration is never allowed to create administrators.
        # Force the registration default role regardless of caller input.
        effective_role = REGISTRATION_DEFAULT_ROLE

        pw_hash = bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
        user_id = self._db.create_user(username, pw_hash, effective_role, enabled=True)
        if user_id is None:
            return False
        logger.info("Registered user: %s (role=%s)", username, effective_role)
        return True

    def authenticate(self, username: str, password: str) -> Optional[str]:
        """Authenticate a user and return a JWT token on success."""
        user = self._db.get_user(username)
        if user is None:
            logger.warning("Authentication failed: unknown user %s", username)
            return None
        if not user["enabled"]:
            logger.warning("Authentication failed: disabled user %s", username)
            return None
        if not bcrypt.checkpw(password.encode("utf-8"), user["password_hash"].encode("utf-8")):
            logger.warning("Authentication failed: wrong password for user %s", username)
            return None
        token = jwt.encode(
            {
                "sub": username,
                "role": user["role"],
                "iat": int(time.time()),
                "exp": int(time.time()) + JWT_EXPIRY_SECONDS,
            },
            self._jwt_secret,
            algorithm=JWT_ALGORITHM,
        )
        logger.info("User authenticated: %s", username)
        return token

    def validate_token(self, token: Optional[str]) -> Optional[Dict[str, Any]]:
        """Validate a JWT token and return the payload, or None if invalid."""
        if not token:
            return None
        try:
            # Strip "Bearer " prefix if present
            if token.startswith("Bearer "):
                token = token[7:]
            payload = jwt.decode(token, self._jwt_secret, algorithms=[JWT_ALGORITHM])
            return payload
        except jwt.ExpiredSignatureError:
            logger.warning("Token expired")
            return None
        except jwt.InvalidTokenError as exc:
            logger.warning("Invalid token: %s", exc)
            return None

    def get_user_role(self, payload: Optional[Dict[str, Any]]) -> Optional[str]:
        """Extract the user role from a validated token payload."""
        if payload is None:
            return None
        return payload.get("role")

    def has_permission(self, payload: Optional[Dict[str, Any]], permission: str) -> bool:
        """Check if the user in the token payload has the given permission."""
        if payload is None:
            return False
        role = payload.get("role")
        if role is None:
            return False
        return permission in ROLE_PERMISSIONS.get(role, set())

    def is_privileged_permission(self, permission: str) -> bool:
        """Return True if the permission is classified as privileged."""
        return permission in PRIVILEGED_PERMISSIONS

    def require_permission(self, permission: str):
        """Decorator factory: require a permission to access a route."""
        def decorator(f):
            @wraps(f)
            def wrapper(*args, **kwargs):
                from flask import request, jsonify, g
                auth_header = request.headers.get("Authorization", "")
                payload = self.validate_token(auth_header)
                if payload is None:
                    return jsonify({"error": "Authentication required"}), 401
                if not self.has_permission(payload, permission):
                    return jsonify({"error": "Insufficient permissions"}), 403
                g.current_user = payload.get("sub")
                g.current_role = payload.get("role")
                return f(*args, **kwargs)
            return wrapper
        return decorator

    def require_auth(self, f):
        """Decorator: require valid authentication (any role)."""
        @wraps(f)
        def wrapper(*args, **kwargs):
            from flask import request, jsonify, g
            auth_header = request.headers.get("Authorization", "")
            payload = self.validate_token(auth_header)
            if payload is None:
                return jsonify({"error": "Authentication required"}), 401
            g.current_user = payload.get("sub")
            g.current_role = payload.get("role")
            return f(*args, **kwargs)
        return wrapper


# Global auth manager instance
auth_manager = AuthManager()


def validate_vm_name(name: Any) -> str:
    """Validate and sanitize a VM name. Raises ValueError if invalid."""
    if not isinstance(name, str) or not name.strip():
        raise ValueError("VM name is required and must be a non-empty string")
    name = name.strip()
    if len(name) > 64:
        raise ValueError("VM name must be at most 64 characters")
    # Allow alphanumeric, dash, underscore only
    if not all(c.isalnum() or c in ("-", "_") for c in name):
        raise ValueError("VM name may only contain alphanumeric characters, dashes, and underscores")
    return name


def validate_xml_config(xml_config: Any) -> str:
    """Validate libvirt XML config. Raises ValueError if invalid."""
    if not isinstance(xml_config, str) or not xml_config.strip():
        raise ValueError("XML configuration is required and must be a non-empty string")
    return xml_config.strip()
