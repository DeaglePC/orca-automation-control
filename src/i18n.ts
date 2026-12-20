// Shared 8-language localization helpers for Automation Control worker & schedule formatting.

export type SupportedLocale = 'en' | 'zh-CN' | 'zh-TW' | 'ja' | 'ko' | 'de' | 'fr' | 'es'

export const SUPPORTED_LOCALES: readonly SupportedLocale[] = [
  'en',
  'zh-CN',
  'zh-TW',
  'ja',
  'ko',
  'de',
  'fr',
  'es'
] as const

export function normalizeLocale(raw?: string | null): SupportedLocale {
  const s = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/_/g, '-')
  if (!s || s === 'auto') return 'en'
  if (s === 'zh-tw' || s === 'zh-hk' || s === 'zh-mo' || s.includes('hant')) return 'zh-TW'
  if (s === 'zh' || s.startsWith('zh-')) return 'zh-CN'
  if (s.startsWith('ja')) return 'ja'
  if (s.startsWith('ko')) return 'ko'
  if (s.startsWith('de')) return 'de'
  if (s.startsWith('fr')) return 'fr'
  if (s.startsWith('es')) return 'es'
  return 'en'
}

export interface ScheduleLocaleStrings {
  dowShort: readonly [string, string, string, string, string, string, string]
  dowJoin: string
  daily: string
  weekdays: string
  weekends: string
  weeklyPrefix: string
  weeklyJoinSpace: boolean
  oncePrefix: string
  onceGeneric: string
  recurringGeneric: string
  hourlyOnHour: string
  hourlyAtMin: (mm: string) => string
  everyNHoursOnHour: (n: number) => string
  everyNHoursAtMin: (n: number, mm: string) => string
  everyNMins: (n: number) => string
  allDayEveryNMins: (n: number) => string
  rangeHourly: (from: string, to: string) => string
  rangeEveryNMins: (from: string, to: string, step: number) => string
  disjointHourly: (ranges: string, mm: string) => string
  disjointEveryNMins: (ranges: string, step: number) => string
  timesPerDay: (dayPrefix: string, count: number) => string
  soon: string
  untitled: string
}

export const SCHEDULE_STRINGS: Record<SupportedLocale, ScheduleLocaleStrings> = {
  en: {
    dowShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    dowJoin: '/',
    daily: 'Daily',
    weekdays: 'Weekdays',
    weekends: 'Weekends',
    weeklyPrefix: '',
    weeklyJoinSpace: false,
    oncePrefix: 'Once · ',
    onceGeneric: 'One-shot',
    recurringGeneric: 'Recurring',
    hourlyOnHour: 'Hourly',
    hourlyAtMin: (mm) => `Hourly :${mm}`,
    everyNHoursOnHour: (n) => `Every ${n}h`,
    everyNHoursAtMin: (n, mm) => `Every ${n}h :${mm}`,
    everyNMins: (n) => `Every ${n}m`,
    allDayEveryNMins: (n) => `Every ${n}m (24h)`,
    rangeHourly: (from, to) => `${from}–${to} hourly`,
    rangeEveryNMins: (from, to, step) => `${from}–${to} every ${step}m`,
    disjointHourly: (ranges, mm) => `${ranges}h hourly :${mm}`,
    disjointEveryNMins: (ranges, step) => `${ranges}h every ${step}m`,
    timesPerDay: (dayPrefix, count) => `${dayPrefix} ${count}×`,
    soon: 'Now',
    untitled: 'Untitled automation'
  },
  'zh-CN': {
    dowShort: ['日', '一', '二', '三', '四', '五', '六'],
    dowJoin: '/',
    daily: '每日',
    weekdays: '每工作日',
    weekends: '每周末',
    weeklyPrefix: '每周',
    weeklyJoinSpace: false,
    oncePrefix: '一次性 · ',
    onceGeneric: '一次性任务',
    recurringGeneric: '周期任务',
    hourlyOnHour: '每小时整点',
    hourlyAtMin: (mm) => `每小时 :${mm}`,
    everyNHoursOnHour: (n) => `每 ${n} 小时整点`,
    everyNHoursAtMin: (n, mm) => `每 ${n} 小时 :${mm}`,
    everyNMins: (n) => `每 ${n} 分钟`,
    allDayEveryNMins: (n) => `全天每 ${n} 分`,
    rangeHourly: (from, to) => `${from}–${to} 每小时`,
    rangeEveryNMins: (from, to, step) => `${from}–${to} 每${step}分`,
    disjointHourly: (ranges, mm) => `${ranges}h 每小时 :${mm}`,
    disjointEveryNMins: (ranges, step) => `${ranges}h 每${step}分`,
    timesPerDay: (dayPrefix, count) => `${dayPrefix} ${count} 次`,
    soon: '即将',
    untitled: '未命名任务'
  },
  'zh-TW': {
    dowShort: ['日', '一', '二', '三', '四', '五', '六'],
    dowJoin: '/',
    daily: '每日',
    weekdays: '每工作日',
    weekends: '每週末',
    weeklyPrefix: '每週',
    weeklyJoinSpace: false,
    oncePrefix: '一次性 · ',
    onceGeneric: '一次性任務',
    recurringGeneric: '週期任務',
    hourlyOnHour: '每小時整點',
    hourlyAtMin: (mm) => `每小時 :${mm}`,
    everyNHoursOnHour: (n) => `每 ${n} 小時整點`,
    everyNHoursAtMin: (n, mm) => `每 ${n} 小時 :${mm}`,
    everyNMins: (n) => `每 ${n} 分鐘`,
    allDayEveryNMins: (n) => `全天每 ${n} 分`,
    rangeHourly: (from, to) => `${from}–${to} 每小時`,
    rangeEveryNMins: (from, to, step) => `${from}–${to} 每${step}分`,
    disjointHourly: (ranges, mm) => `${ranges}h 每小時 :${mm}`,
    disjointEveryNMins: (ranges, step) => `${ranges}h 每${step}分`,
    timesPerDay: (dayPrefix, count) => `${dayPrefix} ${count} 次`,
    soon: '即將',
    untitled: '未命名任務'
  },
  ja: {
    dowShort: ['日', '月', '火', '水', '木', '金', '土'],
    dowJoin: '・',
    daily: '毎日',
    weekdays: '平日',
    weekends: '週末',
    weeklyPrefix: '毎週',
    weeklyJoinSpace: false,
    oncePrefix: '単発 · ',
    onceGeneric: '単発タスク',
    recurringGeneric: '定期タスク',
    hourlyOnHour: '毎時 00分',
    hourlyAtMin: (mm) => `毎時 :${mm}`,
    everyNHoursOnHour: (n) => `${n}時間ごと`,
    everyNHoursAtMin: (n, mm) => `${n}時間ごと :${mm}`,
    everyNMins: (n) => `${n}分ごと`,
    allDayEveryNMins: (n) => `終日 ${n}分ごと`,
    rangeHourly: (from, to) => `${from}–${to} 毎時`,
    rangeEveryNMins: (from, to, step) => `${from}–${to} ${step}分ごと`,
    disjointHourly: (ranges, mm) => `${ranges}h 毎時 :${mm}`,
    disjointEveryNMins: (ranges, step) => `${ranges}h ${step}分ごと`,
    timesPerDay: (dayPrefix, count) => `${dayPrefix} ${count}回`,
    soon: 'まもなく',
    untitled: '無題のオートメーション'
  },
  ko: {
    dowShort: ['일', '월', '화', '수', '목', '금', '토'],
    dowJoin: '/',
    daily: '매일',
    weekdays: '평일',
    weekends: '주말',
    weeklyPrefix: '매주 ',
    weeklyJoinSpace: false,
    oncePrefix: '1회 · ',
    onceGeneric: '1회성 작업',
    recurringGeneric: '반복 작업',
    hourlyOnHour: '매시간 정각',
    hourlyAtMin: (mm) => `매시간 :${mm}`,
    everyNHoursOnHour: (n) => `${n}시간마다`,
    everyNHoursAtMin: (n, mm) => `${n}시간마다 :${mm}`,
    everyNMins: (n) => `${n}분마다`,
    allDayEveryNMins: (n) => `종일 ${n}분마다`,
    rangeHourly: (from, to) => `${from}–${to} 매시간`,
    rangeEveryNMins: (from, to, step) => `${from}–${to} ${step}분마다`,
    disjointHourly: (ranges, mm) => `${ranges}h 매시간 :${mm}`,
    disjointEveryNMins: (ranges, step) => `${ranges}h ${step}분마다`,
    timesPerDay: (dayPrefix, count) => `${dayPrefix} ${count}회`,
    soon: '곧',
    untitled: '제목 없는 자동화'
  },
  de: {
    dowShort: ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'],
    dowJoin: '/',
    daily: 'Täglich',
    weekdays: 'Werktags',
    weekends: 'Wochenende',
    weeklyPrefix: '',
    weeklyJoinSpace: false,
    oncePrefix: 'Einmal · ',
    onceGeneric: 'Einmalig',
    recurringGeneric: 'Wiederkehrend',
    hourlyOnHour: 'Stündlich',
    hourlyAtMin: (mm) => `Stündlich :${mm}`,
    everyNHoursOnHour: (n) => `Alle ${n} Std.`,
    everyNHoursAtMin: (n, mm) => `Alle ${n} Std. :${mm}`,
    everyNMins: (n) => `Alle ${n} Min.`,
    allDayEveryNMins: (n) => `Alle ${n} Min. (24h)`,
    rangeHourly: (from, to) => `${from}–${to} stündlich`,
    rangeEveryNMins: (from, to, step) => `${from}–${to} alle ${step}m`,
    disjointHourly: (ranges, mm) => `${ranges}h stündlich :${mm}`,
    disjointEveryNMins: (ranges, step) => `${ranges}h alle ${step}m`,
    timesPerDay: (dayPrefix, count) => `${dayPrefix} ${count}×`,
    soon: 'Jetzt',
    untitled: 'Unbenannte Automation'
  },
  fr: {
    dowShort: ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'],
    dowJoin: '/',
    daily: 'Quotidien',
    weekdays: 'Semaine',
    weekends: 'Week-end',
    weeklyPrefix: '',
    weeklyJoinSpace: false,
    oncePrefix: 'Unique · ',
    onceGeneric: 'Ponctuel',
    recurringGeneric: 'Récurrent',
    hourlyOnHour: 'Toutes les heures',
    hourlyAtMin: (mm) => `Chaque heure :${mm}`,
    everyNHoursOnHour: (n) => `Toutes les ${n} h`,
    everyNHoursAtMin: (n, mm) => `Toutes les ${n} h :${mm}`,
    everyNMins: (n) => `Toutes les ${n} min`,
    allDayEveryNMins: (n) => `Toutes les ${n} min (24h)`,
    rangeHourly: (from, to) => `${from}–${to} /h`,
    rangeEveryNMins: (from, to, step) => `${from}–${to} /${step}m`,
    disjointHourly: (ranges, mm) => `${ranges}h /h :${mm}`,
    disjointEveryNMins: (ranges, step) => `${ranges}h /${step}m`,
    timesPerDay: (dayPrefix, count) => `${dayPrefix} ${count}×`,
    soon: 'Bientôt',
    untitled: 'Automatisation sans titre'
  },
  es: {
    dowShort: ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'],
    dowJoin: '/',
    daily: 'Diario',
    weekdays: 'Laborables',
    weekends: 'Fines de semana',
    weeklyPrefix: '',
    weeklyJoinSpace: false,
    oncePrefix: 'Única · ',
    onceGeneric: 'Una vez',
    recurringGeneric: 'Recurrente',
    hourlyOnHour: 'Cada hora',
    hourlyAtMin: (mm) => `Cada hora :${mm}`,
    everyNHoursOnHour: (n) => `Cada ${n} h`,
    everyNHoursAtMin: (n, mm) => `Cada ${n} h :${mm}`,
    everyNMins: (n) => `Cada ${n} min`,
    allDayEveryNMins: (n) => `Cada ${n} min (24h)`,
    rangeHourly: (from, to) => `${from}–${to} cada hora`,
    rangeEveryNMins: (from, to, step) => `${from}–${to} cada ${step}m`,
    disjointHourly: (ranges, mm) => `${ranges}h cada hora :${mm}`,
    disjointEveryNMins: (ranges, step) => `${ranges}h cada ${step}m`,
    timesPerDay: (dayPrefix, count) => `${dayPrefix} ${count}×`,
    soon: 'Ahora',
    untitled: 'Automatización sin título'
  }
}

export interface WorkerMessages {
  invalidAutomationId: string
  invalidEnvironmentId: string
  triggered: (runId?: string) => string
  triggerFailed: (reason: string) => string
  refreshed: (enabled: number, total: number, today: number, source: string) => string
}

export const WORKER_MESSAGES: Record<SupportedLocale, WorkerMessages> = {
  en: {
    invalidAutomationId: 'Invalid automation ID',
    invalidEnvironmentId: 'Invalid environment ID',
    triggered: (id) => (id ? `Run triggered (${id.slice(0, 8)})` : 'Run triggered'),
    triggerFailed: (msg) => `Trigger failed: ${msg}`,
    refreshed: (e, t, today, src) =>
      `Automation Control refreshed: ${e}/${t} active · ${today} triggers today (${src})`
  },
  'zh-CN': {
    invalidAutomationId: '无效的自动化任务 ID',
    invalidEnvironmentId: '无效的远程环境 ID',
    triggered: (id) => (id ? `已触发执行 (${id.slice(0, 8)})` : '已触发执行'),
    triggerFailed: (msg) => `触发失败：${msg}`,
    refreshed: (e, t, today, src) =>
      `Automation Control 已刷新：${e}/${t} 启用 · 今日 ${today} 次触发 (${src})`
  },
  'zh-TW': {
    invalidAutomationId: '無效的自動化任務 ID',
    invalidEnvironmentId: '無效的遠端環境 ID',
    triggered: (id) => (id ? `已觸發執行 (${id.slice(0, 8)})` : '已觸發執行'),
    triggerFailed: (msg) => `觸發失敗：${msg}`,
    refreshed: (e, t, today, src) =>
      `Automation Control 已重新整理：${e}/${t} 啟用 · 今日 ${today} 次觸發 (${src})`
  },
  ja: {
    invalidAutomationId: '無効なオートメーション ID です',
    invalidEnvironmentId: '無効なリモート環境 ID です',
    triggered: (id) => (id ? `実行を開始しました (${id.slice(0, 8)})` : '実行を開始しました'),
    triggerFailed: (msg) => `実行に失敗しました: ${msg}`,
    refreshed: (e, t, today, src) =>
      `Automation Control を更新しました: ${e}/${t} 有効 · 本日 ${today} 回 (${src})`
  },
  ko: {
    invalidAutomationId: '유효하지 않은 자동화 ID입니다',
    invalidEnvironmentId: '유효하지 않은 원격 환경 ID입니다',
    triggered: (id) => (id ? `실행이 트리거되었습니다 (${id.slice(0, 8)})` : '실행이 트리거되었습니다'),
    triggerFailed: (msg) => `실행 실패: ${msg}`,
    refreshed: (e, t, today, src) =>
      `Automation Control 새로고침 완료: ${e}/${t} 활성 · 오늘 ${today}회 (${src})`
  },
  de: {
    invalidAutomationId: 'Ungültige Automations-ID',
    invalidEnvironmentId: 'Ungültige Umgebungs-ID',
    triggered: (id) => (id ? `Ausführung gestartet (${id.slice(0, 8)})` : 'Ausführung gestartet'),
    triggerFailed: (msg) => `Auslösen fehlgeschlagen: ${msg}`,
    refreshed: (e, t, today, src) =>
      `Automation Control aktualisiert: ${e}/${t} aktiv · ${today} Auslösungen heute (${src})`
  },
  fr: {
    invalidAutomationId: 'ID d’automatisation invalide',
    invalidEnvironmentId: 'ID d’environnement invalide',
    triggered: (id) => (id ? `Exécution lancée (${id.slice(0, 8)})` : 'Exécution lancée'),
    triggerFailed: (msg) => `Échec du lancement : ${msg}`,
    refreshed: (e, t, today, src) =>
      `Automation Control actualisé : ${e}/${t} actives · ${today} déclenchements aujourd’hui (${src})`
  },
  es: {
    invalidAutomationId: 'ID de automatización no válido',
    invalidEnvironmentId: 'ID de entorno no válido',
    triggered: (id) => (id ? `Ejecución iniciada (${id.slice(0, 8)})` : 'Ejecución iniciada'),
    triggerFailed: (msg) => `Error al ejecutar: ${msg}`,
    refreshed: (e, t, today, src) =>
      `Automation Control actualizado: ${e}/${t} activas · ${today} disparos hoy (${src})`
  }
}
