import type {
  VM, HypervisorNode, Cluster, StoragePool, VirtualNetwork, ISO, HypervisorVersion,
  Task, Alert, MetricPoint, User, DashboardMetrics,
  Template, Snapshot, Migration, HaPolicy, HaNodePriority, Backup,
  AuditEvent, ApiKey, ApiEndpoint, MonitoringEvent,
} from "./types";

export const mockDashboardMetrics: DashboardMetrics = {
  totalVms: 42,
  runningVms: 34,
  stoppedVms: 8,
  totalNodes: 6,
  onlineNodes: 5,
  offlineNodes: 1,
  cpuUtilPct: 62,
  memUtilPct: 71,
  storageProvisionedGiB: 8200,
  storageAvailableGiB: 3400,
  clusterHealth: "healthy",
  activeAlerts: 7,
  criticalAlerts: 2,
  warningAlerts: 5,
};

export const mockVMs: VM[] = [
  { id: "vm-001", name: "web-prod-01", state: "running", host: "node-alpha", hostId: "n-01", cluster: "prod-east", vcpus: 4, memoryMiB: 8192, storageGiB: 120, ipAddress: "10.0.1.11", os: "Ubuntu 22.04 LTS", lastActivity: "2026-11-13T10:30:00Z", uptime: "14d 3h", consoleUrl: "#console-vm-001" },
  { id: "vm-002", name: "web-prod-02", state: "running", host: "node-alpha", hostId: "n-01", cluster: "prod-east", vcpus: 4, memoryMiB: 8192, storageGiB: 120, ipAddress: "10.0.1.12", os: "Ubuntu 22.04 LTS", lastActivity: "2026-11-13T10:30:00Z", uptime: "14d 3h", consoleUrl: "#console-vm-002" },
  { id: "vm-003", name: "db-postgres-01", state: "running", host: "node-beta", hostId: "n-02", cluster: "prod-east", vcpus: 8, memoryMiB: 32768, storageGiB: 500, ipAddress: "10.0.2.21", os: "Debian 12", lastActivity: "2026-11-13T10:28:00Z", uptime: "21d 7h", consoleUrl: "#console-vm-003" },
  { id: "vm-004", name: "db-mysql-01", state: "running", host: "node-beta", hostId: "n-02", cluster: "prod-east", vcpus: 8, memoryMiB: 32768, storageGiB: 500, ipAddress: "10.0.2.22", os: "Debian 12", lastActivity: "2026-11-13T10:28:00Z", uptime: "21d 7h", consoleUrl: "#console-vm-004" },
  { id: "vm-005", name: "cache-redis-01", state: "running", host: "node-gamma", hostId: "n-03", cluster: "prod-east", vcpus: 2, memoryMiB: 4096, storageGiB: 40, ipAddress: "10.0.3.31", os: "Alpine Linux", lastActivity: "2026-11-13T10:29:00Z", uptime: "8d 12h", consoleUrl: "#console-vm-005" },
  { id: "vm-006", name: "lb-nginx-01", state: "running", host: "node-gamma", hostId: "n-03", cluster: "prod-east", vcpus: 2, memoryMiB: 4096, storageGiB: 40, ipAddress: "10.0.4.41", os: "Rocky Linux 9", lastActivity: "2026-11-13T10:30:00Z", uptime: "30d 2h", consoleUrl: "#console-vm-006" },
  { id: "vm-007", name: "build-agent-01", state: "stopped", host: "node-delta", hostId: "n-04", cluster: "prod-east", vcpus: 4, memoryMiB: 8192, storageGiB: 200, ipAddress: null, os: "Ubuntu 22.04 LTS", lastActivity: "2026-11-12T22:00:00Z", uptime: "0d 0h", consoleUrl: "#console-vm-007" },
  { id: "vm-008", name: "test-sandbox-01", state: "running", host: "node-delta", hostId: "n-04", cluster: "staging", vcpus: 2, memoryMiB: 2048, storageGiB: 60, ipAddress: "10.1.1.51", os: "Fedora 39", lastActivity: "2026-11-13T10:25:00Z", uptime: "3d 1h", consoleUrl: "#console-vm-008" },
  { id: "vm-009", name: "monitor-prometheus", state: "running", host: "node-alpha", hostId: "n-01", cluster: "prod-east", vcpus: 2, memoryMiB: 8192, storageGiB: 100, ipAddress: "10.0.5.61", os: "Debian 12", lastActivity: "2026-11-13T10:30:00Z", uptime: "45d 4h", consoleUrl: "#console-vm-009" },
  { id: "vm-010", name: "ci-runner-01", state: "paused", host: "node-delta", hostId: "n-04", cluster: "staging", vcpus: 4, memoryMiB: 8192, storageGiB: 150, ipAddress: null, os: "Ubuntu 22.04 LTS", lastActivity: "2026-11-13T09:00:00Z", uptime: "0d 0h", consoleUrl: "#console-vm-010" },
];

export const mockNodes: HypervisorNode[] = [
  { id: "n-01", name: "node-alpha", state: "online", cluster: "prod-east", cpuModel: "Intel Xeon Gold 6338", cpuCores: 32, cpuThreads: 64, memoryGiB: 256, memoryUsedGiB: 182, cpuUtilPct: 68, memUtilPct: 71, diskUtilPct: 54, uptimeDays: 92, managementIp: "10.0.0.11", libvirtVersion: "10.0.0-12", agentConnected: true, nics: 4, disks: 6, hwHealth: "ok" },
  { id: "n-02", name: "node-beta", state: "online", cluster: "prod-east", cpuModel: "Intel Xeon Gold 6338", cpuCores: 32, cpuThreads: 64, memoryGiB: 256, memoryUsedGiB: 194, cpuUtilPct: 74, memUtilPct: 76, diskUtilPct: 61, uptimeDays: 92, managementIp: "10.0.0.12", libvirtVersion: "10.0.0-12", agentConnected: true, nics: 4, disks: 6, hwHealth: "ok" },
  { id: "n-03", name: "node-gamma", state: "online", cluster: "prod-east", cpuModel: "AMD EPYC 7543", cpuCores: 32, cpuThreads: 64, memoryGiB: 256, memoryUsedGiB: 142, cpuUtilPct: 48, memUtilPct: 55, diskUtilPct: 38, uptimeDays: 45, managementIp: "10.0.0.13", libvirtVersion: "10.0.0-12", agentConnected: true, nics: 4, disks: 8, hwHealth: "ok" },
  { id: "n-04", name: "node-delta", state: "online", cluster: "staging", cpuModel: "Intel Xeon Silver 4310", cpuCores: 12, cpuThreads: 24, memoryGiB: 128, memoryUsedGiB: 64, cpuUtilPct: 32, memUtilPct: 50, diskUtilPct: 28, uptimeDays: 28, managementIp: "10.0.0.14", libvirtVersion: "10.0.0-11", agentConnected: true, nics: 2, disks: 4, hwHealth: "warning" },
  { id: "n-05", name: "node-epsilon", state: "online", cluster: "prod-west", cpuModel: "AMD EPYC 7543", cpuCores: 32, cpuThreads: 64, memoryGiB: 256, memoryUsedGiB: 128, cpuUtilPct: 41, memUtilPct: 50, diskUtilPct: 32, uptimeDays: 63, managementIp: "10.0.0.15", libvirtVersion: "10.0.0-12", agentConnected: true, nics: 4, disks: 8, hwHealth: "ok" },
  { id: "n-06", name: "node-zeta", state: "offline", cluster: "prod-west", cpuModel: "Intel Xeon Silver 4310", cpuCores: 12, cpuThreads: 24, memoryGiB: 128, memoryUsedGiB: 0, cpuUtilPct: 0, memUtilPct: 0, diskUtilPct: 0, uptimeDays: 0, managementIp: "10.0.0.16", libvirtVersion: "10.0.0-11", agentConnected: false, nics: 2, disks: 4, hwHealth: "critical" },
];

export const mockClusters: Cluster[] = [
  { id: "c-01", name: "prod-east", state: "healthy", nodes: 3, nodesOnline: 3, vms: 28, vmsRunning: 24, cpuCores: 96, memoryGiB: 768, storageGiB: 3200, cpuUtilPct: 62, memUtilPct: 71, storageUtilPct: 58, quorum: true, haEnabled: true },
  { id: "c-02", name: "prod-west", state: "degraded", nodes: 2, nodesOnline: 1, vms: 8, vmsRunning: 6, cpuCores: 44, memoryGiB: 384, storageGiB: 1800, cpuUtilPct: 41, memUtilPct: 38, storageUtilPct: 42, quorum: true, haEnabled: false },
  { id: "c-03", name: "staging", state: "healthy", nodes: 1, nodesOnline: 1, vms: 6, vmsRunning: 4, cpuCores: 12, memoryGiB: 128, storageGiB: 600, cpuUtilPct: 32, memUtilPct: 50, storageUtilPct: 35, quorum: true, haEnabled: false },
];

export const mockStorage: StoragePool[] = [
  { id: "s-01", name: "zfs-pool-prod", type: "zfs", state: "online", capacityGiB: 2000, usedGiB: 1240, freeGiB: 760, protocol: "ZFS", attachedVms: 18, health: "ok", path: "/dev/zfs/prod" },
  { id: "s-02", name: "nfs-shared-01", type: "nfs", state: "online", capacityGiB: 4000, usedGiB: 2800, freeGiB: 1200, protocol: "NFSv4", attachedVms: 24, health: "ok", path: "10.0.1.100:/export/shared" },
  { id: "s-03", name: "iscsi-san-01", type: "iscsi", state: "warning", capacityGiB: 6000, usedGiB: 5100, freeGiB: 900, protocol: "iSCSI", attachedVms: 12, health: "warning", path: "10.0.1.200:/iqn.2026.com:storage" },
  { id: "s-04", name: "lvm-local-delta", type: "lvm", state: "online", capacityGiB: 500, usedGiB: 280, freeGiB: 220, protocol: "LVM", attachedVms: 4, health: "ok", path: "/dev/vg0/lv-data" },
];

export const mockNetworks: VirtualNetwork[] = [
  { id: "net-01", name: "br-prod", type: "bridge", state: "up", mtu: 1500, vlanId: null, ipConfig: "10.0.0.1/24", attachedVms: 28, utilizationPct: 45, physicalInterface: "eno1" },
  { id: "net-02", name: "br-staging", type: "bridge", state: "up", mtu: 1500, vlanId: null, ipConfig: "10.1.0.1/24", attachedVms: 6, utilizationPct: 12, physicalInterface: "eno2" },
  { id: "net-03", name: "vlan-100", type: "vlan", state: "up", mtu: 1500, vlanId: 100, ipConfig: "10.0.100.1/24", attachedVms: 14, utilizationPct: 28, physicalInterface: "eno1.100" },
  { id: "net-04", name: "nat-default", type: "nat", state: "up", mtu: 1500, vlanId: null, ipConfig: "192.168.122.1/24", attachedVms: 4, utilizationPct: 5, physicalInterface: "virbr0" },
];

export const mockISOs: ISO[] = [
  { id: "iso-01", name: "ubuntu-24.04.3-live-server-amd64.iso", os: "Ubuntu Server", osFamily: "linux", version: "24.04.3", sizeMiB: 1680, sizeGiB: 1.64, format: "iso", checksum: "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2", checksumType: "sha256", state: "available", uploadedAt: "2026-10-15T08:00:00Z", uploadedBy: "admin", path: "/var/lib/own-hypervisor/iso/ubuntu-24.04.3-live-server-amd64.iso", attachedVms: 6 },
  { id: "iso-02", name: "debian-12.7-netinst-amd64.iso", os: "Debian", osFamily: "linux", version: "12.7", sizeMiB: 390, sizeGiB: 0.38, format: "iso", checksum: "f1e2d3c4b5a6978879706162636465666768696a6b6c6d6e6f70717273747576", checksumType: "sha256", state: "available", uploadedAt: "2026-10-20T14:30:00Z", uploadedBy: "ops1", path: "/var/lib/own-hypervisor/iso/debian-12.7-netinst-amd64.iso", attachedVms: 4 },
  { id: "iso-03", name: "rocky-9.5-x86_64-dvd.iso", os: "Rocky Linux", osFamily: "linux", version: "9.5", sizeMiB: 10240, sizeGiB: 10.0, format: "iso", checksum: "a9b8c7d6e5f4a3b2c1d0e9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c3d2e1f0a9b8", checksumType: "sha256", state: "available", uploadedAt: "2026-11-01T09:15:00Z", uploadedBy: "admin", path: "/var/lib/own-hypervisor/iso/rocky-9.5-x86_64-dvd.iso", attachedVms: 2 },
  { id: "iso-04", name: "alpine-3.19.3-x86_64.iso", os: "Alpine Linux", osFamily: "linux", version: "3.19.3", sizeMiB: 160, sizeGiB: 0.16, format: "iso", checksum: "1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3", checksumType: "sha256", state: "available", uploadedAt: "2026-10-25T11:20:00Z", uploadedBy: "viewer", path: "/var/lib/own-hypervisor/iso/alpine-3.19.3-x86_64.iso", attachedVms: 9 },
  { id: "iso-05", name: "windows-server-2022-eval.iso", os: "Windows Server 2022", osFamily: "windows", version: "21H2", sizeMiB: 5120, sizeGiB: 5.0, format: "iso", checksum: "b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c3", checksumType: "sha256", state: "available", uploadedAt: "2026-11-05T13:22:00Z", uploadedBy: "admin", path: "/var/lib/own-hypervisor/iso/windows-server-2022-eval.iso", attachedVms: 3 },
];

export const mockTasks: Task[] = [
  { id: "t-001", type: "VM Start", target: "web-prod-03", state: "completed", progress: 100, startedAt: "2026-11-13T10:15:00Z", completedAt: "2026-11-13T10:15:12Z", duration: "12s", user: "admin" },
  { id: "t-002", type: "VM Migration", target: "db-postgres-01", state: "running", progress: 67, startedAt: "2026-11-13T10:20:00Z", completedAt: null, duration: "8m", user: "admin" },
  { id: "t-003", type: "Backup", target: "web-prod-01", state: "completed", progress: 100, startedAt: "2026-11-13T09:00:00Z", completedAt: "2026-11-13T09:24:00Z", duration: "24m", user: "system" },
  { id: "t-004", type: "Snapshot", target: "db-mysql-01", state: "failed", progress: 100, startedAt: "2026-11-13T08:30:00Z", completedAt: "2026-11-13T08:31:00Z", duration: "1m", user: "admin" },
  { id: "t-005", type: "VM Create", target: "test-sandbox-02", state: "queued", progress: 0, startedAt: "2026-11-13T10:35:00Z", completedAt: null, duration: "—", user: "admin" },
];

export const mockAlerts: Alert[] = [
  { id: "a-001", severity: "critical", title: "Node offline", source: "node-zeta", message: "Hypervisor node-zeta has been offline for 2 hours. All VMs have been migrated.", createdAt: "2026-11-13T08:00:00Z", acknowledged: false },
  { id: "a-002", severity: "critical", title: "Storage capacity", source: "iscsi-san-01", message: "iSCSI storage pool at 85% capacity. Consider adding storage.", createdAt: "2026-11-13T07:45:00Z", acknowledged: false },
  { id: "a-003", severity: "warning", title: "High CPU usage", source: "node-beta", message: "CPU utilization at 74% for the past 30 minutes.", createdAt: "2026-11-13T10:00:00Z", acknowledged: true },
  { id: "a-004", severity: "warning", title: "High memory usage", source: "node-beta", message: "Memory utilization at 76%.", createdAt: "2026-11-13T09:30:00Z", acknowledged: true },
  { id: "a-005", severity: "info", title: "Backup completed", source: "web-prod-01", message: "Nightly backup completed successfully.", createdAt: "2026-11-13T09:24:00Z", acknowledged: true },
  { id: "a-006", severity: "warning", title: "Agent disconnected", source: "node-delta", message: "Management agent connection lost. Reconnecting...", createdAt: "2026-11-13T10:05:00Z", acknowledged: false },
  { id: "a-007", severity: "info", title: "Cluster health check", source: "prod-east", message: "All nodes responding. Quorum maintained.", createdAt: "2026-11-13T10:30:00Z", acknowledged: true },
];

export const mockMetricsHistory: MetricPoint[] = Array.from({ length: 24 }, (_, i) => ({
  timestamp: `${String(i).padStart(2, "0")}:00`,
  cpu: 45 + Math.round(Math.sin(i * 0.5) * 15) + Math.round(Math.random() * 10),
  memory: 60 + Math.round(Math.cos(i * 0.3) * 10) + Math.round(Math.random() * 8),
  disk: 30 + Math.round(Math.sin(i * 0.2) * 5) + Math.round(Math.random() * 5),
  network: 20 + Math.round(Math.cos(i * 0.4) * 10) + Math.round(Math.random() * 8),
}));

export const mockUsers: User[] = [
  { id: "u-01", username: "admin", name: "System Administrator", email: "admin@ityantra.io", role: "Admin", lastLogin: "2026-11-13T10:00:00Z", mfaEnabled: true },
  { id: "u-02", username: "ops1", name: "Operations User", email: "ops1@ityantra.io", role: "Operator", lastLogin: "2026-11-12T16:00:00Z", mfaEnabled: false },
  { id: "u-03", username: "viewer", name: "Read Only User", email: "viewer@ityantra.io", role: "Viewer", lastLogin: "2026-11-11T09:00:00Z", mfaEnabled: false },
];
export const mockTemplates: Template[] = [
  { id: "tpl-01", name: "Ubuntu 22.04 LTS", description: "Minimal cloud image with cloud-init and qemu-guest-agent", os: "Ubuntu 22.04 LTS", osFamily: "linux", version: "22.04", sizeGiB: 2.4, vcpus: 2, memoryMiB: 2048, diskGiB: 32, format: "qcow2", state: "ready", updatedAt: "2026-11-02T09:12:00Z", instances: 18 },
  { id: "tpl-02", name: "Debian 12 (Bookworm)", description: "Hardened server image with security updates applied", os: "Debian 12", osFamily: "linux", version: "12.5", sizeGiB: 1.9, vcpus: 2, memoryMiB: 2048, diskGiB: 32, format: "qcow2", state: "ready", updatedAt: "2026-10-28T16:40:00Z", instances: 12 },
  { id: "tpl-03", name: "Rocky Linux 9", description: "Enterprise Linux rebuild with SELinux enforcing", os: "Rocky Linux 9", osFamily: "linux", version: "9.4", sizeGiB: 2.1, vcpus: 2, memoryMiB: 4096, diskGiB: 40, format: "qcow2", state: "ready", updatedAt: "2026-10-30T11:05:00Z", instances: 7 },
  { id: "tpl-04", name: "Alpine Linux 3.19", description: "Container-focused minimal image for edge workloads", os: "Alpine Linux", osFamily: "linux", version: "3.19", sizeGiB: 0.2, vcpus: 1, memoryMiB: 512, diskGiB: 8, format: "raw", state: "ready", updatedAt: "2026-10-21T08:30:00Z", instances: 9 },
  { id: "tpl-05", name: "Windows Server 2022", description: "Standard desktop experience with VirtIO drivers preinstalled", os: "Windows Server 2022", osFamily: "windows", version: "21H2", sizeGiB: 14.8, vcpus: 4, memoryMiB: 8192, diskGiB: 80, format: "qcow2", state: "ready", updatedAt: "2026-11-05T13:22:00Z", instances: 3 },
  { id: "tpl-06", name: "Fedora 39 Server", description: "Latest Fedora server with cockpit enabled by default", os: "Fedora 39", osFamily: "linux", version: "39", sizeGiB: 2.6, vcpus: 2, memoryMiB: 4096, diskGiB: 40, format: "qcow2", state: "syncing", updatedAt: "2026-11-12T22:10:00Z", instances: 2 },
  { id: "tpl-07", name: "FreeBSD 14", description: "Storage appliance image with ZFS root on UEFI", os: "FreeBSD 14", osFamily: "bsd", version: "14.0", sizeGiB: 1.2, vcpus: 2, memoryMiB: 4096, diskGiB: 24, format: "raw", state: "ready", updatedAt: "2026-10-14T07:45:00Z", instances: 1 },
];

export const mockSnapshots: Snapshot[] = [
  { id: "snap-01", name: "pre-kernel-upgrade", vmId: "vm-001", vmName: "web-prod-01", description: "Captured before 6.8 kernel upgrade", state: "ready", sizeGiB: 12.4, createdAt: "2026-11-12T22:14:00Z", createdBy: "admin", memoryIncluded: true },
  { id: "snap-02", name: "pre-migration-db", vmId: "vm-003", vmName: "db-postgres-01", description: "Consistent snapshot before live migration", state: "ready", sizeGiB: 186.2, createdAt: "2026-11-13T10:18:00Z", createdBy: "admin", memoryIncluded: true },
  { id: "snap-03", name: "mysql-config-change", vmId: "vm-004", vmName: "db-mysql-01", description: "Rollback point for my.cnf change", state: "ready", sizeGiB: 142.8, createdAt: "2026-11-13T08:28:00Z", createdBy: "ops1", memoryIncluded: false },
  { id: "snap-04", name: "redis-before-upgrade", vmId: "vm-005", vmName: "cache-redis-01", description: "Pre-upgrade checkpoint", state: "creating", sizeGiB: 18.6, createdAt: "2026-11-13T10:44:00Z", createdBy: "admin", memoryIncluded: true },
  { id: "snap-05", name: "lb-config-2026-11-10", vmId: "vm-006", vmName: "lb-nginx-01", description: "Nginx configuration baseline", state: "ready", sizeGiB: 8.2, createdAt: "2026-11-10T15:02:00Z", createdBy: "ops1", memoryIncluded: false },
  { id: "snap-06", name: "sandbox-clean", vmId: "vm-008", vmName: "test-sandbox-01", description: "Clean sandbox state for QA", state: "ready", sizeGiB: 22.0, createdAt: "2026-11-09T11:30:00Z", createdBy: "viewer", memoryIncluded: false },
];

export const mockMigrations: Migration[] = [
  { id: "mig-01", vmName: "db-postgres-01", sourceHost: "node-beta", targetHost: "node-epsilon", state: "running", progress: 67, mode: "live", startedAt: "2026-11-13T10:20:00Z", eta: "~12 min", transferredGiB: 335, totalGiB: 500 },
  { id: "mig-02", vmName: "monitor-prometheus", sourceHost: "node-alpha", targetHost: "node-gamma", state: "completed", progress: 100, mode: "live", startedAt: "2026-11-13T07:05:00Z", eta: "done", transferredGiB: 100, totalGiB: 100 },
  { id: "mig-03", vmName: "ci-runner-01", sourceHost: "node-delta", targetHost: "node-alpha", state: "completed", progress: 100, mode: "cold", startedAt: "2026-11-12T18:40:00Z", eta: "done", transferredGiB: 150, totalGiB: 150 },
  { id: "mig-04", vmName: "build-agent-01", sourceHost: "node-delta", targetHost: "node-beta", state: "failed", progress: 34, mode: "cold", startedAt: "2026-11-12T14:10:00Z", eta: "—", transferredGiB: 68, totalGiB: 200 },
];

export const mockHaPolicies: HaPolicy[] = [
  { id: "ha-01", cluster: "prod-east", enabled: true, restartPolicy: "always", quorum: true, status: "armed", lastFailover: "2026-10-28T14:22:00Z", nodePriority: 10 },
  { id: "ha-02", cluster: "prod-west", enabled: false, restartPolicy: "on-failure", quorum: true, status: "disabled", lastFailover: null, nodePriority: 5 },
  { id: "ha-03", cluster: "staging", enabled: false, restartPolicy: "never", quorum: true, status: "disabled", lastFailover: null, nodePriority: 1 },
];

export const mockHaNodePriorities: HaNodePriority[] = [
  { id: "hp-01", node: "node-alpha", cluster: "prod-east", priority: 10, state: "online", failoverReady: true },
  { id: "hp-02", node: "node-beta", cluster: "prod-east", priority: 8, state: "online", failoverReady: true },
  { id: "hp-03", node: "node-gamma", cluster: "prod-east", priority: 6, state: "online", failoverReady: true },
  { id: "hp-04", node: "node-delta", cluster: "staging", priority: 5, state: "online", failoverReady: false },
  { id: "hp-05", node: "node-epsilon", cluster: "prod-west", priority: 7, state: "online", failoverReady: true },
  { id: "hp-06", node: "node-zeta", cluster: "prod-west", priority: 3, state: "offline", failoverReady: false },
];

export const mockBackups: Backup[] = [
  { id: "bk-01", name: "nightly-prod-east", target: "All VMs · prod-east", type: "incremental", state: "completed", sizeGiB: 184.2, startedAt: "2026-11-13T02:00:00Z", duration: "42m", location: "s3://yantra-backups/prod-east", retentionDays: 14 },
  { id: "bk-02", name: "nightly-prod-west", target: "All VMs · prod-west", type: "incremental", state: "completed", sizeGiB: 96.4, startedAt: "2026-11-13T02:30:00Z", duration: "28m", location: "s3://yantra-backups/prod-west", retentionDays: 14 },
  { id: "bk-03", name: "weekly-full", target: "All VMs · all clusters", type: "full", state: "running", sizeGiB: 742.0, startedAt: "2026-11-13T04:00:00Z", duration: "1h 12m", location: "s3://yantra-backups/full", retentionDays: 30 },
  { id: "bk-04", name: "db-postgres-01-manual", target: "db-postgres-01", type: "snapshot", state: "completed", sizeGiB: 186.2, startedAt: "2026-11-13T10:18:00Z", duration: "6m", location: "s3://yantra-backups/manual", retentionDays: 7 },
  { id: "bk-05", name: "nightly-staging", target: "All VMs · staging", type: "incremental", state: "failed", sizeGiB: 0, startedAt: "2026-11-12T02:00:00Z", duration: "1m", location: "s3://yantra-backups/staging", retentionDays: 7 },
];

export const mockAuditEvents: AuditEvent[] = [
  { id: "ae-01", timestamp: "2026-11-13T10:42:18Z", actor: "admin", action: "vm.start", target: "web-prod-03", category: "vm", severity: "info", result: "success", ipAddress: "10.0.0.5" },
  { id: "ae-02", timestamp: "2026-11-13T10:31:02Z", actor: "admin", action: "auth.login", target: "console", category: "auth", severity: "info", result: "success", ipAddress: "10.0.0.5" },
  { id: "ae-03", timestamp: "2026-11-13T10:20:44Z", actor: "admin", action: "vm.migrate", target: "db-postgres-01", category: "vm", severity: "warning", result: "success", ipAddress: "10.0.0.5" },
  { id: "ae-04", timestamp: "2026-11-13T09:58:11Z", actor: "ops1", action: "auth.login", target: "console", category: "auth", severity: "info", result: "failure", ipAddress: "172.16.4.21" },
  { id: "ae-05", timestamp: "2026-11-13T09:24:37Z", actor: "system", action: "backup.complete", target: "web-prod-01", category: "storage", severity: "info", result: "success", ipAddress: "127.0.0.1" },
  { id: "ae-06", timestamp: "2026-11-13T08:52:09Z", actor: "admin", action: "settings.update", target: "security.mfa", category: "security", severity: "warning", result: "success", ipAddress: "10.0.0.5" },
  { id: "ae-07", timestamp: "2026-11-13T08:31:55Z", actor: "admin", action: "network.update", target: "br-prod", category: "network", severity: "info", result: "success", ipAddress: "10.0.0.5" },
  { id: "ae-08", timestamp: "2026-11-13T07:45:12Z", actor: "system", action: "alert.raise", target: "iscsi-san-01", category: "storage", severity: "critical", result: "success", ipAddress: "127.0.0.1" },
  { id: "ae-09", timestamp: "2026-11-13T07:12:48Z", actor: "admin", action: "api.key.create", target: "terraform-ci", category: "security", severity: "warning", result: "success", ipAddress: "10.0.0.5" },
  { id: "ae-10", timestamp: "2026-11-13T06:40:03Z", actor: "ops1", action: "vm.create", target: "test-sandbox-02", category: "vm", severity: "info", result: "success", ipAddress: "172.16.4.21" },
  { id: "ae-11", timestamp: "2026-11-12T23:14:26Z", actor: "viewer", action: "auth.login", target: "console", category: "auth", severity: "info", result: "success", ipAddress: "172.16.4.33" },
  { id: "ae-12", timestamp: "2026-11-12T22:00:00Z", actor: "system", action: "config.reload", target: "libvirt", category: "config", severity: "warning", result: "failure", ipAddress: "127.0.0.1" },
];

export const mockApiKeys: ApiKey[] = [
  { id: "key-01", name: "terraform-ci", prefix: "yve_live_9f3a", scopes: ["vms:read", "vms:write", "tasks:read"], createdAt: "2026-09-14T11:20:00Z", lastUsed: "2026-11-13T09:12:00Z", expiresAt: "2027-09-14T11:20:00Z", active: true, createdBy: "admin" },
  { id: "key-02", name: "monitoring-scrape", prefix: "yve_live_2c7d", scopes: ["metrics:read", "alerts:read"], createdAt: "2026-08-02T08:05:00Z", lastUsed: "2026-11-13T10:45:00Z", expiresAt: null, active: true, createdBy: "admin" },
  { id: "key-03", name: "legacy-backup-agent", prefix: "yve_live_71be", scopes: ["backups:read"], createdAt: "2025-11-20T14:30:00Z", lastUsed: "2026-06-18T03:00:00Z", expiresAt: "2026-11-20T14:30:00Z", active: false, createdBy: "ops1" },
];

export const mockApiEndpoints: ApiEndpoint[] = [
  { id: "ep-01", method: "GET", path: "/api/v1/vms", description: "List virtual machines across clusters", auth: "Bearer token", version: "v1" },
  { id: "ep-02", method: "POST", path: "/api/v1/vms", description: "Create a virtual machine from a template", auth: "Bearer token", version: "v1" },
  { id: "ep-03", method: "GET", path: "/api/v1/vms/{id}", description: "Retrieve a single virtual machine", auth: "Bearer token", version: "v1" },
  { id: "ep-04", method: "POST", path: "/api/v1/vms/{id}/actions", description: "Start, stop, pause or reboot a virtual machine", auth: "Bearer token", version: "v1" },
  { id: "ep-05", method: "DELETE", path: "/api/v1/vms/{id}", description: "Delete a virtual machine definition", auth: "Bearer token", version: "v1" },
  { id: "ep-06", method: "GET", path: "/api/v1/nodes", description: "List hypervisor nodes and hardware health", auth: "Bearer token", version: "v1" },
  { id: "ep-07", method: "GET", path: "/api/v1/clusters", description: "List clusters with quorum and HA state", auth: "Bearer token", version: "v1" },
  { id: "ep-08", method: "GET", path: "/api/v1/storage", description: "List storage pools and capacity", auth: "Bearer token", version: "v1" },
  { id: "ep-09", method: "GET", path: "/api/v1/tasks", description: "List asynchronous tasks and progress", auth: "Bearer token", version: "v1" },
  { id: "ep-10", method: "GET", path: "/api/v1/alerts", description: "List alerts with severity filters", auth: "Bearer token", version: "v1" },
  { id: "ep-11", method: "POST", path: "/api/v1/alerts/{id}/ack", description: "Acknowledge an alert", auth: "Bearer token", version: "v1" },
  { id: "ep-12", method: "GET", path: "/api/v1/metrics", description: "Query time-series resource metrics", auth: "Bearer token", version: "v1" },
  { id: "ep-13", method: "POST", path: "/api/v1/templates/{id}/instantiate", description: "Instantiate a template into a new VM", auth: "Bearer token", version: "v1" },
  { id: "ep-14", method: "POST", path: "/api/v1/snapshots", description: "Create a VM snapshot", auth: "Bearer token", version: "v1" },
  { id: "ep-15", method: "POST", path: "/api/v1/vms/{id}/migrate", description: "Start a live or cold migration", auth: "Bearer token", version: "v1" },
  { id: "ep-16", method: "GET", path: "/api/v1/health", description: "Platform health and component status", auth: "Public", version: "v1" },
];

export const mockMonitoringEvents: MonitoringEvent[] = [
  { id: "me-01", timestamp: "2026-11-13T10:44:02Z", title: "Snapshot started", description: "redis-before-upgrade queued on cache-redis-01", severity: "info", source: "snapshot-service" },
  { id: "me-02", timestamp: "2026-11-13T10:31:18Z", title: "Operator signed in", description: "admin authenticated from 10.0.0.5", severity: "info", source: "auth-service" },
  { id: "me-03", timestamp: "2026-11-13T10:20:00Z", title: "Live migration in progress", description: "db-postgres-01 moving from node-beta to node-epsilon", severity: "warning", source: "migration-service" },
  { id: "me-04", timestamp: "2026-11-13T10:05:44Z", title: "Agent reconnected", description: "node-delta management agent restored", severity: "info", source: "node-agent" },
  { id: "me-05", timestamp: "2026-11-13T09:24:12Z", title: "Backup completed", description: "Nightly incremental backup finished in 24m", severity: "info", source: "backup-service" },
  { id: "me-06", timestamp: "2026-11-13T08:00:00Z", title: "Node offline", description: "node-zeta missed three consecutive heartbeats", severity: "critical", source: "cluster-manager" },
];

export const mockHypervisorVersions: HypervisorVersion[] = [
  {
    id: "ver-01",
    version: "0.4.2",
    codename: "Kilo",
    state: "latest",
    releasedAt: "2026-11-10T00:00:00Z",
    sizeMiB: 3174400,
    sizeGiB: 3104.0,
    checksum: "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2",
    checksumType: "sha256",
    downloadUrl: "/downloads/ityantrave-installer-0.4.2.iso",
    changelog: [
      "Added ItyantraVE management dashboard with dark-navy theme",
      "Added lifecycle management and ISO download portal",
      "Improved SPA fallback routing for static export",
      "Fixed dynamic route prerendering for VM detail pages",
    ],
    requires: ["x86_64 CPU with KVM support", "2 GB RAM minimum", "40 GB disk"],
  },
  {
    id: "ver-02",
    version: "0.4.1",
    codename: "Juno",
    state: "stable",
    releasedAt: "2026-09-18T00:00:00Z",
    sizeMiB: 3145728,
    sizeGiB: 3072.0,
    checksum: "f1e2d3c4b5a6978879706162636465666768696a6b6c6d6e6f70717273747576",
    checksumType: "sha256",
    downloadUrl: "/downloads/ityantrave-installer-0.4.1.iso",
    changelog: [
      "Initial KVM/libvirt control plane release",
      "Preseed unattended installer support",
      "Basic VM lifecycle (start, stop, reboot, delete)",
      "ISO library and snapshot management",
    ],
    requires: ["x86_64 CPU with KVM support", "2 GB RAM minimum", "40 GB disk"],
  },
  {
    id: "ver-03",
    version: "0.5.0",
    codename: "Lima",
    state: "beta",
    releasedAt: "2026-12-01T00:00:00Z",
    sizeMiB: 3211264,
    sizeGiB: 3136.0,
    checksum: "b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c3",
    checksumType: "sha256",
    downloadUrl: "/downloads/own-hypervisor-installer-0.5.0-beta.iso",
    changelog: [
      "High Availability (HA) cluster failover (beta)",
      "Live migration between nodes (beta)",
      "Improved ZFS storage pool integration",
      "NoVNC console integration (preview)",
    ],
    requires: ["x86_64 CPU with KVM support", "4 GB RAM recommended", "80 GB disk"],
  },
];

export const mockDownloadTokens: Record<string, string> = {
  "ver-01": "yve_dl_9f3a2b1c",
  "ver-02": "yve_dl_2c7d4e5f",
  "ver-03": "yve_dl_71be8a9d",
};
