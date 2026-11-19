"""Unit tests for the virtualization provider interface and libvirt provider (mocked)."""

import sys
import os

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))

import libvirt
from backend.virtualization.provider import VirtualizationProvider
from backend.virtualization.libvirt_provider import LibvirtProvider, STATE_MAP


def test_provider_is_abstract():
    """VirtualizationProvider cannot be instantiated directly."""
    try:
        VirtualizationProvider()
        assert False, "Should not be able to instantiate abstract class"
    except TypeError:
        pass


def test_provider_has_all_abstract_methods():
    """Provider defines all required abstract methods."""
    required = [
        "connect", "disconnect", "is_connected", "list_domains",
        "get_domain_details", "get_domain_state", "create_domain",
        "start_domain", "shutdown_domain", "stop_domain", "reboot_domain",
        "delete_domain", "get_console_info",
    ]
    for method in required:
        assert hasattr(VirtualizationProvider, method), f"Missing {method}"


def test_state_map_complete():
    """STATE_MAP covers all known libvirt domain states."""
    assert libvirt.VIR_DOMAIN_RUNNING in STATE_MAP
    assert STATE_MAP[1] == "running"
    assert STATE_MAP[5] == "shut off"
    assert STATE_MAP[6] == "crashed"


def test_libvirt_provider_init():
    p = LibvirtProvider(uri="qemu:///system")
    assert p.uri == "qemu:///system"
    assert p._conn is None
    assert p.is_connected() is False


def test_libvirt_provider_connect_failure(monkeypatch):
    """Connect returns False when libvirt.open raises."""

    def fake_open(uri):
        raise libvirt.libvirtError("connection failed")

    monkeypatch.setattr(libvirt, "open", fake_open)
    p = LibvirtProvider()
    assert p.connect() is False
    assert p.is_connected() is False


def test_delete_domain_requires_confirmation():
    """delete_domain with confirm=False returns not_deleted without raising."""
    p = LibvirtProvider()
    # Not connected, but confirm=False should short-circuit before connection check
    result = p.delete_domain("nonexistent", confirm=False)
    assert result["state"] == "not_deleted"
    assert "confirm" in result["message"]


def test_validate_vm_name_imported():
    from backend.auth.manager import validate_vm_name
    assert validate_vm_name("test-vm") == "test-vm"
