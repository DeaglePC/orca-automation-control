// Shared protocol & snapshot types for Automation Control plugin.

export type DataSource = 'cli-enriched' | 'host-api'

export type AutomationKind = 'recurring' | 'once'

export type EnvironmentKind = 'local' | 'remote' | 'wsl'

export type EnvironmentStatus = 'online' | 'offline' | 'error'

export type RunStatus =
  | 'completed'
  | 'dispatched'
  | 'running'
  | 'queued'
  | 'failed'
  | 'dispatch_failed'
  | 'error'
  | 'cancelled'
  | 'skipped'
  | string

export type EnvironmentSummary = {
  id: string
  name: string
  kind: EnvironmentKind
  platform: string | null
  status: EnvironmentStatus
  error?: string
  enabledCount: number
  totalCount: number
  todayTriggerCount: number
  liveRunningCount: number
}

export type HourTrigger = {
  hour: number
  minute: number
  timeLabel: string
  automationId: string
  name: string
  bot: string
  kind: AutomationKind
  environmentId: string
  environmentName: string
  targetHost: string | null
}

export type HourBucket = {
  hour: number
  count: number
  sameMinuteCollision: boolean
  triggers: HourTrigger[]
}

export type AutomationItem = {
  id: string
  name: string
  bot: string
  botId: string | null
  agent: string | null
  environmentId: string
  environmentName: string
  targetHost: string | null
  targetType: string | null
  enabled: boolean
  kind: AutomationKind
  schedule: string | null
  scheduleHuman: string
  timezone: string
  nextTs: number | null
  nextLabel: string
  todayCount: number
  lastRunStatus: RunStatus | null
  lastRunAt: number | null
  recentRuns: RunStatus[]
}

export type BotGroup = {
  key: string
  bot: string
  environmentId: string
  environmentName: string
  automationCount: number
  todayTriggerCount: number
  liveRunningCount: number
  recentRunStatuses: RunStatus[]
  automations: AutomationItem[]
}

export type RunRecord = {
  id: string
  automationId: string
  automationName: string
  bot: string
  environmentId: string
  environmentName: string
  runNumber: number | null
  status: RunStatus
  trigger: string | null
  scheduledFor: number | null
  startedAt: number | null
  timeLabel: string
  error: string | null
  outputPreview: string | null
}

export type SnapshotSummary = {
  enabledCount: number
  totalCount: number
  pausedCount: number
  onceCount: number
  liveRunningCount: number
  todayTriggerCount: number
  peakHour: number
  peakHourCount: number
  recentFailedCount: number
}

export type SnapshotData = {
  fetchedAt: number
  timezone: string
  source: DataSource
  fallbackReason?: string
  remoteDiscoveryEnabled: boolean
  environments: EnvironmentSummary[]
  summary: SnapshotSummary
  hourBuckets: HourBucket[]
  upcoming: AutomationItem[]
  onceQueue: AutomationItem[]
  botGroups: BotGroup[]
  paused: AutomationItem[]
  recentRuns: RunRecord[]
}

export type SnapshotRequestInput = {
  force?: boolean
  locale?: string
}

export type RunNowInput = {
  automationId: string
  environmentId?: string
  locale?: string
}

export type RunNowOutput = {
  ok: boolean
  message: string
  runId?: string
  error?: string
}

declare module 'orca' {
  interface PluginRequests {
    snapshot: { input: SnapshotRequestInput; output: SnapshotData }
    runNow: { input: RunNowInput; output: RunNowOutput }
  }
  interface PluginPanelEvents {
    'snapshot.updated': SnapshotData
  }
}
