"""Host inventory module.

Exposes actual host information: hostname, OS, kernel, CPU, memory,
storage, network interfaces, uptime, and virtualization status.
Reads from system files only; no shell command execution.
"""

import os
import logging
from typing import Dict, Any, List

logger = logging.getLogger(__name__)


def _read_file(path: str) -> str:
    """Read a text file, returning empty string on failure."""
    try:
        with open(path, "r") as f:
            return f.read().strip()
    except (OSError, IOError):
        return ""


def _parse_meminfo() -> Dict[str, int]:
    """Parse /proc/meminfo for total and available memory (KiB)."""
    meminfo = _read_file("/proc/meminfo")
    total = 0
    available = 0
    for line in meminfo.splitlines():
        if line.startswith("MemTotal:"):
            parts = line.split()
            if len(parts) >= 2:
                total = int(parts[1])
        elif line.startswith("MemAvailable:"):
            parts = line.split()
            if len(parts) >= 2:
                available = int(parts[1])
    return {"total_kb": total, "available_kb": available}


def _parse_cpuinfo() -> Dict[str, Any]:
    """Parse /proc/cpuinfo for model and core count."""
    cpuinfo = _read_file("/proc/cpuinfo")
    model = ""
    cores = 0
    siblings = set()
    for line in cpuinfo.splitlines():
        if line.startswith("model name"):
            parts = line.split(":", 1)
            if len(parts) == 2:
                model = parts[1].strip()
        elif line.startswith("cpu cores"):
            parts = line.split(":", 1)
            if len(parts) == 2:
                cores = int(parts[1].strip())
        elif line.startswith("siblings"):
            parts = line.split(":", 1)
            if len(parts) == 2:
                cores = max(cores, int(parts[1].strip()))
        elif line.startswith("processor"):
            parts = line.split(":", 1)
            if len(parts) == 2:
                siblings.add(int(parts[1].strip()))
    if not cores and siblings:
        cores = len(siblings)
    return {"model": model, "cores": cores}


def _parse_uptime() -> Dict[str, Any]:
    """Parse /proc/uptime for uptime in seconds."""
    uptime_str = _read_file("/proc/uptime")
    try:
        total_seconds = float(uptime_str.split()[0])
    except (ValueError, IndexError):
        total_seconds = 0.0
    days = int(total_seconds // 86400)
    hours = int((total_seconds % 86400) // 3600)
    minutes = int((total_seconds % 3600) // 60)
    return {
        "seconds": total_seconds,
        "formatted": f"{days}d {hours}h {minutes}m",
    }


def _get_debian_version() -> str:
    """Read Debian version from /etc/debian_version."""
    return _read_file("/etc/debian_version")


def _get_kernel() -> str:
    """Read kernel version from /proc/version."""
    version = _read_file("/proc/version")
    # /proc/version format: "Linux version <kernel> (...)"
    parts = version.split()
    if len(parts) >= 3:
        return parts[2]
    return version


def _get_hostname() -> str:
    """Read hostname from /etc/hostname."""
    return _read_file("/etc/hostname") or os.uname().nodename


def _get_storage() -> List[Dict[str, Any]]:
    """Get mounted filesystems with capacity and utilization from /proc/mounts and /proc/diskstats.

    Falls back to parsing /proc/mounts for mount points and uses os.statvfs for usage.
    """
    storage = []
    seen = set()
    try:
        with open("/proc/mounts", "r") as f:
            mounts = f.readlines()
    except (OSError, IOError):
        return storage

    for line in mounts:
        parts = line.split()
        if len(parts) < 3:
            continue
        device = parts[0]
        mountpoint = parts[1]
        fstype = parts[2]
        # Skip virtual/pseudo filesystems
        if fstype in ("proc", "sysfs", "devtmpfs", "tmpfs", "devpts", "mqueue", "configfs", "tracefs", "fusectl", "pstore"):
            continue
        if mountpoint in seen:
            continue
        seen.add(mountpoint)
        try:
            st = os.statvfs(mountpoint)
            total = st.f_blocks * st.f_frsize
            avail = st.f_bavail * st.f_frsize
            used = total - (st.f_bfree * st.f_frsize)
            pct = round((used / total) * 100, 1) if total > 0 else 0
        except (OSError, ZeroDivisionError):
            total = avail = used = pct = 0
        storage.append({
            "device": device,
            "mountpoint": mountpoint,
            "fstype": fstype,
            "total_bytes": total,
            "used_bytes": used,
            "available_bytes": avail,
            "usage_percent": pct,
        })
    return storage


def _get_network_interfaces() -> List[Dict[str, Any]]:
    """List network interfaces from /sys/class/net with basic state."""
    interfaces: List[Dict[str, Any]] = []
    net_dir = "/sys/class/net"
    try:
        ifaces = os.listdir(net_dir)
    except (OSError, IOError):
        return interfaces
    for iface in sorted(ifaces):
        iface_path = os.path.join(net_dir, iface)
        operstate = _read_file(os.path.join(iface_path, "operstate"))
        addr = _read_file(os.path.join(iface_path, "address"))
        interfaces.append({
            "name": iface,
            "operstate": operstate,
            "mac_address": addr,
        })
    return interfaces


def _check_virtualization() -> Dict[str, Any]:
    """Check virtualization support and KVM availability."""
    result = {
        "kvm_available": False,
        "kvm_device": False,
        "vmx": False,
        "svm": False,
    }
    cpuinfo = _read_file("/proc/cpuinfo")
    if "(vmx" in cpuinfo or "vmx" in cpuinfo.split():
        result["vmx"] = True
    if "(svm" in cpuinfo or "svm" in cpuinfo.split():
        result["svm"] = True
    if os.path.exists("/dev/kvm"):
        result["kvm_device"] = True
        try:
            st = os.stat("/dev/kvm")
            result["kvm_available"] = os.access("/dev/kvm", os.R_OK | os.W_OK)
        except OSError:
            result["kvm_available"] = False
    return result


def get_host_inventory() -> Dict[str, Any]:
    """Return a complete host inventory dictionary."""
    mem = _parse_meminfo()
    cpu = _parse_cpuinfo()
    uptime_info = _parse_uptime()

    return {
        "hostname": _get_hostname(),
        "os": {
            "distribution": "Debian",
            "version": _get_debian_version(),
        },
        "kernel": _get_kernel(),
        "cpu": cpu,
        "memory": {
            "total_bytes": mem["total_kb"] * 1024,
            "available_bytes": mem["available_kb"] * 1024,
            "total_kb": mem["total_kb"],
            "available_kb": mem["available_kb"],
        },
        "storage": _get_storage(),
        "network_interfaces": _get_network_interfaces(),
        "uptime": uptime_info,
        "virtualization": _check_virtualization(),
    }
