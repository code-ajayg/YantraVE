export type VMState = "running" | "stopped" | "paused" | "creating" | "error" | "definition-only";
export type NodeState = "online" | "offline" | "maintenance" | "warning";
export type ClusterState = "healthy" | "degraded" | "critical" | "unknown";
export type StorageState = "online" | "warning" | "offline" | "maintenance";
export type AlertSeverity = "critical" | "warning" | "info";
export type TaskState = "running" | "completed" | "failed" | "queued" | "cancelled";

export interface VM {
  id: string;
  name: string;
  state: VMState;
  host: string;
  hostId: string;
  cluster: string;
  vcpus: number;
  memoryMiB: number;
  storageGiB: number;
  ipAddress: string | null;
  os: string;
  lastActivity: string;
  uptime: string;
  consoleUrl: string;
}

export interface HypervisorNode {
  id: string;
  name: string;
  state: NodeState;
  cluster: string;
  cpuModel: string;
  cpuCores: number;
  cpuThreads: number;
  memoryGiB: number;
  memoryUsedGiB: number;
  cpuUtilPct: number;
  memUtilPct: number;
  diskUtilPct: number;
  uptimeDays: number;
  managementIp: string;
  libvirtVersion: string;
  agentConnected: boolean;
  nics: number;
  disks: number;
  hwHealth: "ok" | "warning" | "critical";
}

export interface Cluster {
  id: string;
  name: string;
  state: ClusterState;
  nodes: number;
  nodesOnline: number;
  vms: number;
  vmsRunning: number;
  cpuCores: number;
  memoryGiB: number;
  storageGiB: number;
  cpuUtilPct: number;
  memUtilPct: number;
  storageUtilPct: number;
  quorum: boolean;
  haEnabled: boolean;
}

export interface StoragePool {
  id: string;
  name: string;
  type: "zfs" | "nfs" | "iscsi" | "lvm";
  state: StorageState;
  capacityGiB: number;
  usedGiB: number;
  freeGiB: number;
  protocol: string;
  attachedVms: number;
  health: "ok" | "warning" | "critical";
  path: string;
}

export interface VirtualNetwork {
  id: string;
  name: string;
  type: "bridge" | "vlan" | "nat";
  state: "up" | "down";
  mtu: number;
  vlanId: number | null;
  ipConfig: string;
  attachedVms: number;
  utilizationPct: number;
  physicalInterface: string;
}

export interface ISO {
  id: string;
  name: string;
  os: string;
  osFamily: "linux" | "windows" | "bsd" | "other";
  version: string;
  sizeMiB: number;
  sizeGiB: number;
  format: "iso";
  checksum: string;
  checksumType: "sha256" | "sha1" | "md5";
  state: "available" | "uploading" | "error";
  uploadedAt: string;
  uploadedBy: string;
  path: string;
  attachedVms: number;
}

export interface Task {
  id: string;
  type: string;
  target: string;
  state: TaskState;
  progress: number;
  startedAt: string;
  completedAt: string | null;
  duration: string;
  user: string;
}

export interface Alert {
  id: string;
  severity: AlertSeverity;
  title: string;
  source: string;
  message: string;
  createdAt: string;
  acknowledged: boolean;
}

export interface MetricPoint {
  timestamp: string;
  cpu: number;
  memory: number;
  disk: number;
  network: number;
}

export interface User {
  id: string;
  username: string;
  name: string;
  email: string;
  role: string;
  lastLogin: string;
  mfaEnabled: boolean;
}

export interface ApiResponse<T> {
  data: T[];
  total?: number;
  page?: number;
  pageSize?: number;
  demo?: boolean;
}

export interface Template {
  id: string;
  name: string;
  description: string;
  os: string;
  osFamily: "linux" | "windows" | "bsd";
  version: string;
  sizeGiB: number;
  vcpus: number;
  memoryMiB: number;
  diskGiB: number;
  format: "qcow2" | "raw" | "vmdk";
  state: "ready" | "syncing" | "error";
  updatedAt: string;
  instances: number;
}

export interface Snapshot {
  id: string;
  name: string;
  vmId: string;
  vmName: string;
  description: string;
  state: "ready" | "creating" | "error" | "deleting";
  sizeGiB: number;
  createdAt: string;
  createdBy: string;
  memoryIncluded: boolean;
}

export type MigrationState = "pending" | "running" | "completed" | "failed" | "cancelled";

export interface Migration {
  id: string;
  vmName: string;
  sourceHost: string;
  targetHost: string;
  state: MigrationState;
  progress: number;
  mode: "live" | "cold";
  startedAt: string;
  eta: string;
  transferredGiB: number;
  totalGiB: number;
}

export interface HaPolicy {
  id: string;
  cluster: string;
  enabled: boolean;
  restartPolicy: "always" | "never" | "on-failure";
  quorum: boolean;
  status: "armed" | "standby" | "disabled";
  lastFailover: string | null;
  nodePriority: number;
}

export interface HaNodePriority {
  id: string;
  node: string;
  cluster: string;
  priority: number;
  state: NodeState;
  failoverReady: boolean;
}

export interface Backup {
  id: string;
  name: string;
  target: string;
  type: "full" | "incremental" | "snapshot";
  state: "completed" | "running" | "failed" | "scheduled";
  sizeGiB: number;
  startedAt: string;
  duration: string;
  location: string;
  retentionDays: number;
}

export interface AuditEvent {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  target: string;
  category: "auth" | "vm" | "config" | "security" | "storage" | "network";
  severity: "info" | "warning" | "critical";
  result: "success" | "failure";
  ipAddress: string;
}

export interface ApiKey {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  createdAt: string;
  lastUsed: string | null;
  expiresAt: string | null;
  active: boolean;
  createdBy: string;
}

export interface ApiEndpoint {
  id: string;
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  path: string;
  description: string;
  auth: string;
  version: string;
}

export interface MonitoringEvent {
  id: string;
  timestamp: string;
  title: string;
  description: string;
  severity: AlertSeverity;
  source: string;
}

export interface HypervisorVersion {
  id: string;
  version: string;
  codename: string;
  state: "latest" | "stable" | "beta" | "deprecated";
  releasedAt: string;
  sizeMiB: number;
  sizeGiB: number;
  checksum: string;
  checksumType: "sha256" | "sha1" | "md5";
  downloadUrl: string;
  changelog: string[];
  requires: string[];
}

export interface DashboardMetrics {
  totalVms: number;
  runningVms: number;
  stoppedVms: number;
  totalNodes: number;
  onlineNodes: number;
  offlineNodes: number;
  cpuUtilPct: number;
  memUtilPct: number;
  storageProvisionedGiB: number;
  storageAvailableGiB: number;
  clusterHealth: ClusterState;
  activeAlerts: number;
  criticalAlerts: number;
  warningAlerts: number;
  demo?: boolean;
}