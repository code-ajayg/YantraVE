"""Shared fixtures for integration tests."""

import sys
import os

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))

import libvirt
import pytest


TEST_VM_NAME = "yantrave-test-disposable"
TEST_DISK_PATH = "/tmp/kilo/yantrave-test-disposable.img"
TEST_DISK_SIZE_MB = 64


@pytest.fixture(scope="module")
def libvirt_conn():
    """Provide a libvirt connection for the test module."""
    conn = libvirt.open("qemu:///system")
    assert conn is not None, "Could not connect to libvirt qemu:///system"
    yield conn
    conn.close()


@pytest.fixture
def disposable_vm(libvirt_conn):
    """Create a disposable VM per test, yield it, then clean up.

    Function scope ensures test isolation - each test gets a fresh VM.
    """
    import subprocess

    # Create a raw disk image
    result = subprocess.run(
        ["qemu-img", "create", "-f", "raw", TEST_DISK_PATH, f"{TEST_DISK_SIZE_MB}M"],
        capture_output=True, text=True,
    )
    if result.returncode != 0:
        pytest.skip(f"qemu-img not available: {result.stderr}")

    # Define XML for the disposable VM
    xml = f"""<domain type='kvm'>
  <name>{TEST_VM_NAME}</name>
  <memory unit='MiB'>256</memory>
  <currentMemory unit='MiB'>256</currentMemory>
  <vcpu placement='static'>1</vcpu>
  <os>
    <type arch='x86_64' machine='pc-q35-noble'>hvm</type>
    <boot dev='hd'/>
  </os>
  <features><acpi/><apic/></features>
  <cpu mode='host-passthrough' check='none'/>
  <clock offset='utc'/>
  <on_poweroff>destroy</on_poweroff>
  <on_reboot>restart</on_reboot>
  <on_crash>destroy</on_crash>
  <devices>
    <emulator>/usr/bin/qemu-system-x86_64</emulator>
    <disk type='file' device='disk'>
      <driver name='qemu' type='raw' cache='none'/>
      <source file='{TEST_DISK_PATH}'/>
      <target dev='vda' bus='virtio'/>
    </disk>
    <interface type='network'>
      <source network='default'/>
      <model type='virtio'/>
    </interface>
    <serial type='pty'/>
    <console type='pty'/>
  </devices>
</domain>"""

    # Undefine if already exists (cleanup from previous run)
    try:
        existing = libvirt_conn.lookupByName(TEST_VM_NAME)
        try:
            existing.destroy()
        except libvirt.libvirtError:
            pass
        existing.undefine()
    except libvirt.libvirtError:
        pass

    # Define the VM
    dom = libvirt_conn.defineXML(xml)
    assert dom is not None
    assert dom.name() == TEST_VM_NAME

    yield dom

    # Cleanup: destroy if running, then undefine
    try:
        state, _ = dom.state()
        if state == libvirt.VIR_DOMAIN_RUNNING:
            dom.destroy()
    except libvirt.libvirtError:
        pass
    try:
        dom.undefine()
    except libvirt.libvirtError:
        pass

    # Remove the disk image
    try:
        os.remove(TEST_DISK_PATH)
    except OSError:
        pass
