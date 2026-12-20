// Data normalization & snapshot builder for both CLI-enriched and Host API fallback paths.

import { SCHEDULE_STRINGS, type SupportedLocale, normalizeLocale } from './i18n.ts'
import type {
  AutomationItem,
  AutomationKind,
  BotGroup,
  DataSource,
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
}

export interface CliBotRaw {
  id: string
  name: string
  agent?: string | null
  paused?: boolean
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
  schedule?: string | null
  timezone?: string | null
  enabled: boolean
  nextRunAt?: number | null
  lastRunAt?: number | null
}

export interface BuildSnapshotInput {
  automations: CliAutomationRaw[]
  bots?: CliBotRaw[]
  runs?: CliRunRaw[]
  source: DataSource
  fallbackReason?: string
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
  } else if (output && typeof output === 'object' && typeof output.content === 'string') {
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

export function normalizeHostApiAutomations(
  hostAutomations: readonly HostApiAutomationRaw[]
): CliAutomationRaw[] {
  return hostAutomations.map((a) => ({
    id: a.id,
    name: a.name,
    agent: a.agent ?? null,
    agentId: a.agent ?? null,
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

export function buildSnapshot(input: BuildSnapshotInput): SnapshotData {
  const nowMs = input.nowMs ?? Date.now()
  const locale = normalizeLocale(input.locale)
  const inferredTz =
    input.timezone ??
    input.automations.find((a) => a.timezone && a.timezone.trim())?.timezone ??
    DEFAULT_TIMEZONE
  const timezone = resolveTimeZone(inferredTz, DEFAULT_TIMEZONE)

  const botNameById = new Map<string, string>()
  for (const b of input.bots ?? []) {
    if (b.id && b.name) botNameById.set(b.id, b.name)
  }

  // Sort runs newest-first
  const sortedRuns = [...(input.runs ?? [])].sort((a, b) => {
    const ta = a.startedAt ?? a.createdAt ?? a.scheduledFor ?? 0
    const tb = b.startedAt ?? b.createdAt ?? b.scheduledFor ?? 0
    return tb - ta
  })

  const runsByAutoId = new Map<string, CliRunRaw[]>()
  for (const run of sortedRuns) {
    if (!run.automationId) continue
    let list = runsByAutoId.get(run.automationId)
    if (!list) {
      list = []
      runsByAutoId.set(run.automationId, list)
    }
    list.push(run)
  }

  // Build 24h buckets
  const bucketTriggers: HourTrigger[][] = Array.from({ length: 24 }, () => [])
  const items: AutomationItem[] = []
  const itemById = new Map<string, AutomationItem>()

  for (const raw of input.automations) {
    const kind: AutomationKind =
      raw.once && typeof raw.once.by === 'number' && Number.isFinite(raw.once.by)
        ? 'once'
        : 'recurring'
    const autoTz = resolveTimeZone(raw.timezone, timezone)
    const { bot, botId } = resolveAutomationBot(raw, botNameById, input.source)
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

    items.push(item)
    itemById.set(item.id, item)

    for (const slot of todaySlots) {
      bucketTriggers[slot.hour].push({
        hour: slot.hour,
        minute: slot.minute,
        timeLabel: formatTimeHm(slot.hour, slot.minute),
        automationId: item.id,
        name: item.name,
        bot: item.bot,
        kind: item.kind
      })
    }
  }

  let todayTriggerCount = 0
  const hourBuckets: HourBucket[] = bucketTriggers.map((triggers, hour) => {
    triggers.sort((a, b) => a.minute - b.minute || a.bot.localeCompare(b.bot) || a.name.localeCompare(b.name))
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

  const enabledItems = items.filter((a) => a.enabled)
  const paused = items
    .filter((a) => !a.enabled)
    .sort((a, b) => a.bot.localeCompare(b.bot) || a.name.localeCompare(b.name))

  const upcoming = enabledItems
    .filter((a) => a.nextTs !== null)
    .sort((a, b) => (a.nextTs as number) - (b.nextTs as number) || a.name.localeCompare(b.name))

  const onceQueue = enabledItems
    .filter((a) => a.kind === 'once')
    .sort((a, b) => (a.nextTs ?? Number.MAX_SAFE_INTEGER) - (b.nextTs ?? Number.MAX_SAFE_INTEGER))

  // Count currently live/dispatched automations (active latest run)
  const liveRunningCount = enabledItems.filter((a) => isActiveRunStatus(a.lastRunStatus)).length

  // Group enabled automations by Bot
  const botMap = new Map<string, AutomationItem[]>()
  for (const item of enabledItems) {
    let arr = botMap.get(item.bot)
    if (!arr) {
      arr = []
      botMap.set(item.bot, arr)
    }
    arr.push(item)
  }

  const botGroups: BotGroup[] = [...botMap.entries()]
    .map(([bot, automations]) => {
      automations.sort((a, b) => b.todayCount - a.todayCount || (a.nextTs ?? Infinity) - (b.nextTs ?? Infinity))
      const botAutoIds = new Set(automations.map((a) => a.id))
      const botRuns = sortedRuns.filter((r) => botAutoIds.has(r.automationId)).slice(0, 6)
      const todaySum = automations.reduce((sum, a) => sum + a.todayCount, 0)
      const liveSum = automations.filter((a) => isActiveRunStatus(a.lastRunStatus)).length
      return {
        bot,
        automationCount: automations.length,
        todayTriggerCount: todaySum,
        liveRunningCount: liveSum,
        recentRunStatuses: botRuns.map((r) => r.status),
        automations
      }
    })
    .sort(
      (a, b) =>
        b.todayTriggerCount - a.todayTriggerCount ||
        b.automationCount - a.automationCount ||
        a.bot.localeCompare(b.bot)
    )

  const recentRuns: RunRecord[] = sortedRuns.slice(0, 20).map((run) => {
    const auto = itemById.get(run.automationId)
    const ts = run.startedAt ?? run.createdAt ?? run.scheduledFor ?? null
    return {
      id: run.id,
      automationId: run.automationId,
      automationName: auto?.name ?? run.title ?? run.automationId,
      bot: auto?.bot ?? 'Workspace',
      runNumber: typeof run.runNumber === 'number' ? run.runNumber : null,
      status: run.status,
      trigger: run.trigger ?? null,
      scheduledFor: run.scheduledFor ?? null,
      startedAt: ts,
      timeLabel: formatMonthDayTime(ts, timezone),
      error: extractErrorText(run.error),
      outputPreview: extractOutputPreview(run.outputSnapshot)
    }
  })

  const recentFailedCount = recentRuns.filter((r) => isFailedRunStatus(r.status)).length

  return {
    fetchedAt: nowMs,
    timezone,
    source: input.source,
    ...(input.fallbackReason ? { fallbackReason: input.fallbackReason } : {}),
    summary: {
      enabledCount: enabledItems.length,
      totalCount: items.length,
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
