// Automation Control worker: local Orca CLI enrichment with graceful Host API fallback.
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import type { JsonValue } from 'orca/host'
import type { OrcaWorkerApi } from 'orca/worker'
import { WORKER_MESSAGES, type SupportedLocale, normalizeLocale } from './i18n.ts'
import type { RunNowInput, RunNowOutput, SnapshotData } from './protocol.ts'
import {
  type CliAutomationRaw,
  type CliBotRaw,
  type CliRunRaw,
  type HostApiAutomationRaw,
  buildSnapshot,
  normalizeHostApiAutomations
} from './snapshot.ts'

const CLI_TIMEOUT_MS = 8_000
const RUN_NOW_TIMEOUT_MS = 15_000
const MAX_CLI_BUFFER = 12 * 1024 * 1024
const LAST_SNAPSHOT_KEY = 'lastSnapshot'

const SAFE_AUTOMATION_ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9_-]{3,127}$/

const FALLBACK_ORCA_PATHS = [
  '/usr/local/bin/orca',
  '/opt/homebrew/bin/orca',
  '/Applications/Orca.app/Contents/Resources/cli/orca'
]

export function resolveOrcaBinary(): string {
  const fromEnv = process.env.ORCA_CLI_COMMAND?.trim()
  if (fromEnv) return fromEnv
  for (const candidate of FALLBACK_ORCA_PATHS) {
    if (existsSync(candidate)) return candidate
  }
  return 'orca'
}

export function isValidAutomationId(id: unknown): id is string {
  return typeof id === 'string' && SAFE_AUTOMATION_ID_RE.test(id)
}

function execOrcaJson(
  args: readonly string[],
  timeoutMs = CLI_TIMEOUT_MS,
  signal?: AbortSignal
): Promise<unknown> {
  const binary = resolveOrcaBinary()
  return new Promise((resolve, reject) => {
    execFile(
      binary,
      args,
      {
        timeout: timeoutMs,
        maxBuffer: MAX_CLI_BUFFER,
        encoding: 'utf8',
        shell: false,
        signal
      },
      (error, stdout, stderr) => {
        if (error) {
          const detail = (stderr || stdout || error.message || 'CLI execution failed').trim()
          reject(new Error(detail.slice(0, 240)))
          return
        }
        try {
          const parsed = JSON.parse(stdout)
          if (parsed && typeof parsed === 'object' && 'ok' in parsed && parsed.ok === false) {
            const errObj = (parsed as { error?: { message?: string; code?: string } }).error
            reject(new Error(errObj?.message || errObj?.code || 'Orca CLI returned ok=false'))
            return
          }
          resolve(parsed)
        } catch {
          reject(new Error('Invalid JSON returned by Orca CLI'))
        }
      }
    )
  })
}

function unwrapArray<T>(payload: unknown, key: string): T[] {
  if (Array.isArray(payload)) return payload as T[]
  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>
    if (Array.isArray(obj[key])) return obj[key] as T[]
    if (obj.result && typeof obj.result === 'object') {
      const res = obj.result as Record<string, unknown>
      if (Array.isArray(res[key])) return res[key] as T[]
    }
  }
  return []
}

async function resolveWorkerLocale(
  orca: OrcaWorkerApi,
  requested?: string
): Promise<SupportedLocale> {
  if (requested && requested !== 'auto') {
    return normalizeLocale(requested)
  }
  try {
    const setting = await orca.settings.get('language')
    if (typeof setting === 'string' && setting && setting !== 'auto') {
      return normalizeLocale(setting)
    }
  } catch {
    // Ignore settings lookup errors and fall back to English
  }
  return 'en'
}

async function fetchViaCli(locale: SupportedLocale, signal?: AbortSignal): Promise<SnapshotData> {
  const [autosRes, botsRes, runsRes] = await Promise.allSettled([
    execOrcaJson(['automations', 'list', '--json'], CLI_TIMEOUT_MS, signal),
    execOrcaJson(['bot', 'list', '--json'], CLI_TIMEOUT_MS, signal),
    execOrcaJson(['automations', 'runs', '--limit', '100', '--json'], CLI_TIMEOUT_MS, signal)
  ])

  if (autosRes.status === 'rejected') {
    throw autosRes.reason instanceof Error ? autosRes.reason : new Error(String(autosRes.reason))
  }

  const automations = unwrapArray<CliAutomationRaw>(autosRes.value, 'automations')
  const bots =
    botsRes.status === 'fulfilled' ? unwrapArray<CliBotRaw>(botsRes.value, 'bots') : []
  const runs =
    runsRes.status === 'fulfilled' ? unwrapArray<CliRunRaw>(runsRes.value, 'runs') : []

  return buildSnapshot({
    automations,
    bots,
    runs,
    source: 'cli-enriched',
    nowMs: Date.now(),
    locale
  })
}

async function fetchViaHostApi(
  orca: OrcaWorkerApi,
  fallbackReason: string,
  locale: SupportedLocale,
  signal?: AbortSignal
): Promise<SnapshotData> {
  const res = await orca.host.call('automation.list', {}, signal ? { signal } : undefined)
  const rawList = (res?.automations ?? []) as HostApiAutomationRaw[]
  const automations = normalizeHostApiAutomations(rawList)
  return buildSnapshot({
    automations,
    bots: [],
    runs: [],
    source: 'host-api',
    fallbackReason,
    nowMs: Date.now(),
    locale
  })
}

async function collectSnapshot(
  orca: OrcaWorkerApi,
  locale: SupportedLocale,
  signal?: AbortSignal
): Promise<SnapshotData> {
  let snapshot: SnapshotData
  try {
    snapshot = await fetchViaCli(locale, signal)
  } catch (cliError) {
    const reason = cliError instanceof Error ? cliError.message : String(cliError)
    orca.log(`CLI enrichment unavailable, falling back to Host API: ${reason}`)
    snapshot = await fetchViaHostApi(orca, reason, locale, signal)
  }

  // Persist a compact cache so the panel can paint immediately on next cold open.
  try {
    await orca.storage.set(LAST_SNAPSHOT_KEY, snapshot as unknown as JsonValue)
  } catch {
    // Non-fatal: storage might be unavailable or over quota
  }

  return snapshot
}

async function executeRunNow(
  input: RunNowInput,
  locale: SupportedLocale,
  signal?: AbortSignal
): Promise<RunNowOutput> {
  const msg = WORKER_MESSAGES[locale]
  if (!input || !isValidAutomationId(input.automationId)) {
    return {
      ok: false,
      message: msg.invalidAutomationId,
      error: 'invalid_automation_id'
    }
  }

  try {
    const payload = await execOrcaJson(
      ['automations', 'run', input.automationId, '--json'],
      RUN_NOW_TIMEOUT_MS,
      signal
    )
    let runId: string | undefined
    if (payload && typeof payload === 'object') {
      const res = (payload as { result?: Record<string, unknown> }).result
      if (res && typeof res.runId === 'string') runId = res.runId
      else if (res && res.run && typeof (res.run as Record<string, unknown>).id === 'string') {
        runId = (res.run as Record<string, unknown>).id as string
      }
    }
    return {
      ok: true,
      message: msg.triggered(runId),
      ...(runId ? { runId } : {})
    }
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err)
    return {
      ok: false,
      message: msg.triggerFailed(detail),
      error: detail
    }
  }
}

export default function activate(orca: OrcaWorkerApi): void {
  orca.panels.handle('snapshot', async (input, { signal }) => {
    const locale = await resolveWorkerLocale(orca, input?.locale)
    return collectSnapshot(orca, locale, signal)
  })

  orca.panels.handle('runNow', async (input, { signal }) => {
    const locale = await resolveWorkerLocale(orca, input?.locale)
    const result = await executeRunNow(input, locale, signal)
    orca.log(`runNow ${input?.automationId ?? 'unknown'}: ${result.ok ? 'ok' : result.error}`)
    return result
  })

  orca.commands.register('automation-control.refresh', async () => {
    const locale = await resolveWorkerLocale(orca)
    const snapshot = await collectSnapshot(orca, locale)
    orca.panels.post('snapshot.updated', snapshot)
    const { enabledCount, totalCount, todayTriggerCount } = snapshot.summary
    return WORKER_MESSAGES[locale].refreshed(
      enabledCount,
      totalCount,
      todayTriggerCount,
      snapshot.source
    )
  })
}
