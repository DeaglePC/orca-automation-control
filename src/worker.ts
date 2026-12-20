// Automation Control worker: local + paired remote Orca environment CLI enrichment
// with graceful Host API fallback.
import { execFile } from 'node:child_process'
import { existsSync, statSync } from 'node:fs'
import path from 'node:path'
import type { JsonValue } from 'orca/host'
import type { OrcaWorkerApi } from 'orca/worker'
import { WORKER_MESSAGES, type SupportedLocale, normalizeLocale } from './i18n.ts'
import type { EnvironmentKind, RunNowInput, RunNowOutput, SnapshotData } from './protocol.ts'
import {
  type CliAutomationRaw,
  type CliBotRaw,
  type CliHostRaw,
  type CliRunRaw,
  type EnvironmentRawInput,
  type HostApiAutomationRaw,
  buildMultiEnvironmentSnapshot,
  normalizeHostApiAutomations
} from './snapshot.ts'

const CLI_TIMEOUT_MS = 8_000
const DEFAULT_REMOTE_TIMEOUT_MS = 8_000
const RUN_NOW_TIMEOUT_MS = 15_000
const MAX_CLI_BUFFER = 12 * 1024 * 1024
const LAST_SNAPSHOT_KEY = 'lastSnapshot'

const SAFE_AUTOMATION_ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9_-]{3,127}$/
const SAFE_ENV_ID_RE = /^(?:relayed-wsl:)?[a-zA-Z0-9][a-zA-Z0-9._:@/-]{0,127}$/

const DARWIN_ORCA_PATHS = [
  '/usr/local/bin/orca',
  '/opt/homebrew/bin/orca',
  '/Applications/Orca.app/Contents/Resources/bin/orca',
  '/Applications/Orca.app/Contents/Resources/cli/orca'
]

const LINUX_ORCA_PATHS = [
  '/usr/local/bin/orca-ide',
  '/usr/local/bin/orca',
  '/opt/homebrew/bin/orca'
]

interface CliEnvironmentRaw {
  id?: string | null
  name?: string | null
  machineName?: string | null
  platform?: string | null
  selector?: string | null
  kind?: string | null
}

interface DiscoveredEnvironment {
  id: string
  name: string
  kind: EnvironmentKind
  platform: string | null
}

interface WorkerSettings {
  includeRemote: boolean
  remoteTimeoutMs: number
  cliPathOverride: string
}

function isRegularFile(filePath: string): boolean {
  try {
    return statSync(filePath).isFile()
  } catch {
    return false
  }
}

function normalizeDirKey(dir: string): string {
  return path.resolve(dir).replace(/[\\/]+$/, '').toLowerCase()
}

function looksLikeElectronAppDir(dir: string): boolean {
  return (
    isRegularFile(path.join(dir, 'resources', 'app.asar')) ||
    isRegularFile(path.join(dir, 'resources', 'bin', 'orca.exe')) ||
    isRegularFile(path.join(dir, 'resources', 'cli', 'orca.exe'))
  )
}

/**
 * Resolves the native Orca CLI binary (`orca.exe`) on Windows without ever
 * accidentally matching the desktop Electron executable (`Orca.exe`) in the
 * Orca install/working directory.
 */
export function findWindowsOrcaCli(
  appDirs: readonly string[],
  searchPath: string,
  localAppData?: string
): string | null {
  const candidateAppDirs: string[] = []
  const excludedDirKeys = new Set<string>()

  const registerAppDir = (raw?: string | null) => {
    const trimmed = raw?.trim().replace(/^"|"$/g, '')
    if (!trimmed) return
    const key = normalizeDirKey(trimmed)
    if (excludedDirKeys.has(key)) return
    excludedDirKeys.add(key)
    candidateAppDirs.push(trimmed)
  }

  for (const dir of appDirs) registerAppDir(dir)
  if (localAppData?.trim()) {
    registerAppDir(path.join(localAppData.trim(), 'Programs', 'orca'))
  }

  // 1. Prefer the packaged native CLI bundled inside the Orca installation.
  for (const appDir of candidateAppDirs) {
    for (const rel of [
      ['resources', 'bin', 'orca.exe'],
      ['resources', 'cli', 'orca.exe']
    ]) {
      const candidate = path.join(appDir, ...rel)
      if (isRegularFile(candidate)) return candidate
    }
  }

  // 2. Scan absolute PATH entries, skipping relative entries and desktop app directories.
  const seenPathKeys = new Set<string>()
  for (const part of searchPath.split(';')) {
    const dir = part.trim().replace(/^"|"$/g, '')
    if (!dir) continue
    const isAbsoluteWinOrPosix = path.isAbsolute(dir) || /^[a-zA-Z]:[\\/]/.test(dir)
    if (!isAbsoluteWinOrPosix) continue
    const key = normalizeDirKey(dir)
    if (seenPathKeys.has(key) || excludedDirKeys.has(key)) continue
    seenPathKeys.add(key)

    // Guard against another Electron Orca desktop directory that happens to be on PATH.
    if (looksLikeElectronAppDir(dir)) continue

    const exe = path.join(dir, 'orca.exe')
    if (isRegularFile(exe)) return exe
  }

  return null
}

export function resolveOrcaBinary(customPath?: string): string | null {
  const override = customPath?.trim()
  if (override) return override

  const fromEnv = process.env.ORCA_CLI_COMMAND?.trim()
  if (fromEnv) return fromEnv

  if (process.platform === 'win32') {
    const appDirs: string[] = []
    if (process.versions?.bun && process.connected && process.env.ORCA_USER_DATA_PATH) {
      appDirs.push(process.cwd())
    }
    if (process.execPath) {
      appDirs.push(path.dirname(process.execPath))
    }
    appDirs.push(process.cwd())
    return findWindowsOrcaCli(appDirs, process.env.PATH ?? '', process.env.LOCALAPPDATA)
  }

  const candidates = process.platform === 'linux' ? LINUX_ORCA_PATHS : DARWIN_ORCA_PATHS
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate
  }
  return 'orca'
}

export function buildCliChildEnv(
  baseEnv: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform
): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...baseEnv }
  // Never leak Electron's Node-mode flag into child Orca CLI processes.
  delete env.ELECTRON_RUN_AS_NODE

  if (platform === 'darwin' || platform === 'linux') {
    const currentPath = env.PATH ?? ''
    const extraPath =
      platform === 'darwin'
        ? '/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin'
        : '/usr/local/bin:/usr/bin:/bin'
    env.PATH = currentPath ? `${currentPath}:${extraPath}` : extraPath
  }

  return env
}

export function isValidAutomationId(id: unknown): id is string {
  return typeof id === 'string' && SAFE_AUTOMATION_ID_RE.test(id)
}

export function isValidEnvironmentId(id: unknown): id is string {
  if (typeof id !== 'string') return false
  const trimmed = id.trim()
  if (!trimmed || trimmed !== id) return false
  if (trimmed === 'local') return true
  if (trimmed.includes('..') || trimmed.startsWith('-')) return false
  return SAFE_ENV_ID_RE.test(trimmed)
}

function execOrcaJson(
  args: readonly string[],
  timeoutMs = CLI_TIMEOUT_MS,
  signal?: AbortSignal,
  cliPathOverride?: string
): Promise<unknown> {
  const binary = resolveOrcaBinary(cliPathOverride)
  if (!binary) {
    return Promise.reject(
      new Error(
        'Orca CLI binary not found (expected resources\\bin\\orca.exe on Windows; configure orcaCliPath in settings if installed elsewhere)'
      )
    )
  }

  return new Promise((resolve, reject) => {
    execFile(
      binary,
      args,
      {
        env: buildCliChildEnv(),
        windowsHide: true,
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

async function resolveWorkerSettings(orca: OrcaWorkerApi): Promise<WorkerSettings> {
  let includeRemote = true
  let remoteTimeoutMs = DEFAULT_REMOTE_TIMEOUT_MS
  let cliPathOverride = ''
  try {
    const [incVal, timeoutVal, cliPathVal] = await Promise.all([
      orca.settings.get('includeRemoteEnvironments').catch(() => true),
      orca.settings.get('remoteTimeoutSeconds').catch(() => 8),
      orca.settings.get('orcaCliPath').catch(() => '')
    ])
    if (typeof incVal === 'boolean') includeRemote = incVal
    if (typeof timeoutVal === 'number' && Number.isFinite(timeoutVal)) {
      remoteTimeoutMs = Math.max(3, Math.min(30, Math.round(timeoutVal))) * 1000
    }
    if (typeof cliPathVal === 'string') {
      cliPathOverride = cliPathVal.trim()
    }
  } catch {
    // Use defaults if settings are unavailable
  }
  return { includeRemote, remoteTimeoutMs, cliPathOverride }
}

function envArgsFor(envId: string): string[] {
  return envId === 'local' ? [] : ['--environment', envId]
}

async function fetchSingleEnvironmentViaCli(
  env: DiscoveredEnvironment,
  hosts: CliHostRaw[],
  timeoutMs: number,
  cliPathOverride: string,
  signal?: AbortSignal
): Promise<EnvironmentRawInput> {
  const suffix = [...envArgsFor(env.id), '--json']
  const [autosRes, botsRes, runsRes] = await Promise.allSettled([
    execOrcaJson(['automations', 'list', ...suffix], timeoutMs, signal, cliPathOverride),
    execOrcaJson(['bot', 'list', ...suffix], timeoutMs, signal, cliPathOverride),
    execOrcaJson(['automations', 'runs', '--limit', '100', ...suffix], timeoutMs, signal, cliPathOverride)
  ])

  if (autosRes.status === 'rejected') {
    const reason =
      autosRes.reason instanceof Error ? autosRes.reason.message : String(autosRes.reason)
    if (env.id === 'local') {
      throw new Error(reason)
    }
    return {
      id: env.id,
      name: env.name,
      kind: env.kind,
      platform: env.platform,
      status: 'offline',
      error: reason.slice(0, 160),
      automations: [],
      bots: [],
      runs: [],
      hosts: []
    }
  }

  const automations = unwrapArray<CliAutomationRaw>(autosRes.value, 'automations')
  const bots =
    botsRes.status === 'fulfilled' ? unwrapArray<CliBotRaw>(botsRes.value, 'bots') : []
  const runs =
    runsRes.status === 'fulfilled' ? unwrapArray<CliRunRaw>(runsRes.value, 'runs') : []

  return {
    id: env.id,
    name: env.name,
    kind: env.kind,
    platform: env.platform,
    status: 'online',
    automations,
    bots,
    runs,
    hosts
  }
}

function discoverEnvironmentsFromCli(
  hosts: CliHostRaw[],
  savedEnvs: CliEnvironmentRaw[],
  includeRemote: boolean
): { localEnv: DiscoveredEnvironment; remoteEnvs: DiscoveredEnvironment[] } {
  let localName = 'Local'
  let localPlatform: string | null = process.platform || null

  const remoteMap = new Map<string, DiscoveredEnvironment>()

  for (const h of hosts) {
    if (h.kind === 'local' || h.id === 'local') {
      if (h.machineName?.trim()) localName = h.machineName.trim()
      else if (h.name?.trim() && h.name.trim().toLowerCase() !== 'this machine') {
        localName = h.name.trim()
      }
      if (h.platform?.trim()) localPlatform = h.platform.trim()
      continue
    }

    if (!includeRemote) continue

    const rawId =
      h.kind === 'environment'
        ? h.id?.trim() || ''
        : h.selector?.trim().startsWith('relayed-wsl:')
          ? h.selector.trim()
          : h.id?.trim().startsWith('relayed-wsl:')
            ? h.id.trim()
            : ''

    if (!rawId || rawId === 'local' || !isValidEnvironmentId(rawId)) continue

    const kind: EnvironmentKind = rawId.startsWith('relayed-wsl:') ? 'wsl' : 'remote'
    const name = h.machineName?.trim() || h.name?.trim() || h.distro?.trim() || rawId
    remoteMap.set(rawId, {
      id: rawId,
      name,
      kind,
      platform: h.platform?.trim() || null
    })
  }

  if (includeRemote) {
    for (const e of savedEnvs) {
      const id = e.id?.trim() || ''
      if (!id || id === 'local' || !isValidEnvironmentId(id)) continue
      const existing = remoteMap.get(id)
      const name = e.name?.trim() || e.machineName?.trim() || existing?.name || id
      remoteMap.set(id, {
        id,
        name,
        kind: existing?.kind ?? (id.startsWith('relayed-wsl:') ? 'wsl' : 'remote'),
        platform: e.platform?.trim() || existing?.platform || null
      })
    }
  }

  return {
    localEnv: {
      id: 'local',
      name: localName,
      kind: 'local',
      platform: localPlatform
    },
    remoteEnvs: [...remoteMap.values()].sort((a, b) => a.name.localeCompare(b.name))
  }
}

async function fetchViaCli(
  locale: SupportedLocale,
  settings: WorkerSettings,
  signal?: AbortSignal
): Promise<SnapshotData> {
  const { includeRemote, remoteTimeoutMs, cliPathOverride } = settings

  const [hostListRes, envListRes] = await Promise.allSettled([
    execOrcaJson(['host', 'list', '--include-wsl', '--json'], CLI_TIMEOUT_MS, signal, cliPathOverride),
    includeRemote
      ? execOrcaJson(['environment', 'list', '--json'], CLI_TIMEOUT_MS, signal, cliPathOverride)
      : Promise.resolve({ environments: [] })
  ])

  const hosts =
    hostListRes.status === 'fulfilled' ? unwrapArray<CliHostRaw>(hostListRes.value, 'hosts') : []
  const savedEnvs =
    envListRes.status === 'fulfilled'
      ? unwrapArray<CliEnvironmentRaw>(envListRes.value, 'environments')
      : []

  const { localEnv, remoteEnvs } = discoverEnvironmentsFromCli(hosts, savedEnvs, includeRemote)

  // Always fetch local; fetch discovered remote environments concurrently with independent timeouts
  const localPromise = fetchSingleEnvironmentViaCli(
    localEnv,
    hosts,
    CLI_TIMEOUT_MS,
    cliPathOverride,
    signal
  )
  const remotePromises = remoteEnvs.map((env) =>
    fetchSingleEnvironmentViaCli(env, [], remoteTimeoutMs, cliPathOverride, signal)
  )

  const [localData, ...remoteResults] = await Promise.all([
    localPromise,
    ...remotePromises.map((p) =>
      p.catch(
        (err): EnvironmentRawInput => ({
          id: 'unknown',
          name: 'Remote',
          kind: 'remote',
          platform: null,
          status: 'error',
          error: err instanceof Error ? err.message : String(err),
          automations: [],
          bots: [],
          runs: [],
          hosts: []
        })
      )
    )
  ])

  const validRemotes = remoteResults.filter((r) => r.id !== 'unknown')

  return buildMultiEnvironmentSnapshot({
    environments: [localData, ...validRemotes],
    source: 'cli-enriched',
    remoteDiscoveryEnabled: includeRemote,
    nowMs: Date.now(),
    locale
  })
}

async function fetchViaHostApi(
  orca: OrcaWorkerApi,
  fallbackReason: string,
  locale: SupportedLocale,
  includeRemote: boolean,
  signal?: AbortSignal
): Promise<SnapshotData> {
  const res = await orca.host.call('automation.list', {}, signal ? { signal } : undefined)
  const rawList = (res?.automations ?? []) as HostApiAutomationRaw[]
  const automations = normalizeHostApiAutomations(rawList)
  return buildMultiEnvironmentSnapshot({
    environments: [
      {
        id: 'local',
        name: 'Local',
        kind: 'local',
        platform: process.platform || null,
        status: 'online',
        automations,
        bots: [],
        runs: [],
        hosts: []
      }
    ],
    source: 'host-api',
    fallbackReason,
    remoteDiscoveryEnabled: includeRemote,
    nowMs: Date.now(),
    locale
  })
}

async function collectSnapshot(
  orca: OrcaWorkerApi,
  locale: SupportedLocale,
  signal?: AbortSignal
): Promise<SnapshotData> {
  const settings = await resolveWorkerSettings(orca)
  let snapshot: SnapshotData
  try {
    snapshot = await fetchViaCli(locale, settings, signal)
  } catch (cliError) {
    const reason = cliError instanceof Error ? cliError.message : String(cliError)
    orca.log(`CLI enrichment unavailable, falling back to Host API: ${reason}`)
    snapshot = await fetchViaHostApi(orca, reason, locale, settings.includeRemote, signal)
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
  cliPathOverride: string,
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

  const envId = input.environmentId ?? 'local'
  if (!isValidEnvironmentId(envId)) {
    return {
      ok: false,
      message: msg.invalidEnvironmentId,
      error: 'invalid_environment_id'
    }
  }

  try {
    const args = ['automations', 'run', input.automationId, ...envArgsFor(envId), '--json']
    const payload = await execOrcaJson(args, RUN_NOW_TIMEOUT_MS, signal, cliPathOverride)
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
    const [locale, settings] = await Promise.all([
      resolveWorkerLocale(orca, input?.locale),
      resolveWorkerSettings(orca)
    ])
    const result = await executeRunNow(input, locale, settings.cliPathOverride, signal)
    orca.log(
      `runNow ${input?.automationId ?? 'unknown'}@${input?.environmentId ?? 'local'}: ${result.ok ? 'ok' : result.error}`
    )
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
