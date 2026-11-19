"""Integration tests for the Flask API using the test client.

These tests verify API endpoints against real libvirt data
using the existing debian-test VM (read-only) and a disposable VM
for destructive operations.
"""

import os
import sys

# Set required secrets before importing auth/app modules (which instantiate
# AuthManager at module load time).
os.environ.setdefault("YANTRAVE_JWT_SECRET", "test-jwt-secret-for-integration-tests-only")
os.environ.setdefault("YANTRAVE_ADMIN_PASSWORD", "test-admin-password-123")
# Use a temporary user database for integration tests to avoid polluting
# the production user database.
import tempfile
_user_db_fd, _user_db_path = tempfile.mkstemp(suffix=".db")
os.close(_user_db_fd)
os.unlink(_user_db_path)
os.environ["YANTRAVE_USER_DB_PATH"] = _user_db_path

import json

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))

import pytest

from backend.api.app import create_app
from backend.auth.manager import auth_manager


@pytest.fixture
def app():
    app = create_app()
    app.config["TESTING"] = True
    return app


@pytest.fixture
def client(app):
    return app.test_client()


@pytest.fixture
def admin_token():
    """Get an admin JWT token for authenticated requests."""
    token = auth_manager.authenticate("admin", "test-admin-password-123")
    assert token is not None
    return token


@pytest.fixture
def auth_headers(admin_token):
    return {"Authorization": f"Bearer {admin_token}", "Content-Type": "application/json"}


def test_health(client):
    """Health endpoint is unauthenticated and returns ok."""
    resp = client.get("/api/health")
    assert resp.status_code == 200
    data = resp.get_json()
    assert data["status"] == "ok"
    assert data["service"] == "yantrave-backend"


def test_login_success(client):
    """Login with correct credentials returns a token."""
    resp = client.post("/api/auth/login", json={
        "username": "admin",
        "password": "test-admin-password-123",
    })
    assert resp.status_code == 200
    data = resp.get_json()
    assert "token" in data
    assert data["expires_in"] == 3600


def test_login_wrong_password(client):
    """Login with wrong password returns 401."""
    resp = client.post("/api/auth/login", json={
        "username": "admin",
        "password": "wrong",
    })
    assert resp.status_code == 401


def test_login_missing_credentials(client):
    """Login with missing credentials returns 400."""
    resp = client.post("/api/auth/login", json={})
    assert resp.status_code == 400


def test_register_and_login(client):
    """Can register a new user and log in."""
    resp = client.post("/api/auth/register", json={
        "username": "testuser",
        "password": "testpass123",
        "role": "viewer",
    })
    assert resp.status_code == 201

    resp = client.post("/api/auth/login", json={
        "username": "testuser",
        "password": "testpass123",
    })
    assert resp.status_code == 200
    data = resp.get_json()
    assert "token" in data


def test_register_duplicate(client):
    """Registering an existing user returns 409."""
    resp = client.post("/api/auth/register", json={
        "username": "admin",
        "password": "password",
    })
    assert resp.status_code == 409


def test_auth_me(client, auth_headers):
    """Authenticated /api/auth/me returns user info."""
    resp = client.get("/api/auth/me", headers=auth_headers)
    assert resp.status_code == 200
    data = resp.get_json()
    assert data["username"] == "admin"
    assert data["role"] == "admin"


def test_list_vms(client, auth_headers):
    """List VMs returns actual libvirt domains."""
    resp = client.get("/api/vms", headers=auth_headers)
    assert resp.status_code == 200
    data = resp.get_json()
    assert "vms" in data
    names = [vm["name"] for vm in data["vms"]]
    assert "debian-test" in names


def test_get_vm_details(client, auth_headers):
    """Get VM details returns actual VM info."""
    resp = client.get("/api/vms/debian-test", headers=auth_headers)
    assert resp.status_code == 200
    data = resp.get_json()
    assert data["name"] == "debian-test"
    assert data["uuid"] == "a1b2c3d4-e5f6-7890-abcd-ef1234567890"


def test_get_vm_nonexistent(client, auth_headers):
    """Get nonexistent VM returns 404."""
    resp = client.get("/api/vms/nonexistent-vm-xyz", headers=auth_headers)
    assert resp.status_code == 404


def test_get_vm_state(client, auth_headers):
    """Get VM state returns actual state."""
    resp = client.get("/api/vms/debian-test/state", headers=auth_headers)
    assert resp.status_code == 200
    data = resp.get_json()
    assert data["name"] == "debian-test"
    assert "state" in data


def test_host_info(client, auth_headers):
    """Host info returns actual system data."""
    resp = client.get("/api/host", headers=auth_headers)
    assert resp.status_code == 200
    data = resp.get_json()
    assert "hostname" in data
    assert "os" in data
    assert data["os"]["distribution"] == "Debian"
    assert "cpu" in data
    assert "memory" in data
    assert "virtualization" in data


def test_list_storage_pools(client, auth_headers):
    """List storage pools returns actual pools."""
    resp = client.get("/api/storage/pools", headers=auth_headers)
    assert resp.status_code == 200
    data = resp.get_json()
    assert "pools" in data
    pool_names = [p["name"] for p in data["pools"]]
    assert "vms" in pool_names


def test_list_networks(client, auth_headers):
    """List networks returns actual networks."""
    resp = client.get("/api/networks", headers=auth_headers)
    assert resp.status_code == 200
    data = resp.get_json()
    assert "networks" in data


def test_list_interfaces(client, auth_headers):
    """List host interfaces returns actual interfaces."""
    resp = client.get("/api/network/interfaces", headers=auth_headers)
    assert resp.status_code == 200
    data = resp.get_json()
    assert "interfaces" in data


def test_list_bridges(client, auth_headers):
    """List bridges returns actual bridges."""
    resp = client.get("/api/network/bridges", headers=auth_headers)
    assert resp.status_code == 200
    data = resp.get_json()
    assert "bridges" in data


def test_guest_addresses(client, auth_headers):
    """Get guest network addresses."""
    resp = client.get("/api/network/guests", headers=auth_headers)
    assert resp.status_code == 200
    data = resp.get_json()
    assert "guests" in data


def test_monitoring_host(client, auth_headers):
    """Monitoring host summary returns metrics."""
    resp = client.get("/api/monitoring/host", headers=auth_headers)
    assert resp.status_code == 200
    data = resp.get_json()
    assert "hostname" in data
    assert "cpu_cores" in data
    assert "memory_usage_percent" in data


def test_monitoring_domains(client, auth_headers):
    """Monitoring domain metrics returns per-domain data."""
    resp = client.get("/api/monitoring/domains", headers=auth_headers)
    assert resp.status_code == 200
    data = resp.get_json()
    assert "domains" in data


def test_vm_disk_usage(client, auth_headers):
    """VM disk usage endpoint returns disk correlation data."""
    resp = client.get("/api/storage/vm-disk-usage", headers=auth_headers)
    assert resp.status_code == 200
    data = resp.get_json()
    assert "vms" in data


def test_audit_logs(client, auth_headers):
    """Audit logs endpoint returns entries."""
    resp = client.get("/api/audit", headers=auth_headers)
    assert resp.status_code == 200
    data = resp.get_json()
    assert "entries" in data


def test_unauthenticated_access_denied(client):
    """Endpoints require authentication."""
    resp = client.get("/api/vms")
    assert resp.status_code == 401


def test_viewer_cannot_create_vm(client):
    """Viewer role cannot create VMs (403)."""
    token = auth_manager.authenticate("admin", "test-admin-password-123")
    # Register a viewer
    auth_manager.register_user("viewer", "password", "viewer")
    viewer_token = auth_manager.authenticate("viewer", "password")
    headers = {"Authorization": f"Bearer {viewer_token}", "Content-Type": "application/json"}
    resp = client.post("/api/vms", json={"xml": "<domain></domain>"}, headers=headers)
    assert resp.status_code == 403


def test_create_vm_invalid_xml(client, auth_headers):
    """Create VM with invalid XML returns 400."""
    resp = client.post("/api/vms", json={"xml": ""}, headers=auth_headers)
    assert resp.status_code == 400


def test_delete_vm_requires_confirmation(client, auth_headers):
    """Delete VM without confirm returns 400."""
    resp = client.delete("/api/vms/debian-test/delete", headers=auth_headers)
    assert resp.status_code == 400


def test_start_stop_vm_lifecycle(client, auth_headers):
    """Start and stop the debian-test VM via API."""
    # debian-test is already running from D10; stop it first
    resp = client.post("/api/vms/debian-test/stop", headers=auth_headers)
    assert resp.status_code == 200
    data = resp.get_json()
    assert data["state"] == "shut off"

    # Start it
    resp = client.post("/api/vms/debian-test/start", headers=auth_headers)
    assert resp.status_code == 200
    data = resp.get_json()
    assert data["state"] == "running"

    # Stop (force)
    resp = client.post("/api/vms/debian-test/stop", headers=auth_headers)
    assert resp.status_code == 200
    data = resp.get_json()
    assert data["state"] == "shut off"
