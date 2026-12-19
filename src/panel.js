// Automation Control Panel UI — Style A「精密控制室 (Linear Control Room)」
// Runs inside Orca's isolated HTML panel frame with zero external network calls.

const BOT_PALETTE = {
  'x-autopilot': { dark: '#38bdf8', light: '#0284c7' },
  'media-publisher': { dark: '#c084fc', light: '#7c3aed' },
  'x-writer': { dark: '#fbbf24', light: '#b45309' },
  'orca-bugfixer': { dark: '#34d399', light: '#047857' },
  'ai-radar': { dark: '#fb7185', light: '#be123c' },
  poteto: { dark: '#fb923c', light: '#c2410c' },
  'wechat-ops': { dark: '#4ade80', light: '#15803d' },
  'media-chief': { dark: '#818cf8', light: '#4338ca' },
  'interview-scout': { dark: '#f472b6', light: '#be185d' },
  Hermes: { dark: '#94a3b8', light: '#475569' },
  Workspace: { dark: '#94a3b8', light: '#475569' }
}

const FALLBACK_COLORS = [
  { dark: '#38bdf8', light: '#0284c7' },
  { dark: '#34d399', light: '#047857' },
  { dark: '#fbbf24', light: '#b45309' },
  { dark: '#c084fc', light: '#7c3aed' },
  { dark: '#fb7185', light: '#be123c' },
  { dark: '#818cf8', light: '#4338ca' },
  { dark: '#2dd4bf', light: '#0f766e' }
]

const state = {
  snapshot: null,
  loading: false,
  error: null,
  theme: 'dark',
  selectedHour: null,
  filter: 'all', // 'all' | 'upcoming' | 'once' | 'runs' | 'paused'
  query: '',
  openBots: new Set(),
  openBotsInitialized: false,
  confirmRunId: null,
  confirmTimer: null,
  runningIds: new Set(),
  toast: null, // { kind: 'ok' | 'error', text: string }
  toastTimer: null,
  refreshIntervalSec: 60,
  refreshTimer: null,
  clockTimer: null
}

const appEl = document.getElementById('app')

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case '&':
        return '&amp;'
      case '<':
        return '&lt;'
      case '>':
        return '&gt;'
      case '"':
        return '&quot;'
      case "'":
        return '&#39;'
      default:
        return ch
    }
  })
}

function hashString(str) {
  let h = 0
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) | 0
  }
  return Math.abs(h)
}

function getBotColor(bot) {
  const entry = BOT_PALETTE[bot] || FALLBACK_COLORS[hashString(bot || 'bot') % FALLBACK_COLORS.length]
  return state.theme === 'light' ? entry.light : entry.dark
}

function pad2(n) {
  return String(Math.floor(n)).padStart(2, '0')
}

function getNowClock(timezone) {
  const now = new Date()
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone || 'Asia/Shanghai',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23'
    }).formatToParts(now)
    const map = {}
    for (const p of parts) map[p.type] = p.value
    const hh = map.hour === '24' ? '00' : map.hour
    return {
      label: `${map.month}-${map.day} ${hh}:${map.minute}`,
      hour: Number.parseInt(hh, 10) || 0
    }
  } catch {
    return {
      label: `${pad2(now.getMonth() + 1)}-${pad2(now.getDate())} ${pad2(now.getHours())}:${pad2(now.getMinutes())}`,
      hour: now.getHours()
    }
  }
}

function formatCountdown(targetMs) {
  if (typeof targetMs !== 'number' || !Number.isFinite(targetMs)) return '--'
  const diffMin = Math.round((targetMs - Date.now()) / 60000)
  if (diffMin <= -5) {
    const past = Math.abs(diffMin)
    if (past < 60) return `-${past}m`
    const ph = Math.floor(past / 60)
    return ph < 24 ? `-${ph}h` : `-${Math.floor(ph / 24)}d`
  }
  if (diffMin <= 0) return '即将'
  if (diffMin < 60) return `+${diffMin}m`
  const h = Math.floor(diffMin / 60)
  const m = diffMin % 60
  if (h < 24) return m > 0 ? `+${h}h${m}m` : `+${h}h`
  return `+${Math.floor(h / 24)}d`
}

function statusClass(status) {
  const s = String(status || '').toLowerCase()
  if (s === 'completed' || s === 'succeeded' || s === 'ok') return 'ok'
  if (s === 'dispatched' || s === 'running' || s === 'queued') return 'disp'
  if (s === 'failed' || s === 'dispatch_failed' || s === 'error' || s === 'errored' || s === 'timeout') {
    return 'fail'
  }
  return 'other'
}

function statusLabel(status) {
  const s = String(status || '').toLowerCase()
  if (s === 'completed') return '完成'
  if (s === 'dispatched') return '执行中'
  if (s === 'running') return '运行中'
  if (s === 'queued') return '排队中'
  if (s === 'dispatch_failed') return '派发失败'
  if (s === 'failed' || s === 'error') return '失败'
  if (s === 'cancelled') return '已取消'
  if (s === 'skipped') return '已跳过'
  return status || '未知'
}

function matchesQuery(fields, q) {
  if (!q) return true
  const needle = q.toLowerCase()
  return fields.some((f) => String(f || '').toLowerCase().includes(needle))
}

function detectInitialTheme() {
  const html = document.documentElement
  if (html.classList.contains('light') || html.dataset.theme === 'light') return 'light'
  return 'dark'
}

function applyTheme(colorScheme) {
  const next = colorScheme === 'light' ? 'light' : 'dark'
  state.theme = next
  document.documentElement.dataset.theme = next
  document.documentElement.classList.toggle('light', next === 'light')
  document.documentElement.classList.toggle('dark', next === 'dark')
  if (state.snapshot) render()
}

function showToast(kind, text) {
  state.toast = { kind, text }
  if (state.toastTimer) clearTimeout(state.toastTimer)
  state.toastTimer = setTimeout(() => {
    state.toast = null
    render()
  }, 4500)
  render()
}

function clearRunConfirm() {
  state.confirmRunId = null
  if (state.confirmTimer) {
    clearTimeout(state.confirmTimer)
    state.confirmTimer = null
  }
}

function persistOpenBots() {
  if (typeof window.orca !== 'undefined' && window.orca.storage) {
    window.orca.storage.set('openBots', [...state.openBots]).catch(() => {})
  }
}

function renderRunButton(automationId, canRun) {
  const isRunning = state.runningIds.has(automationId)
  const isConfirming = state.confirmRunId === automationId
  if (!canRun) {
    return `<button class="ac-run-btn" type="button" disabled title="立即执行需本地 CLI 模式">运行</button>`
  }
  if (isRunning) {
    return `<button class="ac-run-btn busy" type="button" disabled>执行中…</button>`
  }
  if (isConfirming) {
    return `<button class="ac-run-btn confirm" type="button" data-run-id="${esc(automationId)}" title="再次点击立即触发此任务">确认执行?</button>`
  }
  return `<button class="ac-run-btn" type="button" data-run-id="${esc(automationId)}" title="安全两步确认后立即触发">运行</button>`
}

function renderSparkline(statuses) {
  const bars = []
  for (let i = 0; i < 6; i++) {
    const st = statuses[i]
    if (!st) {
      bars.push('<i class="empty"></i>')
    } else {
      const cls = statusClass(st)
      const sparkCls = cls === 'disp' ? 'disp' : cls === 'fail' ? 'fail' : ''
      bars.push(`<i class="${sparkCls}" title="${esc(statusLabel(st))}"></i>`)
    }
  }
  return `<span class="ac-spark" title="最近 6 次执行状态">${bars.join('')}</span>`
}

function renderTaskRow(item, canRun, options = {}) {
  const isPaused = !item.enabled
  const cdClass = isPaused ? 'paused' : item.kind === 'once' ? 'once' : ''
  const cdText = isPaused ? '已暂停' : formatCountdown(item.nextTs)
  const botCol = getBotColor(item.bot)
  const subParts = [
    `<span style="color:${botCol};font-weight:500">${esc(item.bot)}</span>`,
    '<span class="ac-sep">·</span>',
    `<span class="mono">${esc(options.showSchedule ? item.scheduleHuman : item.nextLabel)}</span>`
  ]
  if (!isPaused && !options.showSchedule) {
    subParts.push('<span class="ac-sep">·</span>')
    subParts.push(`<span>${item.kind === 'once' ? '一次性' : '周期'}</span>`)
  } else if (isPaused && item.schedule) {
    subParts.push('<span class="ac-sep">·</span>')
    subParts.push(`<span class="mono">${esc(item.schedule)}</span>`)
  }

  return `
    <div class="ac-row${isPaused ? ' paused' : ''}">
      <div class="ac-cd mono ${cdClass}" data-countdown-ts="${isPaused ? '' : item.nextTs ?? ''}">${esc(cdText)}</div>
      <div class="ac-row-main">
        <div class="ac-row-name" title="${esc(item.name)}">${esc(item.name)}</div>
        <div class="ac-row-sub">${subParts.join('')}</div>
      </div>
      ${isPaused ? '' : renderRunButton(item.id, canRun)}
    </div>`
}

function renderBotFleet(botGroups, canRun, q) {
  const filteredGroups = botGroups
    .map((g) => {
      if (!q) return g
      if (matchesQuery([g.bot], q)) return g
      const matchedAutos = g.automations.filter((a) =>
        matchesQuery([a.name, a.bot, a.schedule, a.scheduleHuman], q)
      )
      if (matchedAutos.length === 0) return null
      return { ...g, automations: matchedAutos, automationCount: matchedAutos.length }
    })
    .filter(Boolean)

  if (filteredGroups.length === 0) {
    return '<div class="ac-empty-box">没有匹配的 Bot 舰队任务</div>'
  }

  return filteredGroups
    .map((g) => {
      const isOpen = Boolean(q) || state.openBots.has(g.bot)
      const col = getBotColor(g.bot)
      const subRows = g.automations
        .map((a) => {
          const stCls = a.lastRunStatus ? statusClass(a.lastRunStatus) : ''
          const stTitle = a.lastRunStatus ? `最近执行：${statusLabel(a.lastRunStatus)}` : '暂无执行记录'
          return `
            <div class="ac-subtask">
              <div class="ac-subtask-main">
                <div class="ac-subtask-name" title="${esc(a.name)}">
                  <span class="ac-st-dot ${stCls}" title="${esc(stTitle)}"></span>
                  <span class="ac-subtask-name-txt">${esc(a.name)}</span>
                </div>
                <div class="ac-subtask-meta mono">
                  <span>${esc(a.scheduleHuman)}</span>
                  ${a.nextLabel && a.nextLabel !== '--' ? `<span>· 下次 ${esc(a.nextLabel)}</span>` : ''}
                </div>
              </div>
              ${renderRunButton(a.id, canRun)}
            </div>`
        })
        .join('')

      return `
        <div class="ac-bot-grp${isOpen ? ' open' : ''}" data-bot-group="${esc(g.bot)}">
          <button class="ac-bot-hdr" type="button" data-toggle-bot="${esc(g.bot)}" aria-expanded="${isOpen}">
            <div class="ac-bot-left">
              <span class="ac-dot" style="background:${col}"></span>
              <span class="ac-bot-name">${esc(g.bot)}</span>
              <span class="ac-bot-cnt mono">${g.automationCount} 条</span>
            </div>
            <div class="ac-bot-right">
              <span class="mono">${g.todayTriggerCount} 次/日</span>
              ${renderSparkline(g.recentRunStatuses)}
              <span class="ac-chev">▸</span>
            </div>
          </button>
          <div class="ac-bot-body">${subRows}</div>
        </div>`
    })
    .join('')
}

function renderRecentRuns(runs, q) {
  const filtered = runs.filter((r) =>
    matchesQuery([r.automationName, r.bot, r.status, r.error, r.outputPreview], q)
  )
  if (filtered.length === 0) {
    return '<div class="ac-empty-box">暂无近期执行记录</div>'
  }
  return `
    <div class="ac-list">
      ${filtered
        .map((r) => {
          const cls = statusClass(r.status)
          const botCol = getBotColor(r.bot)
          return `
            <div class="ac-run-card">
              <div class="ac-run-top">
                <div class="ac-run-left">
                  <span class="ac-run-status ${cls}">${esc(statusLabel(r.status))}</span>
                  <span class="ac-run-title" title="${esc(r.automationName)}">${esc(r.automationName)}</span>
                </div>
                <span class="mono" style="font-size:10px;color:var(--ac-fg-dim);flex-shrink:0">${esc(r.timeLabel)}</span>
              </div>
              <div class="ac-run-meta">
                <span style="color:${botCol};font-weight:500">${esc(r.bot)}</span>
                <span class="mono">${r.runNumber ? `#${r.runNumber}` : ''}${r.trigger ? ` · ${esc(r.trigger)}` : ''}</span>
              </div>
              ${r.error ? `<div class="ac-run-error">${esc(r.error)}</div>` : ''}
              ${!r.error && r.outputPreview ? `<div class="ac-run-preview">${esc(r.outputPreview)}</div>` : ''}
            </div>`
        })
        .join('')}
    </div>`
}

function renderHeatmap(snap, nowHour) {
  const buckets = snap.hourBuckets || []
  const maxCount = Math.max(snap.summary.peakHourCount || 0, 1)
  const selectedHour =
    typeof state.selectedHour === 'number' && state.selectedHour >= 0 && state.selectedHour < 24
      ? state.selectedHour
      : snap.summary.peakHour

  const barsHtml = buckets
    .map((b) => {
      const pct = b.count === 0 ? 7 : Math.max(18, Math.round((b.count / maxCount) * 100))
      let barCls = 'ac-bar'
      if (b.count >= 6) barCls += ' peak'
      else if (b.count >= 4) barCls += ' high'
      else if (b.count >= 2) barCls += ' mid'
      else if (b.count === 1) barCls += ' low'

      const colCls =
        'ac-bar-col' +
        (b.hour === selectedHour ? ' selected' : '') +
        (b.hour === nowHour ? ' now' : '')

      return `
        <button
          type="button"
          class="${colCls}"
          data-hour="${b.hour}"
          title="${pad2(b.hour)}:00 · ${b.count} 次触发${b.sameMinuteCollision ? '（同分并发）' : ''}"
          aria-label="${pad2(b.hour)}时 ${b.count}次触发"
        >
          <span class="${barCls}" style="height:${pct}%"></span>
        </button>`
    })
    .join('')

  const activeBucket = buckets[selectedHour] || { hour: selectedHour, count: 0, triggers: [] }
  const minCounts = new Map()
  for (const t of activeBucket.triggers) {
    minCounts.set(t.minute, (minCounts.get(t.minute) || 0) + 1)
  }

  const hdRows = activeBucket.triggers.length
    ? activeBucket.triggers
        .map((t) => {
          const isCollide = (minCounts.get(t.minute) || 0) >= 2
          const col = getBotColor(t.bot)
          return `
            <div class="ac-hd-row">
              <span class="ac-hd-time mono${isCollide ? ' collide' : ''}">${esc(t.timeLabel)}</span>
              <span class="ac-bot-tag" style="color:${col}" title="${esc(t.bot)}">${esc(t.bot)}</span>
              <span class="ac-hd-name" title="${esc(t.name)}">${esc(t.name)}</span>
              ${t.kind === 'once' ? '<span class="ac-once-mini">一次</span>' : ''}
            </div>`
        })
        .join('')
    : '<div class="ac-empty-inline">该时段无排期触发（静默窗口）</div>'

  return `
    <div class="ac-sec-hdr" id="ac-heatmap-sec">
      <span>24h 触发热力密度（点击穿透）</span>
      <span class="ac-sec-meta peak mono">峰值 ${snap.summary.peakHourCount} 次/h</span>
    </div>
    <div class="ac-heat-box">
      <div class="ac-bars">${barsHtml}</div>
      <div class="ac-axis-row mono">
        <span>00h</span><span>06h</span><span>12h</span><span>18h</span><span>23h</span>
      </div>
      <div class="ac-axis-legend mono">
        <span class="ac-legend-dot"><i style="background:var(--ac-bar-peak)"></i>峰值 ${pad2(snap.summary.peakHour)}h</span>
        <span class="ac-legend-dot"><i style="background:var(--ac-cyan)"></i>当前 ${pad2(nowHour)}h</span>
      </div>
      <div class="ac-hour-detail">
        <div class="ac-hd-title">
          <span class="mono">${pad2(selectedHour)}:00 – ${pad2(selectedHour)}:59</span>
          <span class="ac-hd-badges">
            ${activeBucket.sameMinuteCollision ? '<span class="ac-pill-warn">同分并发</span>' : ''}
            <span class="mono" style="color:${activeBucket.count >= 4 ? 'var(--ac-amber-fg)' : 'var(--ac-fg-dim)'}">${activeBucket.count} 次触发</span>
          </span>
        </div>
        <div class="ac-hd-list">${hdRows}</div>
      </div>
    </div>`
}

function render() {
  if (!state.snapshot) {
    if (state.error) {
      appEl.innerHTML = `
        <div class="ac-head">
          <div class="ac-title"><span class="ac-pulse"></span><span class="ac-title-text">Automation Control</span></div>
          <button class="ac-icon-btn" type="button" data-action="refresh" title="重试">${refreshIconSvg()}</button>
        </div>
        <div class="ac-banner error">${esc(state.error)}</div>`
      bindEvents()
      return
    }
    return
  }

  const snap = state.snapshot
  const sum = snap.summary
  const clock = getNowClock(snap.timezone)
  const canRun = snap.source === 'cli-enriched'
  const q = state.query.trim()

  const filteredUpcoming = snap.upcoming.filter((a) =>
    matchesQuery([a.name, a.bot, a.schedule, a.scheduleHuman], q)
  )
  const filteredOnce = snap.onceQueue.filter((a) =>
    matchesQuery([a.name, a.bot, a.nextLabel], q)
  )
  const filteredPaused = snap.paused.filter((a) =>
    matchesQuery([a.name, a.bot, a.schedule, a.scheduleHuman], q)
  )

  const sourceLabel = snap.source === 'cli-enriched' ? 'CLI' : 'Host'
  const sourceTitle =
    snap.source === 'cli-enriched'
      ? '本地 Orca CLI 增强模式（含 Bot 归属与运行历史）'
      : `Host API 降级模式：${snap.fallbackReason || '本地 CLI 不可用'}`

  let mainBodyHtml = ''

  if (state.filter === 'all') {
    const previewNext = filteredUpcoming.slice(0, 6)
    const nextRowsHtml = previewNext.length
      ? previewNext.map((a) => renderTaskRow(a, canRun)).join('')
      : '<div class="ac-empty-box">当前无匹配的即将执行任务</div>'

    const showMoreBtn =
      filteredUpcoming.length > 6
        ? `<button class="ac-more-link" type="button" data-filter="upcoming">全部 ${filteredUpcoming.length} 条 →</button>`
        : `<span>${snap.onceQueue.length} 条预约排队</span>`

    mainBodyHtml = `
      <div class="ac-wide-grid">
        <div>
          <div class="ac-sec-hdr">
            <span>即将执行 · Next Up</span>
            <span class="ac-sec-meta">${showMoreBtn}</span>
          </div>
          <div class="ac-list">${nextRowsHtml}</div>
        </div>
        <div>
          <div class="ac-sec-hdr">
            <span>按 Bot 舰队分布</span>
            <span class="ac-sec-meta">${sum.pausedCount} 条已暂停</span>
          </div>
          ${renderBotFleet(snap.botGroups, canRun, q)}
        </div>
      </div>`
  } else if (state.filter === 'upcoming') {
    mainBodyHtml = `
      <div class="ac-sec-hdr">
        <span>即将执行队列 · Next Up</span>
        <span class="ac-sec-meta mono">${filteredUpcoming.length} 条</span>
      </div>
      <div class="ac-list">
        ${
          filteredUpcoming.length
            ? filteredUpcoming.map((a) => renderTaskRow(a, canRun)).join('')
            : '<div class="ac-empty-box">没有匹配的即将执行任务</div>'
        }
      </div>`
  } else if (state.filter === 'once') {
    mainBodyHtml = `
      <div class="ac-sec-hdr">
        <span>一次性预约队列 · One-Shot</span>
        <span class="ac-sec-meta mono">${filteredOnce.length} 条</span>
      </div>
      <div class="ac-list">
        ${
          filteredOnce.length
            ? filteredOnce.map((a) => renderTaskRow(a, canRun)).join('')
            : '<div class="ac-empty-box">当前无一次性预约任务</div>'
        }
      </div>`
  } else if (state.filter === 'runs') {
    mainBodyHtml = `
      <div class="ac-sec-hdr">
        <span>近期运行记录 · Recent Runs</span>
        <span class="ac-sec-meta mono">最新 ${snap.recentRuns.length} 条${sum.recentFailedCount > 0 ? ` · ${sum.recentFailedCount} 异常` : ''}</span>
      </div>
      ${renderRecentRuns(snap.recentRuns, q)}`
  } else if (state.filter === 'paused') {
    mainBodyHtml = `
      <div class="ac-sec-hdr">
        <span>已暂停任务 · Paused</span>
        <span class="ac-sec-meta mono">${filteredPaused.length} 条</span>
      </div>
      <div class="ac-list">
        ${
          filteredPaused.length
            ? filteredPaused.map((a) => renderTaskRow(a, false, { showSchedule: true })).join('')
            : '<div class="ac-empty-box">没有已暂停的任务</div>'
        }
      </div>`
  }

  const hostFallbackBanner =
    snap.source === 'host-api'
      ? `<div class="ac-banner warn">Host API 模式 · Bot 归属、运行历史与立即触发需本地 CLI</div>`
      : ''

  const toastBanner = state.toast
    ? `<div class="ac-banner ${state.toast.kind === 'error' ? 'error' : 'ok'}">${esc(state.toast.text)}</div>`
    : ''

  const chips = [
    { id: 'all', label: '全部', count: null },
    { id: 'upcoming', label: '即将执行', count: snap.upcoming.length },
    { id: 'once', label: '预约', count: sum.onceCount },
    { id: 'runs', label: '运行', count: snap.recentRuns.length },
    { id: 'paused', label: '暂停', count: sum.pausedCount }
  ]

  appEl.innerHTML = `
    <header class="ac-head">
      <div class="ac-title">
        <span class="ac-pulse"></span>
        <span class="ac-title-text">Automation Control</span>
      </div>
      <div class="ac-head-right">
        <span class="ac-source mono${snap.source === 'host-api' ? ' host' : ''}" title="${esc(sourceTitle)}">
          <span class="ac-source-dot"></span>${sourceLabel}
        </span>
        <span class="ac-clock mono" id="ac-clock">${esc(clock.label)}</span>
        <button
          class="ac-icon-btn${state.loading ? ' spinning' : ''}"
          type="button"
          data-action="refresh"
          title="立即刷新快照"
          aria-label="刷新"
        >${refreshIconSvg()}</button>
      </div>
    </header>

    ${hostFallbackBanner}
    ${toastBanner}

    <section class="ac-kpis" aria-label="关键指标">
      <button type="button" class="ac-kpi" data-kpi="enabled" title="查看全部启用任务">
        <div class="ac-kpi-label">启用任务</div>
        <div class="ac-kpi-val mono">${sum.enabledCount}<span class="ac-kpi-sub">/${sum.totalCount}</span></div>
      </button>
      <button type="button" class="ac-kpi" data-kpi="today" title="定位到 24h 热力图">
        <div class="ac-kpi-label">今日触发</div>
        <div class="ac-kpi-val mono">${sum.todayTriggerCount}<span class="ac-kpi-sub">次</span></div>
      </button>
      <button type="button" class="ac-kpi" data-kpi="live" title="查看近期运行记录">
        <div class="ac-kpi-label">执行中</div>
        <div class="ac-kpi-val mono${sum.liveRunningCount > 0 ? ' live' : ''}">${sum.liveRunningCount}</div>
      </button>
      <button type="button" class="ac-kpi" data-kpi="peak" title="穿透查看撞车峰值时段">
        <div class="ac-kpi-label">撞车峰值</div>
        <div class="ac-kpi-val mono${sum.peakHourCount >= 4 ? ' warn' : ''}">${pad2(sum.peakHour)}:00</div>
      </button>
    </section>

    ${renderHeatmap(snap, clock.hour)}

    <section class="ac-controls">
      <div class="ac-search-wrap">
        <span class="ac-search-ico">${searchIconSvg()}</span>
        <input
          id="ac-search"
          class="ac-search"
          type="text"
          value="${esc(state.query)}"
          placeholder="筛选任务名 / Bot / 规则…"
          autocomplete="off"
          spellcheck="false"
        />
        ${state.query ? '<button type="button" class="ac-search-clear" data-action="clear-search" title="清空搜索">×</button>' : ''}
      </div>
      <div class="ac-chips" role="tablist">
        ${chips
          .map(
            (c) => `
          <button
            type="button"
            role="tab"
            aria-selected="${state.filter === c.id}"
            class="ac-chip${state.filter === c.id ? ' active' : ''}"
            data-filter="${c.id}"
          >
            <span>${c.label}</span>
            ${c.count !== null ? `<span class="ac-chip-cnt mono">${c.count}</span>` : ''}
          </button>`
          )
          .join('')}
      </div>
    </section>

    <main>${mainBodyHtml}</main>
  `

  bindEvents()
}

function refreshIconSvg() {
  return '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>'
}

function searchIconSvg() {
  return '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>'
}

function bindEvents() {
  const refreshBtn = appEl.querySelector('[data-action="refresh"]')
  if (refreshBtn) {
    refreshBtn.addEventListener('click', () => {
      void fetchSnapshot(true)
    })
  }

  const clearBtn = appEl.querySelector('[data-action="clear-search"]')
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      state.query = ''
      render()
    })
  }

  const searchInput = appEl.querySelector('#ac-search')
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      const target = e.target
      const pos = target.selectionStart
      state.query = target.value
      render()
      const nextInput = appEl.querySelector('#ac-search')
      if (nextInput) {
        nextInput.focus()
        if (typeof pos === 'number') nextInput.setSelectionRange(pos, pos)
      }
    })
  }

  appEl.querySelectorAll('[data-hour]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedHour = Number(btn.dataset.hour)
      render()
    })
  })

  appEl.querySelectorAll('[data-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      clearRunConfirm()
      state.filter = btn.dataset.filter
      render()
    })
  })

  appEl.querySelectorAll('[data-kpi]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const k = btn.dataset.kpi
      if (k === 'enabled') {
        state.filter = 'all'
        render()
      } else if (k === 'today') {
        const sec = document.getElementById('ac-heatmap-sec')
        if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
      } else if (k === 'live') {
        state.filter = 'runs'
        render()
      } else if (k === 'peak' && state.snapshot) {
        state.selectedHour = state.snapshot.summary.peakHour
        render()
      }
    })
  })

  appEl.querySelectorAll('[data-toggle-bot]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const bot = btn.dataset.toggleBot
      if (state.openBots.has(bot)) state.openBots.delete(bot)
      else state.openBots.add(bot)
      persistOpenBots()
      render()
    })
  })

  appEl.querySelectorAll('[data-run-id]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation()
      const id = btn.dataset.runId
      if (!id || state.runningIds.has(id)) return
      if (state.confirmRunId !== id) {
        clearRunConfirm()
        state.confirmRunId = id
        state.confirmTimer = setTimeout(() => {
          state.confirmRunId = null
          render()
        }, 4000)
        render()
        return
      }
      clearRunConfirm()
      void triggerRunNow(id)
    })
  })
}

async function triggerRunNow(automationId) {
  if (typeof window.orca === 'undefined') return
  state.runningIds.add(automationId)
  render()
  try {
    const res = await window.orca.plugin.request('runNow', { automationId })
    if (res && res.ok) {
      showToast('ok', res.message || '已触发执行')
      void fetchSnapshot(true)
    } else {
      showToast('error', (res && res.message) || '触发失败')
    }
  } catch (err) {
    showToast('error', `触发失败：${err && err.message ? err.message : String(err)}`)
  } finally {
    state.runningIds.delete(automationId)
    render()
  }
}

function applySnapshot(snap) {
  state.snapshot = snap
  state.error = null
  if (state.selectedHour === null && snap && snap.summary) {
    state.selectedHour = snap.summary.peakHour
  }
  if (!state.openBotsInitialized && snap && Array.isArray(snap.botGroups) && snap.botGroups.length > 0) {
    state.openBots.add(snap.botGroups[0].bot)
    state.openBotsInitialized = true
  }
  render()
}

async function fetchSnapshot(force = false) {
  if (typeof window.orca === 'undefined') return
  if (state.loading && !force) return
  state.loading = true
  render()
  try {
    const snap = await window.orca.plugin.request('snapshot', { force })
    applySnapshot(snap)
  } catch (err) {
    state.error = `加载自动化数据失败：${err && err.message ? err.message : String(err)}`
    render()
  } finally {
    state.loading = false
    render()
  }
}

function scheduleAutoRefresh() {
  if (state.refreshTimer) clearInterval(state.refreshTimer)
  const intervalMs = Math.max(15, Math.min(600, Number(state.refreshIntervalSec) || 60)) * 1000
  state.refreshTimer = setInterval(() => {
    void fetchSnapshot(false)
  }, intervalMs)
}

function startLocalTicker() {
  if (state.clockTimer) clearInterval(state.clockTimer)
  state.clockTimer = setInterval(() => {
    if (!state.snapshot) return
    const clockEl = document.getElementById('ac-clock')
    if (clockEl) {
      clockEl.textContent = getNowClock(state.snapshot.timezone).label
    }
    appEl.querySelectorAll('[data-countdown-ts]').forEach((el) => {
      const raw = el.dataset.countdownTs
      if (!raw) return
      const ts = Number(raw)
      if (Number.isFinite(ts)) {
        el.textContent = formatCountdown(ts)
      }
    })
  }, 30000)
}

async function bootstrap() {
  applyTheme(detectInitialTheme())

  // Watch <html> class changes from Orca frame shell as backup
  const obs = new MutationObserver(() => {
    const next = document.documentElement.classList.contains('light') ? 'light' : 'dark'
    if (next !== state.theme) {
      state.theme = next
      document.documentElement.dataset.theme = next
      if (state.snapshot) render()
    }
  })
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })

  // Standalone visual preview mode (used only when opened outside Orca for screenshot QA)
  if (typeof window.orca === 'undefined') {
    if (window.__AUTOMATION_CONTROL_PREVIEW__) {
      const preview = window.__AUTOMATION_CONTROL_PREVIEW__
      if (preview.theme) applyTheme(preview.theme)
      if (preview.filter) state.filter = preview.filter
      applySnapshot(preview.snapshot)
    }
    return
  }

  // Subscribe to Orca theme events
  window.orca.on('theme', (payload) => {
    if (payload && payload.colorScheme) {
      applyTheme(payload.colorScheme)
    }
  })

  // Subscribe to worker-pushed snapshot updates (e.g. from command palette refresh)
  window.orca.plugin.on('snapshot.updated', (snap) => {
    if (snap && snap.summary) {
      applySnapshot(snap)
      showToast('ok', '快照已通过命令面板刷新')
    }
  })

  // Read plugin settings & persisted UI preferences
  try {
    const [intervalVal, showPausedVal, savedOpenBots, cachedSnap] = await Promise.all([
      window.orca.settings.get('refreshIntervalSeconds').catch(() => 60),
      window.orca.settings.get('showPausedByDefault').catch(() => false),
      window.orca.storage.get('openBots').catch(() => null),
      window.orca.storage.get('lastSnapshot').catch(() => null)
    ])

    if (typeof intervalVal === 'number' && Number.isFinite(intervalVal)) {
      state.refreshIntervalSec = intervalVal
    }
    if (showPausedVal === true) {
      state.filter = 'paused'
    }
    if (Array.isArray(savedOpenBots)) {
      state.openBots = new Set(savedOpenBots.filter((v) => typeof v === 'string'))
      state.openBotsInitialized = true
    }
    if (cachedSnap && typeof cachedSnap === 'object' && cachedSnap.summary) {
      applySnapshot(cachedSnap)
    }
  } catch {
    // Ignore storage/settings bootstrap issues and proceed with live fetch
  }

  // React to settings updates live
  if (window.orca.settings && typeof window.orca.settings.onDidChange === 'function') {
    window.orca.settings.onDidChange(({ key }) => {
      if (key === 'refreshIntervalSeconds') {
        window.orca.settings
          .get('refreshIntervalSeconds')
          .then((val) => {
            if (typeof val === 'number' && Number.isFinite(val)) {
              state.refreshIntervalSec = val
              scheduleAutoRefresh()
            }
          })
          .catch(() => {})
      }
    })
  }

  startLocalTicker()
  scheduleAutoRefresh()
  await fetchSnapshot(true)
}

void bootstrap()
