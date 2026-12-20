// Pure schedule parsing, timezone conversion, and localized frequency formatting
// for Orca automations (5-field cron, iCal RRULE, and one-shot `once.by`).
import { SCHEDULE_STRINGS, type SupportedLocale, normalizeLocale } from './i18n.ts'

export interface ScheduleInput {
  enabled?: boolean
  kind?: 'recurring' | 'once'
  schedule?: string | null
  rrule?: string | null
  once?: { by?: number | null } | null
  dtstart?: number | string | null
  nextRunAt?: number | null
  timezone?: string | null
}

export interface TriggerSlot {
  hour: number
  minute: number
}

export interface ZonedParts {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
  /** 0 = Sunday, 1 = Monday, ..., 6 = Saturday */
  weekday: number
}

export const DEFAULT_TIMEZONE = (() => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  } catch {
    return 'UTC'
  }
})()

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6
}

const CRON_DOW_NAMES: Record<string, number> = {
  SUN: 0,
  MON: 1,
  TUE: 2,
  WED: 3,
  THU: 4,
  FRI: 5,
  SAT: 6
}

const RRULE_BYDAY_MAP: Record<string, number> = {
  SU: 0,
  MO: 1,
  TU: 2,
  WE: 3,
  TH: 4,
  FR: 5,
  SA: 6
}

const dtfCache = new Map<string, Intl.DateTimeFormat>()

function getFormatter(timeZone: string): Intl.DateTimeFormat {
  const tz = timeZone || DEFAULT_TIMEZONE
  const cached = dtfCache.get(tz)
  if (cached) return cached
  try {
    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      weekday: 'short',
      hourCycle: 'h23'
    })
    dtfCache.set(tz, fmt)
    return fmt
  } catch {
    if (tz !== DEFAULT_TIMEZONE) {
      return getFormatter(DEFAULT_TIMEZONE)
    }
    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      weekday: 'short',
      hourCycle: 'h23'
    })
    dtfCache.set(tz, fmt)
    return fmt
  }
}

export function resolveTimeZone(tz?: string | null, fallback = DEFAULT_TIMEZONE): string {
  const candidate = (tz && tz.trim()) || fallback || DEFAULT_TIMEZONE
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: candidate })
    return candidate
  } catch {
    return DEFAULT_TIMEZONE
  }
}

export function getZonedParts(epochMs: number, timeZone = DEFAULT_TIMEZONE): ZonedParts {
  const fmt = getFormatter(timeZone)
  const parts = fmt.formatToParts(new Date(epochMs))
  let year = 1970
  let month = 1
  let day = 1
  let hour = 0
  let minute = 0
  let second = 0
  let weekday = 0

  for (const p of parts) {
    switch (p.type) {
      case 'year':
        year = Number.parseInt(p.value, 10)
        break
      case 'month':
        month = Number.parseInt(p.value, 10)
        break
      case 'day':
        day = Number.parseInt(p.value, 10)
        break
      case 'hour':
        hour = Number.parseInt(p.value, 10)
        break
      case 'minute':
        minute = Number.parseInt(p.value, 10)
        break
      case 'second':
        second = Number.parseInt(p.value, 10)
        break
      case 'weekday':
        weekday = WEEKDAY_MAP[p.value] ?? 0
        break
    }
  }
  if (hour === 24) hour = 0
  return { year, month, day, hour, minute, second, weekday }
}

export function pad2(n: number): string {
  return String(Math.floor(n)).padStart(2, '0')
}

export function formatTimeHm(hour: number, minute: number): string {
  return `${pad2(hour)}:${pad2(minute)}`
}

export function formatMonthDayTime(epochMs: number | null | undefined, timeZone = DEFAULT_TIMEZONE): string {
  if (typeof epochMs !== 'number' || !Number.isFinite(epochMs)) return '--'
  const p = getZonedParts(epochMs, timeZone)
  return `${pad2(p.month)}-${pad2(p.day)} ${pad2(p.hour)}:${pad2(p.minute)}`
}

export function formatRelativeCountdown(
  targetMs: number | null | undefined,
  nowMs: number,
  locale: SupportedLocale | string = 'en'
): string {
  if (typeof targetMs !== 'number' || !Number.isFinite(targetMs)) return '--'
  const lang = normalizeLocale(locale)
  const diffMin = Math.round((targetMs - nowMs) / 60_000)
  if (diffMin <= -5) {
    const pastMin = Math.abs(diffMin)
    if (pastMin < 60) return `-${pastMin}m`
    const ph = Math.floor(pastMin / 60)
    if (ph < 24) return `-${ph}h`
    return `-${Math.floor(ph / 24)}d`
  }
  if (diffMin <= 0) return SCHEDULE_STRINGS[lang].soon
  if (diffMin < 60) return `+${diffMin}m`
  const h = Math.floor(diffMin / 60)
  const m = diffMin % 60
  if (h < 24) return m > 0 ? `+${h}h${m}m` : `+${h}h`
  const d = Math.floor(h / 24)
  return `+${d}d`
}

function parseCronToken(token: string, isDow: boolean): number {
  const upper = token.trim().toUpperCase()
  if (isDow && upper in CRON_DOW_NAMES) {
    return CRON_DOW_NAMES[upper]
  }
  return Number.parseInt(upper, 10)
}

/**
 * Expands a single 5-field cron expression segment into sorted unique integers.
 * Supports: `*`, `a`, `a,b`, `a-b`, `*\/s`, `a-b/s`, `a/s`, mixed lists+ranges (`8-23,0-1`).
 */
export function expandCronField(expr: string, min: number, max: number, isDow = false): number[] {
  const out = new Set<number>()
  const cleaned = expr.trim()
  if (!cleaned) return []

  for (const rawPart of cleaned.split(',')) {
    const part = rawPart.trim()
    if (!part) continue

    const [rangeStr, stepStr] = part.split('/')
    const step = stepStr !== undefined ? Number.parseInt(stepStr, 10) : 1
    if (!Number.isFinite(step) || step <= 0) continue

    let start = min
    let end = max

    if (rangeStr === '*' || rangeStr === '?') {
      start = min
      end = max
    } else if (rangeStr.includes('-')) {
      const [aStr, bStr] = rangeStr.split('-')
      const a = parseCronToken(aStr, isDow)
      const b = parseCronToken(bStr, isDow)
      if (!Number.isFinite(a) || !Number.isFinite(b)) continue
      start = a
      end = b
    } else {
      const single = parseCronToken(rangeStr, isDow)
      if (!Number.isFinite(single)) continue
      start = single
      end = stepStr !== undefined ? max : single
    }

    if (start <= end) {
      for (let v = start; v <= end; v += step) {
        const normalized = isDow && v === 7 ? 0 : v
        if (normalized >= min && normalized <= (isDow ? 6 : max)) {
          out.add(normalized)
        }
      }
    } else if (isDow) {
      // Wrap-around weekday range like FRI-MON (5-1)
      const span = 7 - start + end
      for (let offset = 0; offset <= span; offset += step) {
        out.add((start + offset) % 7)
      }
    }
  }

  return [...out].sort((a, b) => a - b)
}

export interface ParsedRrule {
  freq: string
  interval: number
  byHour: number[] | null
  byMinute: number[] | null
  byDay: number[] | null
}

export function parseRrule(raw: string): ParsedRrule | null {
  const trimmed = raw.trim().replace(/^RRULE:/i, '')
  if (!/FREQ=/i.test(trimmed)) return null

  const map = new Map<string, string>()
  for (const seg of trimmed.split(';')) {
    const eq = seg.indexOf('=')
    if (eq <= 0) continue
    map.set(seg.slice(0, eq).trim().toUpperCase(), seg.slice(eq + 1).trim().toUpperCase())
  }

  const freq = map.get('FREQ')
  if (!freq) return null

  const intervalRaw = map.get('INTERVAL')
  const interval = intervalRaw ? Math.max(1, Number.parseInt(intervalRaw, 10) || 1) : 1

  const parseIntList = (val: string | undefined, lo: number, hi: number): number[] | null => {
    if (!val) return null
    const nums = val
      .split(',')
      .map((s) => Number.parseInt(s.trim(), 10))
      .filter((n) => Number.isFinite(n) && n >= lo && n <= hi)
    return nums.length > 0 ? [...new Set(nums)].sort((a, b) => a - b) : null
  }

  const byDayRaw = map.get('BYDAY')
  let byDay: number[] | null = null
  if (byDayRaw) {
    const days = byDayRaw
      .split(',')
      .map((token) => {
        const code = token.trim().slice(-2)
        return RRULE_BYDAY_MAP[code]
      })
      .filter((d): d is number => typeof d === 'number')
    if (days.length > 0) {
      byDay = [...new Set(days)].sort((a, b) => a - b)
    }
  }

  return {
    freq,
    interval,
    byHour: parseIntList(map.get('BYHOUR'), 0, 23),
    byMinute: parseIntList(map.get('BYMINUTE'), 0, 59),
    byDay
  }
}

function getScheduleExpr(auto: ScheduleInput): string {
  return (auto.rrule ?? auto.schedule ?? '').trim()
}

function parseDtstartMs(dtstart?: number | string | null): number | null {
  if (typeof dtstart === 'number' && Number.isFinite(dtstart)) return dtstart
  if (typeof dtstart === 'string' && dtstart.trim()) {
    const parsed = Date.parse(dtstart)
    if (Number.isFinite(parsed)) return parsed
  }
  return null
}

function isOnceAutomation(auto: ScheduleInput): boolean {
  if (auto.kind === 'once') return true
  if (auto.once && typeof auto.once.by === 'number' && Number.isFinite(auto.once.by)) return true
  return false
}

function dedupeSortSlots(slots: TriggerSlot[]): TriggerSlot[] {
  const seen = new Set<number>()
  const out: TriggerSlot[] = []
  for (const s of slots) {
    if (s.hour < 0 || s.hour > 23 || s.minute < 0 || s.minute > 59) continue
    const key = s.hour * 60 + s.minute
    if (!seen.has(key)) {
      seen.add(key)
      out.push({ hour: s.hour, minute: s.minute })
    }
  }
  out.sort((a, b) => a.hour - b.hour || a.minute - b.minute)
  return out
}

/**
 * Computes all exact local `{ hour, minute }` triggers falling on `dateMs`'s local calendar day
 * in the automation's timezone.
 */
export function getDayTriggers(
  auto: ScheduleInput,
  dateMs: number,
  fallbackTimeZone = DEFAULT_TIMEZONE
): TriggerSlot[] {
  if (auto.enabled === false) return []
  const tz = resolveTimeZone(auto.timezone, fallbackTimeZone)
  const targetDay = getZonedParts(dateMs, tz)

  if (isOnceAutomation(auto)) {
    const onceTs = auto.once?.by ?? auto.nextRunAt ?? null
    if (typeof onceTs !== 'number' || !Number.isFinite(onceTs)) return []
    const p = getZonedParts(onceTs, tz)
    if (p.year === targetDay.year && p.month === targetDay.month && p.day === targetDay.day) {
      return [{ hour: p.hour, minute: p.minute }]
    }
    return []
  }

  const expr = getScheduleExpr(auto)
  if (!expr) return []

  // iCal RRULE format
  const rrule = parseRrule(expr)
  if (rrule) {
    const dtMs = parseDtstartMs(auto.dtstart) ?? auto.nextRunAt ?? null
    const dtParts = dtMs !== null ? getZonedParts(dtMs, tz) : null

    if (rrule.byDay && !rrule.byDay.includes(targetDay.weekday)) {
      return []
    }

    if (rrule.freq === 'WEEKLY') {
      if (!rrule.byDay) {
        const expectedDow = dtParts ? dtParts.weekday : null
        if (expectedDow !== null && targetDay.weekday !== expectedDow) {
          return []
        }
      }
      const hours = rrule.byHour ?? [dtParts ? dtParts.hour : 0]
      const mins = rrule.byMinute ?? [dtParts ? dtParts.minute : 0]
      const slots: TriggerSlot[] = []
      for (const h of hours) for (const m of mins) slots.push({ hour: h, minute: m })
      return dedupeSortSlots(slots)
    }

    if (rrule.freq === 'DAILY') {
      const hours = rrule.byHour ?? [dtParts ? dtParts.hour : 0]
      const mins = rrule.byMinute ?? [dtParts ? dtParts.minute : 0]
      const slots: TriggerSlot[] = []
      for (const h of hours) for (const m of mins) slots.push({ hour: h, minute: m })
      return dedupeSortSlots(slots)
    }

    if (rrule.freq === 'HOURLY') {
      let hours: number[]
      if (rrule.byHour) {
        hours = rrule.byHour
      } else {
        const step = Math.min(24, Math.max(1, rrule.interval))
        const anchor = dtParts ? dtParts.hour % step : 0
        hours = []
        for (let h = anchor; h < 24; h += step) hours.push(h)
      }
      const mins = rrule.byMinute ?? [dtParts ? dtParts.minute : 0]
      const slots: TriggerSlot[] = []
      for (const h of hours) for (const m of mins) slots.push({ hour: h, minute: m })
      return dedupeSortSlots(slots)
    }

    if (rrule.freq === 'MINUTELY') {
      const hours = rrule.byHour ?? Array.from({ length: 24 }, (_, i) => i)
      let mins: number[]
      if (rrule.byMinute) {
        mins = rrule.byMinute
      } else {
        const step = Math.min(60, Math.max(1, rrule.interval))
        const anchor = dtParts ? dtParts.minute % step : 0
        mins = []
        for (let m = anchor; m < 60; m += step) mins.push(m)
      }
      const slots: TriggerSlot[] = []
      for (const h of hours) for (const m of mins) slots.push({ hour: h, minute: m })
      return dedupeSortSlots(slots)
    }

    return []
  }

  // Standard 5-field cron: min hour dom month dow
  const fields = expr.split(/\s+/)
  if (fields.length === 5) {
    const [minExpr, hrExpr, domExpr, monExpr, dowExpr] = fields

    const months = expandCronField(monExpr, 1, 12, false)
    if (!months.includes(targetDay.month)) return []

    const domWild = domExpr === '*' || domExpr === '?'
    const dowWild = dowExpr === '*' || dowExpr === '?'
    const domMatch = domWild || expandCronField(domExpr, 1, 31, false).includes(targetDay.day)
    const dowMatch = dowWild || expandCronField(dowExpr, 0, 7, true).includes(targetDay.weekday)

    if (!domWild && !dowWild) {
      if (!domMatch && !dowMatch) return []
    } else if (!domMatch || !dowMatch) {
      return []
    }

    const mins = expandCronField(minExpr, 0, 59, false)
    const hrs = expandCronField(hrExpr, 0, 23, false)
    const slots: TriggerSlot[] = []
    for (const h of hrs) for (const m of mins) slots.push({ hour: h, minute: m })
    return dedupeSortSlots(slots)
  }

  return []
}

export function getTodayTriggers(
  auto: ScheduleInput,
  nowMs: number,
  fallbackTimeZone = DEFAULT_TIMEZONE
): TriggerSlot[] {
  return getDayTriggers(auto, nowMs, fallbackTimeZone)
}

/**
 * Estimates the epoch timestamp for a specific local date & time in a given timezone.
 */
function zonedDateTimeToEpoch(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string
): number {
  let guess = Date.UTC(year, month - 1, day, hour, minute, 0, 0)
  for (let i = 0; i < 2; i++) {
    const actual = getZonedParts(guess, timeZone)
    const actualAsUtc = Date.UTC(actual.year, actual.month - 1, actual.day, actual.hour, actual.minute, 0, 0)
    const wantedAsUtc = Date.UTC(year, month - 1, day, hour, minute, 0, 0)
    const delta = wantedAsUtc - actualAsUtc
    if (delta === 0) break
    guess += delta
  }
  return guess
}

export function computeNextRunTs(
  auto: ScheduleInput,
  nowMs: number,
  fallbackTimeZone = DEFAULT_TIMEZONE
): number | null {
  if (isOnceAutomation(auto)) {
    const by = auto.once?.by ?? auto.nextRunAt ?? null
    return typeof by === 'number' && Number.isFinite(by) ? by : null
  }
  if (typeof auto.nextRunAt === 'number' && Number.isFinite(auto.nextRunAt)) {
    return auto.nextRunAt
  }
  if (auto.enabled === false) return null

  const tz = resolveTimeZone(auto.timezone, fallbackTimeZone)
  // Scan up to 14 days forward when nextRunAt isn't provided by the host
  for (let dayOffset = 0; dayOffset < 14; dayOffset++) {
    const probeMs = nowMs + dayOffset * 86_400_000
    const probeDate = getZonedParts(probeMs, tz)
    const slots = getDayTriggers(auto, probeMs, tz)
    for (const slot of slots) {
      const candidate = zonedDateTimeToEpoch(
        probeDate.year,
        probeDate.month,
        probeDate.day,
        slot.hour,
        slot.minute,
        tz
      )
      if (candidate >= nowMs) return candidate
    }
  }
  return null
}

function formatDowLabel(dows: number[], locale: SupportedLocale): string {
  const s = SCHEDULE_STRINGS[locale]
  const sorted = [...new Set(dows)].sort((a, b) => a - b)
  if (sorted.length === 7) return s.daily
  if (sorted.length === 5 && sorted.join(',') === '1,2,3,4,5') return s.weekdays
  if (sorted.length === 2 && sorted.join(',') === '0,6') return s.weekends
  // Put Monday-Saturday before Sunday for natural weekly reading order
  const ordered = sorted.filter((d) => d !== 0).concat(sorted.includes(0) ? [0] : [])
  const joined = ordered.map((d) => s.dowShort[d]).join(s.dowJoin)
  return `${s.weeklyPrefix}${joined}`
}

function detectUniformStep(values: number[], wrapMod?: number): number | null {
  if (values.length < 2) return null
  const step = values[1] - values[0]
  if (step <= 0) return null
  for (let i = 2; i < values.length; i++) {
    if (values[i] - values[i - 1] !== step) return null
  }
  if (wrapMod !== undefined && values[0] + wrapMod - values[values.length - 1] !== step) {
    return null
  }
  return step
}

function isContiguousRange(values: number[]): boolean {
  if (values.length < 2) return false
  for (let i = 1; i < values.length; i++) {
    if (values[i] - values[i - 1] !== 1) return false
  }
  return true
}

function formatHourExprRanges(hrExpr: string): string {
  return hrExpr
    .split(',')
    .map((seg) => {
      const s = seg.trim()
      if (s.includes('-')) {
        const [a, b] = s.split('-').map((n) => Number.parseInt(n, 10))
        if (Number.isFinite(a) && Number.isFinite(b)) return `${pad2(a)}–${pad2(b)}`
      }
      const n = Number.parseInt(s, 10)
      return Number.isFinite(n) ? pad2(n) : s
    })
    .join(' / ')
}

/**
 * Formats an automation's schedule into a clean, concise localized human-readable label.
 */
export function formatHumanSchedule(
  auto: ScheduleInput,
  fallbackTimeZone = DEFAULT_TIMEZONE,
  locale: SupportedLocale | string = 'en'
): string {
  const tz = resolveTimeZone(auto.timezone, fallbackTimeZone)
  const lang = normalizeLocale(locale)
  const s = SCHEDULE_STRINGS[lang]

  if (isOnceAutomation(auto)) {
    const ts = auto.once?.by ?? auto.nextRunAt ?? null
    return ts !== null ? `${s.oncePrefix}${formatMonthDayTime(ts, tz)}` : s.onceGeneric
  }

  const expr = getScheduleExpr(auto)
  if (!expr) return s.recurringGeneric

  const rrule = parseRrule(expr)
  if (rrule) {
    const dtMs = parseDtstartMs(auto.dtstart) ?? auto.nextRunAt ?? null
    const dtParts = dtMs !== null ? getZonedParts(dtMs, tz) : null
    const hours = rrule.byHour ?? [dtParts ? dtParts.hour : 0]
    const mins = rrule.byMinute ?? [dtParts ? dtParts.minute : 0]

    if (rrule.freq === 'HOURLY') {
      const m = mins[0] ?? 0
      if (rrule.interval === 1) {
        return m === 0 ? s.hourlyOnHour : s.hourlyAtMin(pad2(m))
      }
      return m === 0
        ? s.everyNHoursOnHour(rrule.interval)
        : s.everyNHoursAtMin(rrule.interval, pad2(m))
    }
    if (rrule.freq === 'MINUTELY') {
      return s.everyNMins(rrule.interval)
    }
    const dayPrefix =
      rrule.freq === 'WEEKLY' && rrule.byDay
        ? formatDowLabel(rrule.byDay, lang)
        : rrule.byDay
          ? formatDowLabel(rrule.byDay, lang)
          : s.daily

    const times: string[] = []
    for (const h of hours) {
      for (const m of mins) times.push(formatTimeHm(h, m))
    }
    if (times.length <= 3) {
      return `${dayPrefix} ${times.join(' / ')}`
    }
    return s.timesPerDay(dayPrefix, times.length)
  }

  const fields = expr.split(/\s+/)
  if (fields.length === 5) {
    const [minExpr, hrExpr, domExpr, monExpr, dowExpr] = fields
    if (domExpr !== '*' || monExpr !== '*') {
      return expr
    }

    const mins = expandCronField(minExpr, 0, 59, false)
    const hrs = expandCronField(hrExpr, 0, 23, false)
    const dows = dowExpr === '*' ? [0, 1, 2, 3, 4, 5, 6] : expandCronField(dowExpr, 0, 7, true)
    if (mins.length === 0 || hrs.length === 0) return expr

    const dayPrefix = formatDowLabel(dows, lang)
    const allDays = dows.length === 7

    // Step hours across full day: e.g. `0 */4 * * *`
    if (allDays && hrExpr.startsWith('*/')) {
      const step = Number.parseInt(hrExpr.slice(2), 10)
      if (Number.isFinite(step) && step > 0 && mins.length === 1) {
        return mins[0] === 0 ? s.everyNHoursOnHour(step) : s.everyNHoursAtMin(step, pad2(mins[0]))
      }
    }

    // All 24 hours
    if (allDays && hrExpr === '*') {
      if (mins.length === 1) {
        return mins[0] === 0 ? s.hourlyOnHour : s.hourlyAtMin(pad2(mins[0]))
      }
      const mStep = detectUniformStep(mins, 60)
      if (mStep) return s.allDayEveryNMins(mStep)
    }

    // Contiguous hour range on all days: e.g. `10,40 8-23 * * *` or `25 8-23 * * *`
    if (allDays && !hrExpr.includes(',') && hrExpr.includes('-') && isContiguousRange(hrs)) {
      const firstH = hrs[0]
      const lastH = hrs[hrs.length - 1]
      if (mins.length === 1) {
        return s.rangeHourly(formatTimeHm(firstH, mins[0]), formatTimeHm(lastH, mins[0]))
      }
      const mStep = detectUniformStep(mins, 60)
      if (mStep) {
        return s.rangeEveryNMins(
          formatTimeHm(firstH, mins[0]),
          formatTimeHm(lastH, mins[mins.length - 1]),
          mStep
        )
      }
    }

    // Disjoint hour ranges with uniform minute cadence: e.g. `15,45 8-23,0-1 * * *`, `*/30 0-1,8-23 * * *`
    if (allDays && hrExpr.includes('-')) {
      const rangeText = formatHourExprRanges(hrExpr)
      if (mins.length === 1) {
        return s.disjointHourly(rangeText, pad2(mins[0]))
      }
      const mStep = detectUniformStep(mins, 60)
      if (mStep) {
        return s.disjointEveryNMins(rangeText, mStep)
      }
    }

    // Specific hours (1..4) with single minute
    if (hrs.length <= 4 && mins.length === 1) {
      const times = hrs.map((h) => formatTimeHm(h, mins[0])).join(' / ')
      return `${dayPrefix} ${times}`
    }

    return expr
  }

  return expr
}
