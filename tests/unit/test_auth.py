"""Unit tests for the auth module."""

import os
import sys

# Set required secrets before importing auth module (which instantiates
# AuthManager at module load time).
os.environ.setdefault("YANTRAVE_JWT_SECRET", "test-jwt-secret-for-unit-tests-only")
os.environ.setdefault("YANTRAVE_ADMIN_PASSWORD", "test-admin-password-123")

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))

from backend.auth.manager import (
    AuthManager,
    ROLE_ADMIN,
    ROLE_OPERATOR,
    ROLE_VIEWER,
    validate_vm_name,
    validate_xml_config,
)


def test_authenticate_success():
    am = AuthManager()
    token = am.authenticate("admin", "test-admin-password-123")
    assert token is not None
    assert isinstance(token, str)
    payload = am.validate_token(token)
    assert payload is not None
    assert payload["sub"] == "admin"
    assert payload["role"] == ROLE_ADMIN


def test_authenticate_wrong_password():
    am = AuthManager()
    token = am.authenticate("admin", "wrongpassword")
    assert token is None


def test_authenticate_unknown_user():
    am = AuthManager()
    token = am.authenticate("nonexistent", "password")
    assert token is None


def test_register_user():
    am = AuthManager()
    assert am.register_user("alice", "password123", ROLE_VIEWER) is True
    assert am.register_user("alice", "password123", ROLE_VIEWER) is False  # duplicate


def test_role_permissions():
    am = AuthManager()
    # Admin has all permissions
    token = am.authenticate("admin", "test-admin-password-123")
    payload = am.validate_token(token)
    assert am.has_permission(payload, "vm:create") is True
    assert am.has_permission(payload, "vm:delete") is True
    assert am.has_permission(payload, "vm:stop") is True

    # Viewer has read-only
    am2 = AuthManager()
    am2.register_user("viewer", "password", ROLE_VIEWER)
    token2 = am2.authenticate("viewer", "password")
    payload2 = am2.validate_token(token2)
    assert am2.has_permission(payload2, "vm:read") is True
    assert am2.has_permission(payload2, "vm:create") is False
    assert am2.has_permission(payload2, "vm:delete") is False

    # Operator can start/shutdown/reboot but not create/delete
    am3 = AuthManager()
    am3.register_user("operator", "password", ROLE_OPERATOR)
    token3 = am3.authenticate("operator", "password")
    payload3 = am3.validate_token(token3)
    assert am3.has_permission(payload3, "vm:start") is True
    assert am3.has_permission(payload3, "vm:shutdown") is True
    assert am3.has_permission(payload3, "vm:create") is False
    assert am3.has_permission(payload3, "vm:delete") is False


def test_token_expiry():
    am = AuthManager()
    # Manually create an expired token
    import jwt
    import time
    token = jwt.encode(
        {"sub": "admin", "role": ROLE_ADMIN, "iat": 1, "exp": 1},
        am.__class__.__name__,  # wrong secret to also test invalid
        algorithm="HS256",
    )
    # Use correct secret but expired time
    token = jwt.encode(
        {"sub": "admin", "role": ROLE_ADMIN, "iat": 1, "exp": 1},
        os.environ["YANTRAVE_JWT_SECRET"],
        algorithm="HS256",
    )
    payload = am.validate_token(token)
    assert payload is None  # expired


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
