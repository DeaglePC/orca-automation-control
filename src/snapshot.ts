// Data normalization & multi-environment snapshot builder for both CLI-enriched and Host API fallback paths.

import { SCHEDULE_STRINGS, type SupportedLocale, normalizeLocale } from './i18n.ts'
import type {
  AutomationItem,
  AutomationKind,
  BotGroup,
  DataSource,
  EnvironmentKind,
  EnvironmentStatus,
  EnvironmentSummary,
  HourBucket,
  HourTrigger,
  RunRecord,
  RunStatus,
  SnapshotData
} from './protocol.ts'
import {
  DEFAULT_TIMEZONE,
  computeNextRunTs,
  formatHumanSchedule,
  formatMonthDayTime,
  formatTimeHm,
  getTodayTriggers,
  getZonedParts,
  resolveTimeZone
} from './schedule.ts'

export interface CliAutomationRaw {
  id: string
  name: string
  agentId?: string | null
  agent?: string | null
  bot?: { botId?: string | null; runsIn?: string; resultsTo?: string } | null
  once?: { by?: number | null } | null
  rrule?: string | null
  schedule?: string | null
  dtstart?: number | string | null
  timezone?: string | null
  enabled: boolean
  nextRunAt?: number | null
  lastRunAt?: number | null
  hostId?: string | null
  executionTargetType?: string | null
  executionTargetId?: string | null
}

export interface CliBotRaw {
  id: string
  name: string
  agent?: string | null
  paused?: boolean
}

export interface CliHostRaw {
  id?: string | null
  name?: string | null
  kind?: string | null
  selector?: string | null
  machineName?: string | null
  platform?: string | null
  sshHost?: string | null
  alias?: string | null
  distro?: string | null
}

export interface CliRunRaw {
  id: string
  automationId: string
  runNumber?: number | null
  title?: string | null
  scheduledFor?: number | null
  status: string
  trigger?: string | null
  startedAt?: number | null
  createdAt?: number | null
  error?: string | { message?: string } | null
  outputSnapshot?: { format?: string; content?: string } | string | null
}

export interface HostApiAutomationRaw {
  id: string
  name: string
  agent?: string | null
  hostId?: string | null
  schedule?: string | null
  timezone?: string | null
  enabled: boolean
  nextRunAt?: number | null
  lastRunAt?: number | null
}

export interface EnvironmentRawInput {
  id: string
  name: string
  kind: EnvironmentKind
  platform?: string | null
  status: EnvironmentStatus
  error?: string
  automations: CliAutomationRaw[]
  bots?: CliBotRaw[]
  runs?: CliRunRaw[]
  hosts?: CliHostRaw[]
}

export interface BuildMultiEnvironmentSnapshotInput {
  environments: EnvironmentRawInput[]
  source: DataSource
  fallbackReason?: string
  remoteDiscoveryEnabled?: boolean
  nowMs?: number
  timezone?: string
  locale?: SupportedLocale | string
}

export interface BuildSnapshotInput {
  automations: CliAutomationRaw[]
  bots?: CliBotRaw[]
  runs?: CliRunRaw[]
  hosts?: CliHostRaw[]
  environmentId?: string
  environmentName?: string
  platform?: string | null
  source: DataSource
  fallbackReason?: string
  remoteDiscoveryEnabled?: boolean
  nowMs?: number
  timezone?: string
  locale?: SupportedLocale | string
}

const ACTIVE_RUN_STATUSES = new Set(['dispatched', 'running', 'queued'])
const FAILED_RUN_STATUSES = new Set(['failed', 'dispatch_failed', 'error', 'errored', 'timeout'])

export function isActiveRunStatus(status: string | null | undefined): boolean {
  if (!status) return false
  return ACTIVE_RUN_STATUSES.has(status.toLowerCase())
}

export function isFailedRunStatus(status: string | null | undefined): boolean {
  if (!status) return false
  return FAILED_RUN_STATUSES.has(status.toLowerCase())
}

function extractErrorText(error: CliRunRaw['error']): string | null {
  if (!error) return null
  if (typeof error === 'string') return error.trim() || null
  if (typeof error === 'object' && typeof error.message === 'string') {
    return error.message.trim() || null
  }
  return null
}

function extractOutputPreview(output: CliRunRaw['outputSnapshot']): string | null {
  let raw = ''
  if (typeof output === 'string') {
    raw = output
  } else if (output && typeof output.content === 'string') {
    raw = output.content
  }
  if (!raw) return null
  const cleaned = raw
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[#*`>_~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!cleaned) return null
  return cleaned.length > 120 ? `${cleaned.slice(0, 119)}…` : cleaned
}

function resolveAutomationBot(
  raw: CliAutomationRaw,
  botNameById: Map<string, string>,
  source: DataSource
): { bot: string; botId: string | null } {
  const botId = raw.bot?.botId ?? null
  if (botId) {
    const found = botNameById.get(botId)
    if (found) return { bot: found, botId }
    return { bot: `bot:${botId.slice(0, 6)}`, botId }
  }
  if (source === 'host-api') {
    return { bot: raw.agent?.trim() || 'Workspace', botId: null }
  }
  return { bot: 'Workspace', botId: null }
}

function resolveExecutionTarget(
  raw: CliAutomationRaw,
  hostNameById: Map<string, string>
): { targetHost: string | null; targetType: string | null } {
  const rawType = raw.executionTargetType?.trim().toLowerCase() || null
  const rawTargetId = (raw.executionTargetId ?? raw.hostId ?? '').trim()

  if (!rawTargetId || rawTargetId.toLowerCase() === 'local') {
    if (rawType && rawType !== 'local') {
      return { targetHost: rawType, targetType: rawType }
    }
    return { targetHost: null, targetType: rawType || 'local' }
  }

  const friendly = hostNameById.get(rawTargetId) || rawTargetId
  const inferredType =
    rawType ||
    (rawTargetId.toLowerCase().startsWith('ssh:')
      ? 'ssh'
      : rawTargetId.toLowerCase().includes('wsl')
        ? 'wsl'
        : 'ssh')

  return {
    targetHost: friendly,
    targetType: inferredType
  }
}

export function normalizeHostApiAutomations(
  hostAutomations: readonly HostApiAutomationRaw[]
): CliAutomationRaw[] {
  return hostAutomations.map((a) => ({
    id: a.id,
    name: a.name,
    agent: a.agent ?? null,
    agentId: a.agent ?? null,
    hostId: a.hostId ?? null,
    executionTargetId: a.hostId ?? null,
    executionTargetType: a.hostId && a.hostId !== 'local' ? 'ssh' : 'local',
    bot: null,
    once: null,
    rrule: a.schedule ?? null,
    schedule: a.schedule ?? null,
    timezone: a.timezone ?? DEFAULT_TIMEZONE,
    enabled: Boolean(a.enabled),
    nextRunAt: typeof a.nextRunAt === 'number' ? a.nextRunAt : null,
    lastRunAt: typeof a.lastRunAt === 'number' ? a.lastRunAt : null
  }))
}

export function buildMultiEnvironmentSnapshot(
  input: BuildMultiEnvironmentSnapshotInput
): SnapshotData {
  const nowMs = input.nowMs ?? Date.now()
  const locale = normalizeLocale(input.locale)
  const envs =
    input.environments.length > 0
      ? input.environments
      : [
          {
            id: 'local',
            name: 'Local',
            kind: 'local' as const,
            platform: null,
            status: 'online' as const,
            automations: []
          }
        ]

  let inferredTz = input.timezone
  if (!inferredTz) {
    outer: for (const env of envs) {
      for (const a of env.automations) {
        if (a.timezone && a.timezone.trim()) {
          inferredTz = a.timezone
          break outer
        }
      }
    }
  }
  const timezone = resolveTimeZone(inferredTz, DEFAULT_TIMEZONE)

  const bucketTriggers: HourTrigger[][] = Array.from({ length: 24 }, () => [])
  const allItems: AutomationItem[] = []
  const allRecentRuns: Array<RunRecord & { _sortTs: number }> = []
  const envSummaries: EnvironmentSummary[] = []
  const botGroups: BotGroup[] = []

  for (const env of envs) {
    const envId = env.id || 'local'
    const envName = env.name || (envId === 'local' ? 'Local' : envId)

    const botNameById = new Map<string, string>()
    for (const b of env.bots ?? []) {
      if (b.id && b.name) botNameById.set(b.id, b.name)
    }

    const hostNameById = new Map<string, string>()
    for (const h of env.hosts ?? []) {
      const id = h.id?.trim()
      if (!id || id === 'local') continue
      const label =
        h.name?.trim() ||
        h.alias?.trim() ||
        h.machineName?.trim() ||
        h.sshHost?.trim() ||
        h.distro?.trim() ||
        id
      hostNameById.set(id, label)
      if (h.selector?.trim()) hostNameById.set(h.selector.trim(), label)
    }

    const sortedEnvRuns = [...(env.runs ?? [])].sort((a, b) => {
      const ta = a.startedAt ?? a.createdAt ?? a.scheduledFor ?? 0
      const tb = b.startedAt ?? b.createdAt ?? b.scheduledFor ?? 0
      return tb - ta
    })

    const runsByAutoId = new Map<string, CliRunRaw[]>()
    for (const run of sortedEnvRuns) {
      if (!run.automationId) continue
      let list = runsByAutoId.get(run.automationId)
      if (!list) {
        list = []
        runsByAutoId.set(run.automationId, list)
      }
      list.push(run)
    }

    const envItems: AutomationItem[] = []
    const itemById = new Map<string, AutomationItem>()
    let envTodayTriggers = 0

    for (const raw of env.automations) {
      const kind: AutomationKind =
        raw.once && typeof raw.once.by === 'number' && Number.isFinite(raw.once.by)
          ? 'once'
          : 'recurring'
      const autoTz = resolveTimeZone(raw.timezone, timezone)
      const { bot, botId } = resolveAutomationBot(raw, botNameById, input.source)
      const { targetHost, targetType } = resolveExecutionTarget(raw, hostNameById)
      const scheduleExpr = (raw.rrule ?? raw.schedule ?? null) || null

      const scheduleInput = {
        enabled: raw.enabled,
        kind,
        rrule: scheduleExpr,
        once: raw.once ?? null,
        dtstart: raw.dtstart ?? null,
        nextRunAt: raw.nextRunAt ?? null,
        timezone: autoTz
      }

      const todaySlots = raw.enabled ? getTodayTriggers(scheduleInput, nowMs, timezone) : []
      const nextTs = computeNextRunTs(scheduleInput, nowMs, timezone)
      const nextLabel = formatMonthDayTime(nextTs, timezone)
      const scheduleHuman = formatHumanSchedule(scheduleInput, timezone, locale)

      const autoRuns = runsByAutoId.get(raw.id) ?? []
      const recentRunStatuses: RunStatus[] = autoRuns.slice(0, 8).map((r) => r.status)
      const latestRun = autoRuns[0] ?? null
      const lastRunAt =
        latestRun?.startedAt ??
        latestRun?.createdAt ??
        latestRun?.scheduledFor ??
        raw.lastRunAt ??
        null

      const item: AutomationItem = {
        id: raw.id,
        name: raw.name || SCHEDULE_STRINGS[locale].untitled,
        bot,
        botId,
        agent: raw.agentId ?? raw.agent ?? null,
        environmentId: envId,
        environmentName: envName,
        targetHost,
        targetType,
        enabled: Boolean(raw.enabled),
        kind,
        schedule: scheduleExpr,
        scheduleHuman,
        timezone: autoTz,
        nextTs,
        nextLabel,
        todayCount: todaySlots.length,
        lastRunStatus: latestRun ? latestRun.status : null,
        lastRunAt,
        recentRuns: recentRunStatuses
      }

      envItems.push(item)
      allItems.push(item)
      itemById.set(item.id, item)
      envTodayTriggers += todaySlots.length

      for (const slot of todaySlots) {
        bucketTriggers[slot.hour].push({
          hour: slot.hour,
          minute: slot.minute,
          timeLabel: formatTimeHm(slot.hour, slot.minute),
          automationId: item.id,
          name: item.name,
          bot: item.bot,
          kind: item.kind,
          environmentId: envId,
          environmentName: envName,
          targetHost
        })
      }
    }

    const enabledEnvItems = envItems.filter((a) => a.enabled)
    const envLiveCount = enabledEnvItems.filter((a) => isActiveRunStatus(a.lastRunStatus)).length

    envSummaries.push({
      id: envId,
      name: envName,
      kind: env.kind,
      platform: env.platform ?? null,
      status: env.status,
      ...(env.error ? { error: env.error } : {}),
      enabledCount: enabledEnvItems.length,
      totalCount: envItems.length,
      todayTriggerCount: envTodayTriggers,
      liveRunningCount: envLiveCount
    })

    // Group enabled automations by (environment, bot)
    const botMap = new Map<string, AutomationItem[]>()
    for (const item of enabledEnvItems) {
      let arr = botMap.get(item.bot)
      if (!arr) {
        arr = []
        botMap.set(item.bot, arr)
      }
      arr.push(item)
    }

    for (const [bot, automations] of botMap.entries()) {
      automations.sort(
        (a, b) => b.todayCount - a.todayCount || (a.nextTs ?? Infinity) - (b.nextTs ?? Infinity)
      )
      const botAutoIds = new Set(automations.map((a) => a.id))
      const botRuns = sortedEnvRuns.filter((r) => botAutoIds.has(r.automationId)).slice(0, 6)
      const todaySum = automations.reduce((sum, a) => sum + a.todayCount, 0)
      const liveSum = automations.filter((a) => isActiveRunStatus(a.lastRunStatus)).length
      botGroups.push({
        key: `${envId}:${bot}`,
        bot,
        environmentId: envId,
        environmentName: envName,
        automationCount: automations.length,
        todayTriggerCount: todaySum,
        liveRunningCount: liveSum,
        recentRunStatuses: botRuns.map((r) => r.status),
        automations
      })
    }

    for (const run of sortedEnvRuns.slice(0, 25)) {
      const auto = itemById.get(run.automationId)
      const ts = run.startedAt ?? run.createdAt ?? run.scheduledFor ?? null
      allRecentRuns.push({
        id: run.id,
        automationId: run.automationId,
        automationName: auto?.name ?? run.title ?? run.automationId,
        bot: auto?.bot ?? 'Workspace',
        environmentId: envId,
        environmentName: envName,
        runNumber: typeof run.runNumber === 'number' ? run.runNumber : null,
        status: run.status,
        trigger: run.trigger ?? null,
        scheduledFor: run.scheduledFor ?? null,
        startedAt: ts,
        timeLabel: formatMonthDayTime(ts, timezone),
        error: extractErrorText(run.error),
        outputPreview: extractOutputPreview(run.outputSnapshot),
        _sortTs: ts ?? 0
      })
    }
  }

  let todayTriggerCount = 0
  const hourBuckets: HourBucket[] = bucketTriggers.map((triggers, hour) => {
    triggers.sort(
      (a, b) =>
        a.minute - b.minute ||
        a.environmentName.localeCompare(b.environmentName) ||
        a.bot.localeCompare(b.bot) ||
        a.name.localeCompare(b.name)
    )
    todayTriggerCount += triggers.length
    const minuteCounts = new Map<number, number>()
    let sameMinuteCollision = false
    for (const t of triggers) {
      const next = (minuteCounts.get(t.minute) ?? 0) + 1
      minuteCounts.set(t.minute, next)
      if (next >= 2) sameMinuteCollision = true
    }
    return {
      hour,
      count: triggers.length,
      sameMinuteCollision,
      triggers
    }
  })

  const currentHour = getZonedParts(nowMs, timezone).hour
  let peakHour = currentHour
  let peakHourCount = 0
  for (const bucket of hourBuckets) {
    if (bucket.count > peakHourCount) {
      peakHourCount = bucket.count
      peakHour = bucket.hour
    }
  }

  const enabledItems = allItems.filter((a) => a.enabled)
  const paused = allItems
    .filter((a) => !a.enabled)
    .sort(
      (a, b) =>
        a.environmentName.localeCompare(b.environmentName) ||
        a.bot.localeCompare(b.bot) ||
        a.name.localeCompare(b.name)
    )

  const upcoming = enabledItems
    .filter((a) => a.nextTs !== null)
    .sort((a, b) => (a.nextTs as number) - (b.nextTs as number) || a.name.localeCompare(b.name))

  const onceQueue = enabledItems
    .filter((a) => a.kind === 'once')
    .sort((a, b) => (a.nextTs ?? Number.MAX_SAFE_INTEGER) - (b.nextTs ?? Number.MAX_SAFE_INTEGER))

  const liveRunningCount = enabledItems.filter((a) => isActiveRunStatus(a.lastRunStatus)).length

  botGroups.sort(
    (a, b) =>
      b.todayTriggerCount - a.todayTriggerCount ||
      b.automationCount - a.automationCount ||
      a.bot.localeCompare(b.bot) ||
      a.environmentName.localeCompare(b.environmentName)
  )

  allRecentRuns.sort((a, b) => b._sortTs - a._sortTs)
  const recentRuns: RunRecord[] = allRecentRuns.slice(0, 40).map(({ _sortTs: _ignored, ...rest }) => rest)
  const recentFailedCount = recentRuns.filter((r) => isFailedRunStatus(r.status)).length

  return {
    fetchedAt: nowMs,
    timezone,
    source: input.source,
    ...(input.fallbackReason ? { fallbackReason: input.fallbackReason } : {}),
    remoteDiscoveryEnabled: input.remoteDiscoveryEnabled ?? true,
    environments: envSummaries,
    summary: {
      enabledCount: enabledItems.length,
      totalCount: allItems.length,
      pausedCount: paused.length,
      onceCount: onceQueue.length,
      liveRunningCount,
      todayTriggerCount,
      peakHour,
      peakHourCount,
      recentFailedCount
    },
    hourBuckets,
    upcoming,
    onceQueue,
    botGroups,
    paused,
    recentRuns
  }
}

export function buildSnapshot(input: BuildSnapshotInput): SnapshotData {
  return buildMultiEnvironmentSnapshot({
    environments: [
      {
        id: input.environmentId ?? 'local',
        name: input.environmentName ?? 'Local',
        kind: 'local',
        platform: input.platform ?? null,
        status: 'online',
        automations: input.automations,
        bots: input.bots,
        runs: input.runs,
        hosts: input.hosts
      }
    ],
    source: input.source,
    fallbackReason: input.fallbackReason,
    remoteDiscoveryEnabled: input.remoteDiscoveryEnabled,
    nowMs: input.nowMs,
    timezone: input.timezone,
    locale: input.locale
  })
}
