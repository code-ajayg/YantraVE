"""Unit tests for the auth module with persistent SQLite user database."""

import os
import sys
import tempfile

# Set required secrets before importing auth module (which instantiates
# AuthManager at module load time).
os.environ.setdefault("YANTRAVE_JWT_SECRET", "test-jwt-secret-for-unit-tests-only")
os.environ.setdefault("YANTRAVE_ADMIN_PASSWORD", "test-admin-password-123")
# Use a temporary user database for tests to avoid accessing the production DB.
import tempfile
_auth_db_fd, _auth_db_path = tempfile.mkstemp(suffix=".db")
os.close(_auth_db_fd)
os.unlink(_auth_db_path)
os.environ["YANTRAVE_USER_DB_PATH"] = _auth_db_path

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))

from backend.auth.manager import (
    AuthManager,
    ROLE_ADMIN,
    ROLE_OPERATOR,
    ROLE_VIEWER,
    validate_vm_name,
    validate_xml_config,
)


def _make_auth_manager():
    """Create an AuthManager with a temporary SQLite database for test isolation."""
    fd, db_path = tempfile.mkstemp(suffix=".db")
    os.close(fd)
    os.unlink(db_path)  # let UserDatabase create it fresh
    return AuthManager(db_path=db_path)


def test_authenticate_success():
    am = _make_auth_manager()
    token = am.authenticate("admin", "test-admin-password-123")
    assert token is not None
    assert isinstance(token, str)
    payload = am.validate_token(token)
    assert payload is not None
    assert payload["sub"] == "admin"
    assert payload["role"] == ROLE_ADMIN


def test_authenticate_wrong_password():
    am = _make_auth_manager()
    token = am.authenticate("admin", "wrongpassword")
    assert token is None


def test_authenticate_unknown_user():
    am = _make_auth_manager()
    token = am.authenticate("nonexistent", "password")
    assert token is None


def test_authenticate_disabled_user():
    am = _make_auth_manager()
    am.register_user("bob", "password123", ROLE_VIEWER)
    am._db.set_enabled("bob", False)
    token = am.authenticate("bob", "password123")
    assert token is None


def test_register_user():
    am = _make_auth_manager()
    assert am.register_user("alice", "password123", ROLE_VIEWER) is True
    assert am.register_user("alice", "password123", ROLE_VIEWER) is False  # duplicate


def test_register_user_cannot_create_admin():
    """Public registration must never create an administrator."""
    am = _make_auth_manager()
    # Even if caller requests admin role, registration forces viewer.
    assert am.register_user("mallory", "password123", ROLE_ADMIN) is True
    user = am._db.get_user("mallory")
    assert user is not None
    assert user["role"] == ROLE_VIEWER, f"Expected viewer, got {user['role']}"


def test_role_permissions():
    am = _make_auth_manager()
    # Admin has all permissions
    token = am.authenticate("admin", "test-admin-password-123")
    payload = am.validate_token(token)
    assert am.has_permission(payload, "vm:create") is True
    assert am.has_permission(payload, "vm:delete") is True
    assert am.has_permission(payload, "vm:stop") is True

    # Public registration always assigns viewer (least privilege)
    am2 = _make_auth_manager()
    am2.register_user("viewer", "password", ROLE_ADMIN)  # role ignored by registration
    user = am2._db.get_user("viewer")
    assert user["role"] == ROLE_VIEWER  # registration cannot escalate
    token2 = am2.authenticate("viewer", "password")
    payload2 = am2.validate_token(token2)
    assert am2.has_permission(payload2, "vm:read") is True
    assert am2.has_permission(payload2, "vm:create") is False
    assert am2.has_permission(payload2, "vm:delete") is False

    # Operator permissions: create directly in DB (admin path, not public registration)
    am3 = _make_auth_manager()
    import bcrypt
    pw_hash = bcrypt.hashpw(b"password", bcrypt.gensalt()).decode("utf-8")
    am3._db.create_user("operator", pw_hash, ROLE_OPERATOR, enabled=True)
    token3 = am3.authenticate("operator", "password")
    payload3 = am3.validate_token(token3)
    assert am3.has_permission(payload3, "vm:start") is True
    assert am3.has_permission(payload3, "vm:shutdown") is True
    assert am3.has_permission(payload3, "vm:create") is False
    assert am3.has_permission(payload3, "vm:delete") is False


def test_token_expiry():
    am = _make_auth_manager()
    import jwt
    import time
    # Use correct secret but expired time
    token = jwt.encode(
        {"sub": "admin", "role": ROLE_ADMIN, "iat": 1, "exp": 1},
        os.environ["YANTRAVE_JWT_SECRET"],
        algorithm="HS256",
    )
    payload = am.validate_token(token)
    assert payload is None  # expired


def test_invalid_token():
    am = _make_auth_manager()
    import jwt
    token = jwt.encode(
        {"sub": "admin", "role": ROLE_ADMIN, "iat": 1, "exp": 9999999999},
        "wrong-secret",
        algorithm="HS256",
    )
    payload = am.validate_token(token)
    assert payload is None  # invalid signature


def test_persistence_across_instances():
    """Users created in one AuthManager instance are visible in another
    using the same database path (simulating service restart)."""
    fd, db_path = tempfile.mkstemp(suffix=".db")
    os.close(fd)
    os.unlink(db_path)

    am1 = AuthManager(db_path=db_path)
    assert am1.register_user("persist", "password123", ROLE_VIEWER) is True

    am2 = AuthManager(db_path=db_path)
    token = am2.authenticate("persist", "password123")
    assert token is not None
    payload = am2.validate_token(token)
    assert payload["role"] == ROLE_VIEWER

    os.unlink(db_path)


def test_admin_not_regenerated_on_restart():
    """The admin password is not regenerated when the service restarts
    (admin already exists in the DB)."""
    fd, db_path = tempfile.mkstemp(suffix=".db")
    os.close(fd)
    os.unlink(db_path)

    # First instance: seeds admin with env password
    os.environ["YANTRAVE_ADMIN_PASSWORD"] = "stable-admin-pass"
    am1 = AuthManager(db_path=db_path)
    token1 = am1.authenticate("admin", "stable-admin-pass")
    assert token1 is not None

    # Second instance: should NOT regenerate; admin already exists
    am2 = AuthManager(db_path=db_path)
    token2 = am2.authenticate("admin", "stable-admin-pass")
    assert token2 is not None

    os.unlink(db_path)
    del os.environ["YANTRAVE_ADMIN_PASSWORD"]


def test_validate_vm_name():
    assert validate_vm_name("test-vm") == "test-vm"
    assert validate_vm_name("  spaced  ") == "spaced"
    assert validate_vm_name("vm_123") == "vm_123"
    try:
        validate_vm_name("")
        assert False, "Should have raised ValueError"
    except ValueError:
        pass
    try:
        validate_vm_name("bad name!")
        assert False, "Should have raised ValueError"
    except ValueError:
        pass
    try:
        validate_vm_name("x" * 65)
        assert False, "Should have raised ValueError"
    except ValueError:
        pass


def test_validate_xml_config():
    assert validate_xml_config("<domain></domain>") == "<domain></domain>"
    try:
        validate_xml_config("")
        assert False, "Should have raised ValueError"
    except ValueError:
        pass
    try:
        validate_xml_config(None)
        assert False, "Should have raised ValueError"
    except ValueError:
        pass
