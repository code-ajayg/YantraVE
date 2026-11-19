"""Monitoring module.

Collects real-time metrics from libvirt (domains, pools, networks) and the host.
Used by the dashboard to display live virtualization status.
"""

import logging
import time
from typing import Dict, Any, List, Optional

logger = logging.getLogger(__name__)


class MonitoringCollector:
    """Collects monitoring metrics from libvirt and host inventory."""

    def __init__(self, conn, host_inventory_fn, storage_provider, network_provider):
        self._conn = conn
        self._host_inventory_fn = host_inventory_fn
        self._storage_provider = storage_provider
        self._network_provider = network_provider

    def get_domain_metrics(self, name: str) -> Optional[Dict[str, Any]]:
        """Get real-time metrics for a specific domain."""
        try:
            dom = self._conn.lookupByName(name)
        except Exception:
            return None
        try:
            info = dom.info()
            state_code = info[0]
            # CPU stats
            cpu_stats = {}
            try:
                cpu_stats = dom.getCPUStats(flags=0, cpu=-1)
            except Exception:
                pass
            # Block stats
            block_stats = {}
            try:
                block_stats = dom.blockStatsFlags(flags=0)
            except Exception:
                pass
            # Interface stats
            iface_stats = {}
            try:
                iface_stats = dom.interfaceStatsFlags(flags=0)
            except Exception:
                pass
            return {
                "name": name,
                "state": self._state_str(state_code),
                "state_code": state_code,
                "cpu_time_ns": info[4],
                "memory_usage_kb": info[2],
                "max_memory_kb": info[1],
                "vcpus": info[3],
                "cpu_stats": cpu_stats,
                "block_stats": block_stats,
                "interface_stats": iface_stats,
                "timestamp": time.time(),
            }
        except Exception as exc:
            logger.error("Failed to get domain metrics for %s: %s", name, exc)
            return None

    @staticmethod
    def _state_str(code: int) -> str:
        states = {
            0: "nostate",
            1: "running",
            2: "blocked",
            3: "paused",
            4: "shutdown",
            5: "shut off",
            6: "crashed",
            7: "suspended",
        }
        return states.get(code, f"unknown({code})")

    def get_all_domain_metrics(self) -> List[Dict[str, Any]]:
        """Get metrics for all domains."""
        try:
            domains = self._conn.listAllDomains()
        except Exception as exc:
            logger.error("Failed to list domains: %s", exc)
            return []
        metrics = []
        for dom in domains:
            m = self.get_domain_metrics(dom.name())
            if m:
                metrics.append(m)
        return metrics

    def get_storage_metrics(self) -> List[Dict[str, Any]]:
        """Get storage pool metrics."""
        if self._storage_provider is None:
            return []
        return self._storage_provider.list_pools()

    def get_network_metrics(self) -> List[Dict[str, Any]]:
        """Get network metrics."""
        if self._network_provider is None:
            return []
        return self._network_provider.list_networks()

    def get_host_summary(self) -> Dict[str, Any]:
        """Get a summary of host health for monitoring."""
        inventory = self._host_inventory_fn()
        mem = inventory.get("memory", {})
        cpu = inventory.get("cpu", {})
        storage = inventory.get("storage", [])
        virt = inventory.get("virtualization", {})

        total_storage = sum(s.get("total_bytes", 0) for s in storage)
        used_storage = sum(s.get("used_bytes", 0) for s in storage)

        return {
            "hostname": inventory.get("hostname"),
            "uptime_seconds": inventory.get("uptime", {}).get("seconds", 0),
            "cpu_cores": cpu.get("cores", 0),
            "memory_total_bytes": mem.get("total_bytes", 0),
            "memory_available_bytes": mem.get("available_bytes", 0),
            "memory_usage_percent": round(
                ((mem.get("total_bytes", 0) - mem.get("available_bytes", 0)) / mem.get("total_bytes", 1)) * 100, 1
            ) if mem.get("total_bytes", 0) > 0 else 0,
            "storage_total_bytes": total_storage,
            "storage_used_bytes": used_storage,
            "storage_usage_percent": round((used_storage / total_storage) * 100, 1) if total_storage > 0 else 0,
            "kvm_available": virt.get("kvm_available", False),
            "kvm_device": virt.get("kvm_device", False),
            "virtualization": virt,
        }
