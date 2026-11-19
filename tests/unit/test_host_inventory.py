"""Unit tests for the host inventory module."""

import sys
import os

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))

from backend.host.inventory import (
    get_host_inventory,
    _parse_meminfo,
    _parse_cpuinfo,
    _parse_uptime,
    _check_virtualization,
)


def test_get_host_inventory_returns_dict():
    inv = get_host_inventory()
    assert isinstance(inv, dict)
    assert "hostname" in inv
    assert "os" in inv
    assert "kernel" in inv
    assert "cpu" in inv
    assert "memory" in inv
    assert "storage" in inv
    assert "network_interfaces" in inv
    assert "uptime" in inv
    assert "virtualization" in inv


def test_hostname_is_string():
    inv = get_host_inventory()
    assert isinstance(inv["hostname"], str)
    assert len(inv["hostname"]) > 0


def test_os_fields():
    inv = get_host_inventory()
    assert inv["os"]["distribution"] == "Debian"
    assert isinstance(inv["os"]["version"], str)
    assert len(inv["os"]["version"]) > 0


def test_kernel_is_string():
    inv = get_host_inventory()
    assert isinstance(inv["kernel"], str)
    assert len(inv["kernel"]) > 0


def test_cpu_fields():
    inv = get_host_inventory()
    cpu = inv["cpu"]
    assert "model" in cpu
    assert "cores" in cpu
    assert isinstance(cpu["cores"], int)
    assert cpu["cores"] > 0


def test_memory_fields():
    inv = get_host_inventory()
    mem = inv["memory"]
    assert "total_bytes" in mem
    assert "available_bytes" in mem
    assert isinstance(mem["total_bytes"], int)
    assert mem["total_bytes"] > 0
    assert isinstance(mem["available_bytes"], int)
    assert mem["available_bytes"] > 0


def test_parse_meminfo():
    mem = _parse_meminfo()
    assert "total_kb" in mem
    assert "available_kb" in mem
    assert mem["total_kb"] > 0


def test_parse_cpuinfo():
    cpu = _parse_cpuinfo()
    assert "model" in cpu
    assert "cores" in cpu
    assert cpu["cores"] > 0


def test_parse_uptime():
    up = _parse_uptime()
    assert "seconds" in up
    assert "formatted" in up
    assert up["seconds"] >= 0


def test_check_virtualization():
    virt = _check_virtualization()
    assert "kvm_available" in virt
    assert "kvm_device" in virt
    assert "vmx" in virt
    assert "svm" in virt
    assert isinstance(virt["kvm_device"], bool)
    assert isinstance(virt["vmx"], bool)


def test_storage_is_list():
    inv = get_host_inventory()
    assert isinstance(inv["storage"], list)


def test_network_interfaces_is_list():
    inv = get_host_inventory()
    assert isinstance(inv["network_interfaces"], list)
