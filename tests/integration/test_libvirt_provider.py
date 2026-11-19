"""Integration tests for the libvirt provider against a real hypervisor.

These tests use a disposable VM and perform actual libvirt lifecycle operations.
No mocked data is used for VM creation/deletion verification.
"""

import sys
import os

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))

import libvirt
import pytest

from backend.virtualization.libvirt_provider import LibvirtProvider


@pytest.fixture
def provider():
    p = LibvirtProvider(uri="qemu:///system")
    assert p.connect() is True
    yield p
    p.disconnect()


def test_connect_disconnect(provider):
    """Connect and disconnect work."""
    assert provider.is_connected() is True
    assert provider.disconnect() is True
    assert provider.is_connected() is False
    assert provider.connect() is True
    assert provider.is_connected() is True


def test_list_domains(provider):
    """List domains returns actual libvirt domains."""
    domains = provider.list_domains()
    assert isinstance(domains, list)
    # At least the debian-test VM should exist (from D10)
    names = [d["name"] for d in domains]
    assert "debian-test" in names, f"debian-test not found in domains: {names}"


def test_get_domain_details(provider):
    """Get domain details returns actual VM info."""
    details = provider.get_domain_details("debian-test")
    assert details is not None
    assert details["name"] == "debian-test"
    assert details["uuid"] == "a1b2c3d4-e5f6-7890-abcd-ef1234567890"
    assert "state" in details
    assert "vcpus" in details
    assert "memory" in details


def test_get_domain_details_nonexistent(provider):
    """Get domain details returns None for nonexistent VM."""
    result = provider.get_domain_details("nonexistent-vm-xyz")
    assert result is None


def test_get_domain_state(provider):
    """Get domain state returns actual state."""
    state = provider.get_domain_state("debian-test")
    assert state is not None
    assert state["name"] == "debian-test"
    assert "state" in state
    assert "state_code" in state


def test_get_console_info(provider):
    """Get console info returns console devices."""
    console = provider.get_console_info("debian-test")
    assert console is not None
    assert console["name"] == "debian-test"
    assert "consoles" in console


def test_disposable_vm_lifecycle(provider, disposable_vm):
    """Full lifecycle: define -> list -> details -> state -> start -> stop -> delete."""
    name = "yantrave-test-disposable"

    # VM is already defined by fixture, verify it appears in list
    domains = provider.list_domains()
    names = [d["name"] for d in domains]
    assert name in names, f"{name} not found in domains: {names}"

    # Get details
    details = provider.get_domain_details(name)
    assert details is not None
    assert details["name"] == name
    assert details["state"] == "shut off"

    # Get state
    state = provider.get_domain_state(name)
    assert state is not None
    assert state["state"] == "shut off"

    # Start the VM
    result = provider.start_domain(name)
    assert result["name"] == name
    assert result["state"] == "running"

    # Verify it's running
    state = provider.get_domain_state(name)
    assert state["state"] == "running"

    # Stop (force destroy) the VM
    result = provider.stop_domain(name)
    assert result["name"] == name
    assert result["state"] == "shut off"

    # Verify it's shut off
    state = provider.get_domain_state(name)
    assert state["state"] == "shut off"

    # Start again
    result = provider.start_domain(name)
    assert result["state"] == "running"

    # Shutdown gracefully
    result = provider.shutdown_domain(name)
    assert result["name"] == name
    assert "shutting down" in result["state"]

    # Wait briefly for shutdown
    import time
    time.sleep(2)

    # Delete requires confirmation - test without confirmation first
    result = provider.delete_domain(name, confirm=False)
    assert result["state"] == "not_deleted"

    # Delete with confirmation
    result = provider.delete_domain(name, confirm=True)
    assert result["state"] == "deleted"

    # Verify it's gone from list
    domains = provider.list_domains()
    names = [d["name"] for d in domains]
    assert name not in names, f"{name} still present after deletion: {names}"


def test_delete_domain_without_confirmation_fails(provider, disposable_vm):
    """delete_domain without confirm=true should not delete."""
    name = "yantrave-test-disposable"
    result = provider.delete_domain(name, confirm=False)
    assert result["state"] == "not_deleted"
    # VM should still exist
    details = provider.get_domain_details(name)
    assert details is not None


def test_console_info_structure(provider, disposable_vm):
    """Console info includes type and target port."""
    console = provider.get_console_info("yantrave-test-disposable")
    assert console is not None
    assert len(console["consoles"]) > 0
    for c in console["consoles"]:
        assert "type" in c
        assert "target_port" in c
