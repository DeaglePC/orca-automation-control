// Automation Control Panel UI — Linear Control Room (Dark & Light, 8 Languages, Multi-Machine)
// Runs inside Orca's isolated HTML panel frame with zero external network calls.

const BOT_PALETTE_FIXED = {
  Workspace: { dark: '#94a3b8', light: '#475569' }
}

const BOT_PALETTE_CYCLE = [
  { dark: '#38bdf8', light: '#0284c7' },
  { dark: '#c084fc', light: '#7c3aed' },
  { dark: '#fbbf24', light: '#b45309' },
  { dark: '#34d399', light: '#047857' },
  { dark: '#fb7185', light: '#be123c' },
  { dark: '#fb923c', light: '#c2410c' },
  { dark: '#818cf8', light: '#4338ca' },
  { dark: '#2dd4bf', light: '#0f766e' }
]

const LANG_KEYS = ['en', 'zh-CN', 'zh-TW', 'ja', 'ko', 'de', 'fr', 'es']

const TRANSLATIONS = {
  connecting: [
    'Connecting to Automation Control…',
    '正在连接 Automation Control…',
    '正在連線至 Automation Control…',
    'Automation Control に接続中…',
    'Automation Control에 연결 중…',
    'Verbindung zu Automation Control…',
    'Connexion à Automation Control…',
    'Conectando con Automation Control…'
  ],
  retry: ['Retry', '重试', '重試', '再試行', '다시 시도', 'Erneut versuchen', 'Réessayer', 'Reintentar'],
  refresh: ['Refresh', '刷新', '重新整理', '更新', '새로고침', 'Aktualisieren', 'Actualiser', 'Actualizar'],
  refreshNow: [
    'Refresh snapshot now',
    '立即刷新快照',
    '立即重新整理快照',
    'スナップショットを今すぐ更新',
    '스냅샷 지금 새로고침',
    'Snapshot jetzt aktualisieren',
    'Actualiser le snapshot',
    'Actualizar instantánea ahora'
  ],
  sourceCliTitle: [
    'Local Orca CLI enriched mode (includes bot ownership, remote environments & run history)',
    '本地 Orca CLI 增强模式（含 Bot 归属、远程环境与运行历史）',
    '本機 Orca CLI 增強模式（含 Bot 歸屬、遠端環境與執行記錄）',
    'ローカル Orca CLI 拡張モード（Bot 帰属・リモート環境・履歴を含む）',
    '로컬 Orca CLI 확장 모드 (Bot 소유권, 원격 환경 및 실행 기록 포함)',
    'Lokaler Orca-CLI-Modus (inkl. Bots, Remote-Umgebungen & Verlauf)',
    'Mode CLI Orca local (bots, environnements distants et historique)',
    'Modo CLI local de Orca (bots, entornos remotos e historial)'
  ],
  sourceHostPrefix: [
    'Host API fallback mode: ',
    'Host API 降级模式：',
    'Host API 降級模式：',
    'Host API フォールバック: ',
    'Host API 폴백 모드: ',
    'Host-API-Fallback: ',
    'Mode de secours Host API : ',
    'Modo alternativo Host API: '
  ],
  cliUnavailable: [
    'Local CLI unavailable',
    '本地 CLI 不可用',
    '本機 CLI 無法使用',
    'ローカル CLI が利用できません',
    '로컬 CLI를 사용할 수 없음',
    'Lokale CLI nicht verfügbar',
    'CLI locale indisponible',
    'CLI local no disponible'
  ],
  hostFallbackBanner: [
    'Host API mode · Bot ownership, remote environments, run history & Run Now require local CLI',
    'Host API 模式 · Bot 归属、远程环境、运行历史与立即触发需本地 CLI',
    'Host API 模式 · Bot 歸屬、遠端環境、執行記錄與立即執行需本機 CLI',
    'Host API モード · Bot 帰属・リモート環境・履歴・即時実行にはローカル CLI が必要です',
    'Host API 모드 · Bot 정보, 원격 환경, 실행 기록 및 즉시 실행은 로컬 CLI가 필요합니다',
    'Host-API-Modus · Bots, Remote-Umgebungen, Verlauf & Sofortstart erfordern lokale CLI',
    'Mode Host API · Bots, environnements distants, historique et lancement nécessitent la CLI',
    'Modo Host API · Bots, entornos remotos, historial y ejecución requieren la CLI local'
  ],
  envSwitcherAria: [
    'Machines and remote environments',
    '机器与远程环境切换',
    '機器與遠端環境切換',
    'マシンとリモート環境',
    '머신 및 원격 환경 전환',
    'Maschinen und Remote-Umgebungen',
    'Machines et environnements distants',
    'Máquinas y entornos remotos'
  ],
  envAllMachines: [
    'All Machines',
    '全部机器',
    '全部機器',
    '全マシン',
    '전체 머신',
    'Alle Maschinen',
    'Toutes les machines',
    'Todas las máquinas'
  ],
  envLocalTag: ['Local', '本机', '本機', 'ローカル', '로컬', 'Lokal', 'Local', 'Local'],
  envOffline: ['Offline', '离线', '離線', 'オフライン', '오프라인', 'Offline', 'Hors ligne', 'Sin conexión'],
  envOfflineBannerPrefix: [
    'Remote machine unreachable: ',
    '远程机器暂不可达：',
    '遠端機器暫時無法連線：',
    'リモートマシンに接続できません: ',
    '원격 머신에 연결할 수 없음: ',
    'Remote-Maschine nicht erreichbar: ',
    'Machine distante inaccessible : ',
    'Máquina remota inaccesible: '
  ],
  kpiAria: [
    'Key metrics',
    '关键指标',
    '關鍵指標',
    '主要指標',
    '핵심 지표',
    'Kennzahlen',
    'Indicateurs clés',
    'Métricas clave'
  ],
  kpiActive: ['Active', '启用任务', '啟用任務', '有効タスク', '활성 작업', 'Aktiv', 'Actives', 'Activas'],
  kpiActiveTip: [
    'Show all enabled automations',
    '查看全部启用任务',
    '檢視全部啟用任務',
    '有効なオートメーションをすべて表示',
    '모든 활성 자동화 보기',
    'Alle aktiven Automationen anzeigen',
    'Afficher toutes les automatisations actives',
    'Ver todas las automatizaciones activas'
  ],
  kpiToday: ['Today', '今日触发', '今日觸發', '本日実行', '오늘 예정', 'Heute', 'Aujourd’hui', 'Hoy'],
  kpiTodayUnit: ['runs', '次', '次', '回', '회', '×', '×', '×'],
  kpiTodayTip: [
    'Jump to 24h trigger heatmap',
    '定位到 24h 热力图',
    '跳至 24h 熱力圖',
    '24時間ヒートマップへ移動',
    '24시간 히트맵으로 이동',
    'Zur 24h-Heatmap springen',
    'Aller à la carte 24h',
    'Ir al mapa de calor 24h'
  ],
  kpiLive: ['Live', '执行中', '執行中', '実行中', '실행 중', 'Aktiv jetzt', 'En cours', 'En curso'],
  kpiLiveTip: [
    'Inspect recent run history',
    '查看近期运行记录',
    '檢視近期執行記錄',
    '最近の実行履歴を表示',
    '최근 실행 기록 보기',
    'Letzte Ausführungen anzeigen',
    'Voir les exécutions récentes',
    'Ver ejecuciones recientes'
  ],
  kpiPeak: ['Peak Hour', '撞车峰值', '尖峰時段', 'ピーク時間', '피크 시간', 'Spitzenzeit', 'Pic horaire', 'Hora pico'],
  kpiPeakTip: [
    'Inspect peak concurrency hour',
    '穿透查看撞车峰值时段',
    '檢視尖峰併發時段',
    'ピーク時の同時実行を確認',
    '최대 동시 실행 시간대 보기',
    'Spitzenstunde prüfen',
    'Inspecter l’heure de pic',
    'Inspeccionar hora pico'
  ],
  heatmapTitle: [
    '24h Trigger Density (Click to Inspect)',
    '24h 触发热力密度（点击穿透）',
    '24h 觸發熱力密度（點擊檢視）',
    '24時間トリガー密度（クリックで詳細）',
    '24시간 트리거 밀도 (클릭하여 상세 보기)',
    '24h-Auslösedichte (Klicken für Details)',
    'Densité 24h (cliquer pour inspecter)',
    'Densidad 24h (clic para inspeccionar)'
  ],
  peakRate: ['Peak', '峰值', '尖峰', 'ピーク', '피크', 'Spitze', 'Pic', 'Pico'],
  perHour: ['/h', ' 次/h', ' 次/h', '回/h', '회/h', '/Std.', '/h', '/h'],
  legendPeak: ['Peak', '峰值', '尖峰', 'ピーク', '피크', 'Spitze', 'Pic', 'Pico'],
  legendNow: ['Now', '当前', '目前', '現在', '현재', 'Jetzt', 'Actuel', 'Ahora'],
  collisionBadge: [
    'Same-min collision',
    '同分并发',
    '同分併發',
    '同時刻衝突',
    '동시 분 충돌',
    'Minuten-Kollision',
    'Collision même min',
    'Colisión mismo min'
  ],
  triggersUnit: ['triggers', '次触发', '次觸發', '回トリガー', '회 트리거', 'Auslösungen', 'déclenchements', 'disparos'],
  quietWindow: [
    'No scheduled triggers in this hour (quiet window)',
    '该时段无排期触发（静默窗口）',
    '此時段無排程觸發（靜默視窗）',
    'この時間帯の予定はありません（静寂ウィンドウ）',
    '이 시간대에 예정된 트리거가 없습니다 (유휴 구간)',
    'Keine geplanten Auslösungen in dieser Stunde',
    'Aucun déclenchement prévu sur cette heure',
    'Sin disparos programados en esta hora'
  ],
  onceMini: ['Once', '一次', '一次', '単発', '1회', '1×', '1×', '1×'],
  onceKind: ['One-shot', '一次性', '一次性', '単発', '1회성', 'Einmalig', 'Ponctuel', 'Una vez'],
  recurringKind: ['Recurring', '周期', '週期', '定期', '반복', 'Wiederkehrend', 'Récurrent', 'Recurrente'],
  searchPlaceholder: [
    'Filter by task, bot, machine, host, or schedule…',
    '筛选任务名 / Bot / 机器 / 主机 / 规则…',
    '篩選任務名 / Bot / 機器 / 主機 / 規則…',
    'タスク名・Bot・マシン・ルールで絞り込み…',
    '작업명 / Bot / 머신 / 호스트 / 스케줄 필터…',
    'Nach Aufgabe, Bot, Maschine oder Zeitplan filtern…',
    'Filtrer par tâche, bot, machine ou règle…',
    'Filtrar por tarea, bot, máquina o horario…'
  ],
  clearSearch: [
    'Clear search',
    '清空搜索',
    '清除搜尋',
    '検索をクリア',
    '검색 지우기',
    'Suche leeren',
    'Effacer la recherche',
    'Limpiar búsqueda'
  ],
  tabAll: ['All', '全部', '全部', 'すべて', '전체', 'Alle', 'Tout', 'Todo'],
  tabUpcoming: ['Next Up', '即将执行', '即將執行', '次の予定', '예정', 'Nächste', 'À venir', 'Próximas'],
  tabOnce: ['One-Shot', '预约', '預約', '単発', '1회 예약', 'Einmalig', 'Ponctuels', 'Únicas'],
  tabRuns: ['Runs', '运行', '執行', '履歴', '실행', 'Läufe', 'Exécutions', 'Historial'],
  tabPaused: ['Paused', '暂停', '暫停', '一時停止', '일시중지', 'Pausiert', 'En pause', 'Pausadas'],
  secNextUp: ['Next Up', '即将执行 · Next Up', '即將執行 · Next Up', '次の実行 · Next Up', '다음 실행 · Next Up', 'Als Nächstes', 'À venir', 'Próximas'],
  secNextUpFull: [
    'Upcoming Queue',
    '即将执行队列 · Next Up',
    '即將執行佇列 · Next Up',
    '実行予定キュー · Next Up',
    '실행 예정 큐 · Next Up',
    'Anstehende Warteschlange',
    'File à venir',
    'Cola próxima'
  ],
  secOnce: [
    'One-Shot Queue',
    '一次性预约队列 · One-Shot',
    '一次性預約佇列 · One-Shot',
    '単発予約キュー · One-Shot',
    '1회성 예약 큐 · One-Shot',
    'Einmalige Aufgaben',
    'File ponctuelle',
    'Cola única'
  ],
  secBotFleet: [
    'Bot Fleet',
    '按 Bot 舰队分布',
    '依 Bot 艦隊分佈',
    'Bot フリート別',
    'Bot 플릿별 분포',
    'Bot-Flotte',
    'Flotte de bots',
    'Flota de bots'
  ],
  secRuns: [
    'Recent Runs',
    '近期运行记录 · Recent Runs',
    '近期執行記錄 · Recent Runs',
    '最近の実行履歴 · Recent Runs',
    '최근 실행 기록 · Recent Runs',
    'Letzte Ausführungen',
    'Exécutions récentes',
    'Ejecuciones recientes'
  ],
  secPaused: [
    'Paused Automations',
    '已暂停任务 · Paused',
    '已暫停任務 · Paused',
    '一時停止中 · Paused',
    '일시중지된 작업 · Paused',
    'Pausierte Automationen',
    'Automatisations en pause',
    'Automatizaciones pausadas'
  ],
  showAllPrefix: ['All ', '全部 ', '全部 ', '全 ', '전체 ', 'Alle ', 'Tout ', 'Todas '],
  itemsUnit: ['', ' 条', ' 條', ' 件', '개', '', '', ''],
  queuedOnceSuffix: [
    ' one-shot queued',
    ' 条预约排队',
    ' 條預約排隊',
    ' 件単発予約',
    '건 1회 예약',
    ' einmalig geplant',
    ' ponctuels en file',
    ' únicas en cola'
  ],
  pausedCountSuffix: [
    ' paused',
    ' 条已暂停',
    ' 條已暫停',
    ' 件停止中',
    '개 일시중지',
    ' pausiert',
    ' en pause',
    ' pausadas'
  ],
  latestPrefix: ['Latest ', '最新 ', '最新 ', '最新 ', '최근 ', 'Neueste ', 'Dernières ', 'Últimas '],
  failedCountSuffix: [
    ' failed',
    ' 异常',
    ' 異常',
    ' 件失敗',
    '건 실패',
    ' fehlgeschlagen',
    ' en échec',
    ' con error'
  ],
  perDayUnit: ['/day', ' 次/日', ' 次/日', '回/日', '회/일', '/Tag', '/jour', '/día'],
  jobsUnit: [' jobs', ' 条', ' 條', ' 件', '개', ' Jobs', ' tâches', ' tareas'],
  nextPrefix: ['Next ', '下次 ', '下次 ', '次回 ', '다음 ', 'Nächste ', 'Suiv. ', 'Próx. '],
  pausedBadge: ['Paused', '已暂停', '已暫停', '停止中', '일시중지', 'Pausiert', 'En pause', 'Pausada'],
  soon: ['Now', '即将', '即將', 'まもなく', '곧', 'Jetzt', 'Bientôt', 'Ahora'],
  runBtn: ['Run', '运行', '執行', '実行', '실행', 'Start', 'Lancer', 'Ejecutar'],
  runBtnBusy: ['Running…', '执行中…', '執行中…', '実行中…', '실행 중…', 'Läuft…', 'En cours…', 'Ejecutando…'],
  runBtnConfirm: ['Confirm?', '确认执行?', '確認執行?', '実行しますか?', '실행 확인?', 'Bestätigen?', 'Confirmer ?', '¿Confirmar?'],
  runTipDisabled: [
    'Run Now requires local Orca CLI mode',
    '立即执行需本地 CLI 模式',
    '立即執行需本機 CLI 模式',
    '即時実行にはローカル CLI モードが必要です',
    '즉시 실행은 로컬 CLI 모드가 필요합니다',
    'Sofortstart erfordert lokalen CLI-Modus',
    'L’exécution immédiate nécessite la CLI locale',
    'Ejecutar ahora requiere modo CLI local'
  ],
  runTipConfirm: [
    'Click again to trigger this automation immediately',
    '再次点击立即触发此任务',
    '再次點擊立即觸發此任務',
    'もう一度クリックして即時実行',
    '다시 클릭하여 즉시 실행',
    'Erneut klicken zum sofortigen Ausführen',
    'Cliquer à nouveau pour déclencher immédiatement',
    'Haz clic de nuevo para ejecutar inmediatamente'
  ],
  runTipSafe: [
    'Safe two-step confirmation before triggering',
    '安全两步确认后立即触发',
    '安全兩步確認後立即觸發',
    '誤操作防止の2段階確認後に実行',
    '안전한 2단계 확인 후 즉시 실행',
    'Sichere zweistufige Bestätigung vor dem Start',
    'Double confirmation de sécurité avant exécution',
    'Confirmación segura en dos pasos antes de ejecutar'
  ],
  sparklineTitle: [
    'Last 6 runs',
    '最近 6 次执行状态',
    '最近 6 次執行狀態',
    '直近 6 回の実行状態',
    '최근 6회 실행 상태',
    'Letzte 6 Ausführungen',
    '6 dernières exécutions',
    'Últimas 6 ejecuciones'
  ],
  lastRunPrefix: ['Last run: ', '最近执行：', '最近執行：', '直近の実行: ', '최근 실행: ', 'Letzter Lauf: ', 'Dernier : ', 'Última: '],
  noRunsYet: ['No run history yet', '暂无执行记录', '尚無執行記錄', '実行履歴なし', '실행 기록 없음', 'Noch kein Verlauf', 'Aucun historique', 'Sin historial aún'],
  emptyNextUp: [
    'No matching upcoming automations',
    '当前无匹配的即将执行任务',
    '目前無符合的即將執行任務',
    '該当する実行予定がありません',
    '일치하는 예정 작업이 없습니다',
    'Keine passenden anstehenden Automationen',
    'Aucune automatisation à venir correspondante',
    'No hay automatizaciones próximas coincidentes'
  ],
  emptyOnce: [
    'No one-shot automations scheduled',
    '当前无一次性预约任务',
    '目前無一次性預約任務',
    '単発予約タスクはありません',
    '예약된 1회성 작업이 없습니다',
    'Keine einmaligen Automationen geplant',
    'Aucune automatisation ponctuelle prévue',
    'No hay automatizaciones únicas programadas'
  ],
  emptyBots: [
    'No matching bot fleet automations',
    '没有匹配的 Bot 舰队任务',
    '沒有符合的 Bot 艦隊任務',
    '該当する Bot フリートがありません',
    '일치하는 Bot 플릿 작업이 없습니다',
    'Keine passenden Bot-Automationen',
    'Aucune automatisation de bot correspondante',
    'No hay automatizaciones de bots coincidentes'
  ],
  emptyRuns: [
    'No recent run history',
    '暂无近期执行记录',
    '尚無近期執行記錄',
    '最近の実行履歴はありません',
    '최근 실행 기록이 없습니다',
    'Keine aktuellen Ausführungen',
    'Aucune exécution récente',
    'Sin ejecuciones recientes'
  ],
  emptyPaused: [
    'No paused automations',
    '没有已暂停的任务',
    '沒有已暫停的任務',
    '一時停止中のタスクはありません',
    '일시중지된 작업이 없습니다',
    'Keine pausierten Automationen',
    'Aucune automatisation en pause',
    'No hay automatizaciones pausadas'
  ],
  toastTriggered: ['Run triggered', '已触发执行', '已觸發執行', '実行を開始しました', '실행이 트리거되었습니다', 'Ausführung gestartet', 'Exécution lancée', 'Ejecución iniciada'],
  toastFailed: ['Trigger failed', '触发失败', '觸發失敗', '実行に失敗しました', '실행 실패', 'Auslösen fehlgeschlagen', 'Échec du lancement', 'Error al ejecutar'],
  toastRefreshedCmd: [
    'Snapshot refreshed via Command Palette',
    '快照已通过命令面板刷新',
    '快照已透過命令面板重新整理',
    'コマンドパレットから更新しました',
    '명령 팔레트에서 스냅샷을 새로고침했습니다',
    'Snapshot über Befehlspalette aktualisiert',
    'Snapshot actualisé via la palette de commandes',
    'Instantánea actualizada desde la paleta de comandos'
  ],
  loadErrorPrefix: [
    'Failed to load automations: ',
    '加载自动化数据失败：',
    '載入自動化資料失敗：',
    'オートメーションの読み込みに失敗: ',
    '자동화 데이터 로드 실패: ',
    'Laden der Automationen fehlgeschlagen: ',
    'Échec du chargement des automatisations : ',
    'Error al cargar automatizaciones: '
  ],
  stCompleted: ['Done', '完成', '完成', '完了', '완료', 'Fertig', 'Terminé', 'Hecho'],
  stDispatched: ['Dispatched', '执行中', '執行中', '実行中', '실행 중', 'Gestartet', 'Envoyé', 'Enviado'],
  stRunning: ['Running', '运行中', '執行中', '実行中', '실행 중', 'Läuft', 'En cours', 'Ejecutando'],
  stQueued: ['Queued', '排队中', '排隊中', '待機中', '대기 중', 'Wartend', 'En file', 'En cola'],
  stDispatchFailed: ['Dispatch Err', '派发失败', '派發失敗', '配信失敗', '전달 실패', 'Startfehler', 'Échec envoi', 'Error envío'],
  stFailed: ['Failed', '失败', '失敗', '失敗', '실패', 'Fehler', 'Échec', 'Error'],
  stCancelled: ['Cancelled', '已取消', '已取消', 'キャンセル', '취소됨', 'Abgebrochen', 'Annulé', 'Cancelado'],
  stSkipped: ['Skipped', '已跳过', '已略過', 'スキップ', '건너뜀', 'Übersprungen', 'Ignoré', 'Omitido'],
  stUnknown: ['Unknown', '未知', '未知', '不明', '알 수 없음', 'Unbekannt', 'Inconnu', 'Desconocido']
}

const I18N = Object.fromEntries(LANG_KEYS.map((k) => [k, {}]))
LANG_KEYS.forEach((lang, idx) => {
  for (const [key, vals] of Object.entries(TRANSLATIONS)) {
    I18N[lang][key] = vals[idx]
  }
})

const urlParams = new URLSearchParams(window.location.search)

function normalizeLocale(raw) {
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

const state = {
  snapshot: null,
  loading: false,
  error: null,
  theme: 'dark',
  languageSetting: 'auto',
  previewLang: null,
  selectedEnvironmentId: 'all', // 'all' or specific environment id
  selectedHour: null,
  filter: 'all', // 'all' | 'upcoming' | 'once' | 'runs' | 'paused'
  query: '',
  openBots: new Set(),
  openBotsInitialized: false,
  confirmRunKey: null,
  confirmTimer: null,
  runningKeys: new Set(),
  toast: null, // { kind: 'ok' | 'error', text: string }
  toastTimer: null,
  refreshIntervalSec: 60,
  refreshTimer: null,
  clockTimer: null
}

function getLang() {
  const urlLang = urlParams.get('lang')
  if (urlLang && urlLang !== 'auto') return normalizeLocale(urlLang)
  if (state.previewLang && state.previewLang !== 'auto') return normalizeLocale(state.previewLang)
  if (state.languageSetting && state.languageSetting !== 'auto') {
    return normalizeLocale(state.languageSetting)
  }
  const orcaLoc =
    typeof window.orca !== 'undefined' && typeof window.orca.locale === 'string' && window.orca.locale
      ? window.orca.locale
      : ''
  if (orcaLoc) return normalizeLocale(orcaLoc)
  return normalizeLocale(navigator.language || 'en')
}

function t(key) {
  const lang = getLang()
  const dict = I18N[lang] || I18N.en
  return dict[key] ?? I18N.en[key] ?? key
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
  const entry =
    BOT_PALETTE_FIXED[bot] ||
    BOT_PALETTE_CYCLE[hashString(bot || 'bot') % BOT_PALETTE_CYCLE.length]
  return state.theme === 'light' ? entry.light : entry.dark
}

function pad2(n) {
  return String(Math.floor(n)).padStart(2, '0')
}

function getNowClock(timezone) {
  const now = new Date()
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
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
  if (diffMin <= 0) return t('soon')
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

function isFailedStatus(status) {
  return statusClass(status) === 'fail'
}

function isActiveStatus(status) {
  return statusClass(status) === 'disp'
}

function statusLabel(status) {
  const s = String(status || '').toLowerCase()
  if (s === 'completed' || s === 'succeeded' || s === 'ok') return t('stCompleted')
  if (s === 'dispatched') return t('stDispatched')
  if (s === 'running') return t('stRunning')
  if (s === 'queued') return t('stQueued')
  if (s === 'dispatch_failed') return t('stDispatchFailed')
  if (s === 'failed' || s === 'error' || s === 'errored' || s === 'timeout') return t('stFailed')
  if (s === 'cancelled') return t('stCancelled')
  if (s === 'skipped') return t('stSkipped')
  return status || t('stUnknown')
}

function matchesQuery(fields, q) {
  if (!q) return true
  const needle = q.toLowerCase()
  return fields.some((f) => String(f || '').toLowerCase().includes(needle))
}

function detectInitialTheme() {
  const paramTheme = urlParams.get('theme')
  if (paramTheme === 'light' || paramTheme === 'dark') return paramTheme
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
  state.confirmRunKey = null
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

function persistSelectedEnvironment() {
  if (typeof window.orca !== 'undefined' && window.orca.storage) {
    window.orca.storage.set('selectedEnvironmentId', state.selectedEnvironmentId).catch(() => {})
  }
}

function runCompositeKey(envId, automationId) {
  return `${envId || 'local'}:${automationId}`
}

function formatHostTag(targetHost, targetType) {
  if (!targetHost) return ''
  const prefix = targetType && targetType !== 'local' ? `${targetType.toUpperCase()} · ` : ''
  const label = targetHost.toLowerCase().startsWith(`${(targetType || '').toLowerCase()}:`)
    ? targetHost.slice(targetType.length + 1)
    : targetHost
  return `<span class="ac-host-tag mono" title="${esc(targetHost)}">${esc(prefix + label)}</span>`
}

function deriveScopedSnapshot(snap, envId, nowHour) {
  const environments = Array.isArray(snap.environments) ? snap.environments : []
  if (!envId || envId === 'all' || environments.length <= 1) {
    return snap
  }

  const envObj = environments.find((e) => e.id === envId)
  if (!envObj) return snap

  const matchEnv = (item) => (item.environmentId || 'local') === envId

  const hourBuckets = (snap.hourBuckets || []).map((b) => {
    const triggers = (b.triggers || []).filter(matchEnv)
    const minCounts = new Map()
    let sameMinuteCollision = false
    for (const trig of triggers) {
      const next = (minCounts.get(trig.minute) || 0) + 1
      minCounts.set(trig.minute, next)
      if (next >= 2) sameMinuteCollision = true
    }
    return {
      hour: b.hour,
      count: triggers.length,
      sameMinuteCollision,
      triggers
    }
  })

  let todayTriggerCount = 0
  let peakHour = nowHour
  let peakHourCount = 0
  for (const b of hourBuckets) {
    todayTriggerCount += b.count
    if (b.count > peakHourCount) {
      peakHourCount = b.count
      peakHour = b.hour
    }
  }

  const upcoming = (snap.upcoming || []).filter(matchEnv)
  const onceQueue = (snap.onceQueue || []).filter(matchEnv)
  const botGroups = (snap.botGroups || []).filter(matchEnv)
  const paused = (snap.paused || []).filter(matchEnv)
  const recentRuns = (snap.recentRuns || []).filter(matchEnv)
  const recentFailedCount = recentRuns.filter((r) => isFailedStatus(r.status)).length

  const enabledCount = envObj.enabledCount ?? botGroups.reduce((s, g) => s + g.automationCount, 0)
  const totalCount = envObj.totalCount ?? enabledCount + paused.length
  const liveRunningCount =
    envObj.liveRunningCount ??
    botGroups.reduce(
      (s, g) => s + g.automations.filter((a) => isActiveStatus(a.lastRunStatus)).length,
      0
    )

  return {
    ...snap,
    summary: {
      enabledCount,
      totalCount,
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

function renderEnvironmentBar(snap) {
  const envs = Array.isArray(snap.environments) ? snap.environments : []
  if (envs.length <= 1) return ''

  const totalEnabled = envs.reduce((s, e) => s + (e.enabledCount || 0), 0)
  const allActive = state.selectedEnvironmentId === 'all'

  const envPills = envs
    .map((e) => {
      const isActive = state.selectedEnvironmentId === e.id
      const isOffline = e.status !== 'online'
      const label = e.name || (e.id === 'local' ? t('envLocalTag') : e.id)
      const countText = isOffline ? t('envOffline') : String(e.enabledCount ?? 0)
      const tip = isOffline
        ? `${label} — ${e.error || t('envOffline')}`
        : `${label} (${e.platform || e.kind}) · ${e.enabledCount}/${e.totalCount}`
      return `
        <button
          type="button"
          class="ac-env-pill${isActive ? ' active' : ''}${isOffline ? ' offline' : ''}"
          data-env-select="${esc(e.id)}"
          title="${esc(tip)}"
          aria-pressed="${isActive}"
        >
          <span class="ac-env-dot${isOffline ? ' offline' : ''}"></span>
          <span class="ac-env-name">${esc(label)}</span>
          <span class="ac-env-cnt mono">${esc(countText)}</span>
        </button>`
    })
    .join('')

  return `
    <nav class="ac-env-bar" aria-label="${esc(t('envSwitcherAria'))}">
      <button
        type="button"
        class="ac-env-pill${allActive ? ' active' : ''}"
        data-env-select="all"
        aria-pressed="${allActive}"
      >
        <span class="ac-env-dot all"></span>
        <span class="ac-env-name">${esc(t('envAllMachines'))}</span>
        <span class="ac-env-cnt mono">${totalEnabled}</span>
      </button>
      ${envPills}
    </nav>`
}

function renderRunButton(automationId, environmentId, environmentName, canRun) {
  const envId = environmentId || 'local'
  const key = runCompositeKey(envId, automationId)
  const isRunning = state.runningKeys.has(key)
  const isConfirming = state.confirmRunKey === key
  if (!canRun) {
    return `<button class="ac-run-btn" type="button" disabled title="${esc(t('runTipDisabled'))}">${esc(t('runBtn'))}</button>`
  }
  if (isRunning) {
    return `<button class="ac-run-btn busy" type="button" disabled>${esc(t('runBtnBusy'))}</button>`
  }
  const machineSuffix = envId !== 'local' && environmentName ? ` (@${environmentName})` : ''
  if (isConfirming) {
    return `<button class="ac-run-btn confirm" type="button" data-run-id="${esc(automationId)}" data-env-id="${esc(envId)}" title="${esc(t('runTipConfirm') + machineSuffix)}">${esc(t('runBtnConfirm'))}</button>`
  }
  return `<button class="ac-run-btn" type="button" data-run-id="${esc(automationId)}" data-env-id="${esc(envId)}" title="${esc(t('runTipSafe') + machineSuffix)}">${esc(t('runBtn'))}</button>`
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
  return `<span class="ac-spark" title="${esc(t('sparklineTitle'))}">${bars.join('')}</span>`
}

function renderTaskRow(item, canRun, showEnvBadge, options = {}) {
  const isPaused = !item.enabled
  const cdClass = isPaused ? 'paused' : item.kind === 'once' ? 'once' : ''
  const cdText = isPaused ? t('pausedBadge') : formatCountdown(item.nextTs)
  const botCol = getBotColor(item.bot)
  const subParts = [
    `<span style="color:${botCol};font-weight:500">${esc(item.bot)}</span>`,
    '<span class="ac-sep">·</span>',
    `<span class="mono">${esc(options.showSchedule ? item.scheduleHuman : item.nextLabel)}</span>`
  ]
  if (showEnvBadge && item.environmentName) {
    subParts.push(`<span class="ac-env-tag mono" title="${esc(item.environmentName)}">@${esc(item.environmentName)}</span>`)
  }
  if (item.targetHost) {
    subParts.push(formatHostTag(item.targetHost, item.targetType))
  }
  if (!isPaused && !options.showSchedule) {
    subParts.push('<span class="ac-sep">·</span>')
    subParts.push(`<span>${esc(item.kind === 'once' ? t('onceKind') : t('recurringKind'))}</span>`)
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
      ${isPaused ? '' : renderRunButton(item.id, item.environmentId, item.environmentName, canRun)}
    </div>`
}

function renderBotFleet(botGroups, canRun, showEnvBadge, q) {
  const filteredGroups = botGroups
    .map((g) => {
      if (!q) return g
      if (matchesQuery([g.bot, g.environmentName], q)) return g
      const matchedAutos = g.automations.filter((a) =>
        matchesQuery([a.name, a.bot, a.environmentName, a.targetHost, a.schedule, a.scheduleHuman], q)
      )
      if (matchedAutos.length === 0) return null
      return { ...g, automations: matchedAutos, automationCount: matchedAutos.length }
    })
    .filter(Boolean)

  if (filteredGroups.length === 0) {
    return `<div class="ac-empty-box">${esc(t('emptyBots'))}</div>`
  }

  return filteredGroups
    .map((g) => {
      const groupKey = g.key || `${g.environmentId || 'local'}:${g.bot}`
      const isOpen = Boolean(q) || state.openBots.has(groupKey) || state.openBots.has(g.bot)
      const col = getBotColor(g.bot)
      const subRows = g.automations
        .map((a) => {
          const stCls = a.lastRunStatus ? statusClass(a.lastRunStatus) : ''
          const stTitle = a.lastRunStatus
            ? `${t('lastRunPrefix')}${statusLabel(a.lastRunStatus)}`
            : t('noRunsYet')
          return `
            <div class="ac-subtask">
              <div class="ac-subtask-main">
                <div class="ac-subtask-name" title="${esc(a.name)}">
                  <span class="ac-st-dot ${stCls}" title="${esc(stTitle)}"></span>
                  <span class="ac-subtask-name-txt">${esc(a.name)}</span>
                  ${a.targetHost ? formatHostTag(a.targetHost, a.targetType) : ''}
                </div>
                <div class="ac-subtask-meta mono">
                  <span>${esc(a.scheduleHuman)}</span>
                  ${a.nextLabel && a.nextLabel !== '--' ? `<span>· ${esc(t('nextPrefix'))}${esc(a.nextLabel)}</span>` : ''}
                </div>
              </div>
              ${renderRunButton(a.id, a.environmentId, a.environmentName, canRun)}
            </div>`
        })
        .join('')

      return `
        <div class="ac-bot-grp${isOpen ? ' open' : ''}" data-bot-group="${esc(groupKey)}">
          <button class="ac-bot-hdr" type="button" data-toggle-bot="${esc(groupKey)}" aria-expanded="${isOpen}">
            <div class="ac-bot-left">
              <span class="ac-dot" style="background:${col}"></span>
              <span class="ac-bot-name">${esc(g.bot)}</span>
              ${showEnvBadge && g.environmentName ? `<span class="ac-env-tag mono">@${esc(g.environmentName)}</span>` : ''}
              <span class="ac-bot-cnt mono">${g.automationCount}${esc(t('jobsUnit'))}</span>
            </div>
            <div class="ac-bot-right">
              <span class="mono">${g.todayTriggerCount}${esc(t('perDayUnit'))}</span>
              ${renderSparkline(g.recentRunStatuses)}
              <span class="ac-chev">▸</span>
            </div>
          </button>
          <div class="ac-bot-body">${subRows}</div>
        </div>`
    })
    .join('')
}

function renderRecentRuns(runs, showEnvBadge, q) {
  const filtered = runs.filter((r) =>
    matchesQuery([r.automationName, r.bot, r.environmentName, r.status, r.error, r.outputPreview], q)
  )
  if (filtered.length === 0) {
    return `<div class="ac-empty-box">${esc(t('emptyRuns'))}</div>`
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
                <span style="display:inline-flex;align-items:center;gap:5px;min-width:0">
                  <span style="color:${botCol};font-weight:500">${esc(r.bot)}</span>
                  ${showEnvBadge && r.environmentName ? `<span class="ac-env-tag mono">@${esc(r.environmentName)}</span>` : ''}
                </span>
                <span class="mono">${r.runNumber ? `#${r.runNumber}` : ''}${r.trigger ? ` · ${esc(r.trigger)}` : ''}</span>
              </div>
              ${r.error ? `<div class="ac-run-error">${esc(r.error)}</div>` : ''}
              ${!r.error && r.outputPreview ? `<div class="ac-run-preview">${esc(r.outputPreview)}</div>` : ''}
            </div>`
        })
        .join('')}
    </div>`
}

function renderHeatmap(snap, nowHour, showEnvBadge) {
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

      const tip = `${pad2(b.hour)}:00 · ${b.count} ${t('triggersUnit')}${b.sameMinuteCollision ? ` (${t('collisionBadge')})` : ''}`

      return `
        <button
          type="button"
          class="${colCls}"
          data-hour="${b.hour}"
          title="${esc(tip)}"
          aria-label="${esc(tip)}"
        >
          <span class="${barCls}" style="height:${pct}%"></span>
        </button>`
    })
    .join('')

  const activeBucket = buckets[selectedHour] || { hour: selectedHour, count: 0, triggers: [] }
  const minCounts = new Map()
  for (const tItem of activeBucket.triggers) {
    minCounts.set(tItem.minute, (minCounts.get(tItem.minute) || 0) + 1)
  }

  const hdRows = activeBucket.triggers.length
    ? activeBucket.triggers
        .map((tItem) => {
          const isCollide = (minCounts.get(tItem.minute) || 0) >= 2
          const col = getBotColor(tItem.bot)
          return `
            <div class="ac-hd-row">
              <span class="ac-hd-time mono${isCollide ? ' collide' : ''}">${esc(tItem.timeLabel)}</span>
              ${showEnvBadge && tItem.environmentName ? `<span class="ac-env-tag mono" title="${esc(tItem.environmentName)}">@${esc(tItem.environmentName)}</span>` : ''}
              <span class="ac-bot-tag" style="color:${col}" title="${esc(tItem.bot)}">${esc(tItem.bot)}</span>
              <span class="ac-hd-name" title="${esc(tItem.name)}">${esc(tItem.name)}</span>
              ${tItem.targetHost ? formatHostTag(tItem.targetHost, 'ssh') : ''}
              ${tItem.kind === 'once' ? `<span class="ac-once-mini">${esc(t('onceMini'))}</span>` : ''}
            </div>`
        })
        .join('')
    : `<div class="ac-empty-inline">${esc(t('quietWindow'))}</div>`

  return `
    <div class="ac-sec-hdr" id="ac-heatmap-sec">
      <span>${esc(t('heatmapTitle'))}</span>
      <span class="ac-sec-meta peak mono">${esc(t('peakRate'))} ${snap.summary.peakHourCount}${esc(t('perHour'))}</span>
    </div>
    <div class="ac-heat-box">
      <div class="ac-bars">${barsHtml}</div>
      <div class="ac-axis-row mono">
        <span>00h</span><span>06h</span><span>12h</span><span>18h</span><span>23h</span>
      </div>
      <div class="ac-axis-legend mono">
        <span class="ac-legend-dot"><i style="background:var(--ac-bar-peak)"></i>${esc(t('legendPeak'))} ${pad2(snap.summary.peakHour)}h</span>
        <span class="ac-legend-dot"><i style="background:var(--ac-cyan)"></i>${esc(t('legendNow'))} ${pad2(nowHour)}h</span>
      </div>
      <div class="ac-hour-detail">
        <div class="ac-hd-title">
          <span class="mono">${pad2(selectedHour)}:00 – ${pad2(selectedHour)}:59</span>
          <span class="ac-hd-badges">
            ${activeBucket.sameMinuteCollision ? `<span class="ac-pill-warn">${esc(t('collisionBadge'))}</span>` : ''}
            <span class="mono" style="color:${activeBucket.count >= 4 ? 'var(--ac-amber-fg)' : 'var(--ac-fg-dim)'}">${activeBucket.count} ${esc(t('triggersUnit'))}</span>
          </span>
        </div>
        <div class="ac-hd-list">${hdRows}</div>
      </div>
    </div>`
}

function render() {
  document.documentElement.lang = getLang()

  if (!state.snapshot) {
    if (state.error) {
      appEl.innerHTML = `
        <div class="ac-head">
          <div class="ac-title"><span class="ac-pulse"></span><span class="ac-title-text">Automation Control</span></div>
          <button class="ac-icon-btn" type="button" data-action="refresh" title="${esc(t('retry'))}">${refreshIconSvg()}</button>
        </div>
        <div class="ac-banner error">${esc(state.error)}</div>`
      bindEvents()
      return
    }
    const loadingText = document.getElementById('ac-loading-text')
    if (loadingText) loadingText.textContent = t('connecting')
    return
  }

  const rawSnap = state.snapshot
  const envs = Array.isArray(rawSnap.environments) ? rawSnap.environments : []
  if (
    state.selectedEnvironmentId !== 'all' &&
    !envs.some((e) => e.id === state.selectedEnvironmentId)
  ) {
    state.selectedEnvironmentId = 'all'
  }

  const clock = getNowClock(rawSnap.timezone)
  const snap = deriveScopedSnapshot(rawSnap, state.selectedEnvironmentId, clock.hour)
  const sum = snap.summary
  const canRun = snap.source === 'cli-enriched'
  const showEnvBadge = envs.length > 1 && state.selectedEnvironmentId === 'all'
  const selectedEnvObj =
    state.selectedEnvironmentId !== 'all'
      ? envs.find((e) => e.id === state.selectedEnvironmentId) || null
      : null
  const q = state.query.trim()

  const filteredUpcoming = snap.upcoming.filter((a) =>
    matchesQuery([a.name, a.bot, a.environmentName, a.targetHost, a.schedule, a.scheduleHuman], q)
  )
  const filteredOnce = snap.onceQueue.filter((a) =>
    matchesQuery([a.name, a.bot, a.environmentName, a.targetHost, a.nextLabel], q)
  )
  const filteredPaused = snap.paused.filter((a) =>
    matchesQuery([a.name, a.bot, a.environmentName, a.targetHost, a.schedule, a.scheduleHuman], q)
  )

  const sourceLabel = snap.source === 'cli-enriched' ? 'CLI' : 'Host'
  const sourceTitle =
    snap.source === 'cli-enriched'
      ? t('sourceCliTitle')
      : `${t('sourceHostPrefix')}${snap.fallbackReason || t('cliUnavailable')}`

  let mainBodyHtml = ''

  if (state.filter === 'all') {
    const previewNext = filteredUpcoming.slice(0, 6)
    const nextRowsHtml = previewNext.length
      ? previewNext.map((a) => renderTaskRow(a, canRun, showEnvBadge)).join('')
      : `<div class="ac-empty-box">${esc(t('emptyNextUp'))}</div>`

    const showMoreBtn =
      filteredUpcoming.length > 6
        ? `<button class="ac-more-link" type="button" data-filter="upcoming">${esc(t('showAllPrefix'))}${filteredUpcoming.length}${esc(t('itemsUnit'))} →</button>`
        : `<span>${snap.onceQueue.length}${esc(t('queuedOnceSuffix'))}</span>`

    mainBodyHtml = `
      <div class="ac-wide-grid">
        <div>
          <div class="ac-sec-hdr">
            <span>${esc(t('secNextUp'))}</span>
            <span class="ac-sec-meta">${showMoreBtn}</span>
          </div>
          <div class="ac-list">${nextRowsHtml}</div>
        </div>
        <div>
          <div class="ac-sec-hdr">
            <span>${esc(t('secBotFleet'))}</span>
            <span class="ac-sec-meta">${sum.pausedCount}${esc(t('pausedCountSuffix'))}</span>
          </div>
          ${renderBotFleet(snap.botGroups, canRun, showEnvBadge, q)}
        </div>
      </div>`
  } else if (state.filter === 'upcoming') {
    mainBodyHtml = `
      <div class="ac-sec-hdr">
        <span>${esc(t('secNextUpFull'))}</span>
        <span class="ac-sec-meta mono">${filteredUpcoming.length}${esc(t('itemsUnit'))}</span>
      </div>
      <div class="ac-list">
        ${
          filteredUpcoming.length
            ? filteredUpcoming.map((a) => renderTaskRow(a, canRun, showEnvBadge)).join('')
            : `<div class="ac-empty-box">${esc(t('emptyNextUp'))}</div>`
        }
      </div>`
  } else if (state.filter === 'once') {
    mainBodyHtml = `
      <div class="ac-sec-hdr">
        <span>${esc(t('secOnce'))}</span>
        <span class="ac-sec-meta mono">${filteredOnce.length}${esc(t('itemsUnit'))}</span>
      </div>
      <div class="ac-list">
        ${
          filteredOnce.length
            ? filteredOnce.map((a) => renderTaskRow(a, canRun, showEnvBadge)).join('')
            : `<div class="ac-empty-box">${esc(t('emptyOnce'))}</div>`
        }
      </div>`
  } else if (state.filter === 'runs') {
    mainBodyHtml = `
      <div class="ac-sec-hdr">
        <span>${esc(t('secRuns'))}</span>
        <span class="ac-sec-meta mono">${esc(t('latestPrefix'))}${snap.recentRuns.length}${esc(t('itemsUnit'))}${sum.recentFailedCount > 0 ? ` · ${sum.recentFailedCount}${esc(t('failedCountSuffix'))}` : ''}</span>
      </div>
      ${renderRecentRuns(snap.recentRuns, showEnvBadge, q)}`
  } else if (state.filter === 'paused') {
    mainBodyHtml = `
      <div class="ac-sec-hdr">
        <span>${esc(t('secPaused'))}</span>
        <span class="ac-sec-meta mono">${filteredPaused.length}${esc(t('itemsUnit'))}</span>
      </div>
      <div class="ac-list">
        ${
          filteredPaused.length
            ? filteredPaused
                .map((a) => renderTaskRow(a, false, showEnvBadge, { showSchedule: true }))
                .join('')
            : `<div class="ac-empty-box">${esc(t('emptyPaused'))}</div>`
        }
      </div>`
  }

  const hostFallbackBanner =
    snap.source === 'host-api'
      ? `<div class="ac-banner warn">${esc(t('hostFallbackBanner'))}</div>`
      : ''

  const offlineEnvBanner =
    selectedEnvObj && selectedEnvObj.status !== 'online'
      ? `<div class="ac-banner warn">${esc(t('envOfflineBannerPrefix'))}${esc(selectedEnvObj.name)}${selectedEnvObj.error ? ` — ${esc(selectedEnvObj.error)}` : ''}</div>`
      : ''

  const toastBanner = state.toast
    ? `<div class="ac-banner ${state.toast.kind === 'error' ? 'error' : 'ok'}">${esc(state.toast.text)}</div>`
    : ''

  const chips = [
    { id: 'all', label: t('tabAll'), count: null },
    { id: 'upcoming', label: t('tabUpcoming'), count: snap.upcoming.length },
    { id: 'once', label: t('tabOnce'), count: sum.onceCount },
    { id: 'runs', label: t('tabRuns'), count: snap.recentRuns.length },
    { id: 'paused', label: t('tabPaused'), count: sum.pausedCount }
  ]

  const todayUnitSpace = t('kpiTodayUnit') === 'runs' ? ' ' : ''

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
          title="${esc(t('refreshNow'))}"
          aria-label="${esc(t('refresh'))}"
        >${refreshIconSvg()}</button>
      </div>
    </header>

    ${renderEnvironmentBar(rawSnap)}
    ${hostFallbackBanner}
    ${offlineEnvBanner}
    ${toastBanner}

    <section class="ac-kpis" aria-label="${esc(t('kpiAria'))}">
      <button type="button" class="ac-kpi" data-kpi="enabled" title="${esc(t('kpiActiveTip'))}">
        <div class="ac-kpi-label">${esc(t('kpiActive'))}</div>
        <div class="ac-kpi-val mono">${sum.enabledCount}<span class="ac-kpi-sub">/${sum.totalCount}</span></div>
      </button>
      <button type="button" class="ac-kpi" data-kpi="today" title="${esc(t('kpiTodayTip'))}">
        <div class="ac-kpi-label">${esc(t('kpiToday'))}</div>
        <div class="ac-kpi-val mono">${sum.todayTriggerCount}<span class="ac-kpi-sub">${todayUnitSpace}${esc(t('kpiTodayUnit'))}</span></div>
      </button>
      <button type="button" class="ac-kpi" data-kpi="live" title="${esc(t('kpiLiveTip'))}">
        <div class="ac-kpi-label">${esc(t('kpiLive'))}</div>
        <div class="ac-kpi-val mono${sum.liveRunningCount > 0 ? ' live' : ''}">${sum.liveRunningCount}</div>
      </button>
      <button type="button" class="ac-kpi" data-kpi="peak" title="${esc(t('kpiPeakTip'))}">
        <div class="ac-kpi-label">${esc(t('kpiPeak'))}</div>
        <div class="ac-kpi-val mono${sum.peakHourCount >= 4 ? ' warn' : ''}">${pad2(sum.peakHour)}:00</div>
      </button>
    </section>

    ${renderHeatmap(snap, clock.hour, showEnvBadge)}

    <section class="ac-controls">
      <div class="ac-search-wrap">
        <span class="ac-search-ico">${searchIconSvg()}</span>
        <input
          id="ac-search"
          class="ac-search"
          type="text"
          value="${esc(state.query)}"
          placeholder="${esc(t('searchPlaceholder'))}"
          autocomplete="off"
          spellcheck="false"
        />
        ${state.query ? `<button type="button" class="ac-search-clear" data-action="clear-search" title="${esc(t('clearSearch'))}">×</button>` : ''}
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
            <span>${esc(c.label)}</span>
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

  appEl.querySelectorAll('[data-env-select]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextEnv = btn.dataset.envSelect || 'all'
      if (nextEnv === state.selectedEnvironmentId) return
      clearRunConfirm()
      state.selectedEnvironmentId = nextEnv
      state.selectedHour = null
      persistSelectedEnvironment()
      render()
    })
  })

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
        const clock = getNowClock(state.snapshot.timezone)
        const scoped = deriveScopedSnapshot(state.snapshot, state.selectedEnvironmentId, clock.hour)
        state.selectedHour = scoped.summary.peakHour
        render()
      }
    })
  })

  appEl.querySelectorAll('[data-toggle-bot]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const botKey = btn.dataset.toggleBot
      if (state.openBots.has(botKey)) state.openBots.delete(botKey)
      else state.openBots.add(botKey)
      persistOpenBots()
      render()
    })
  })

  appEl.querySelectorAll('[data-run-id]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation()
      const id = btn.dataset.runId
      const envId = btn.dataset.envId || 'local'
      const key = runCompositeKey(envId, id)
      if (!id || state.runningKeys.has(key)) return
      if (state.confirmRunKey !== key) {
        clearRunConfirm()
        state.confirmRunKey = key
        state.confirmTimer = setTimeout(() => {
          state.confirmRunKey = null
          render()
        }, 4000)
        render()
        return
      }
      clearRunConfirm()
      void triggerRunNow(id, envId)
    })
  })
}

async function triggerRunNow(automationId, environmentId = 'local') {
  if (typeof window.orca === 'undefined') return
  const key = runCompositeKey(environmentId, automationId)
  state.runningKeys.add(key)
  render()
  try {
    const res = await window.orca.plugin.request('runNow', {
      automationId,
      environmentId,
      locale: getLang()
    })
    if (res && res.ok) {
      showToast('ok', res.message || t('toastTriggered'))
      void fetchSnapshot(true)
    } else {
      showToast('error', (res && res.message) || t('toastFailed'))
    }
  } catch (err) {
    showToast('error', `${t('toastFailed')}: ${err && err.message ? err.message : String(err)}`)
  } finally {
    state.runningKeys.delete(key)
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
    state.openBots.add(snap.botGroups[0].key || `${snap.botGroups[0].environmentId || 'local'}:${snap.botGroups[0].bot}`)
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
    const snap = await window.orca.plugin.request('snapshot', {
      force,
      locale: getLang()
    })
    applySnapshot(snap)
  } catch (err) {
    state.error = `${t('loadErrorPrefix')}${err && err.message ? err.message : String(err)}`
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
  render()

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
      if (preview.lang) state.previewLang = preview.lang
      if (preview.theme) applyTheme(preview.theme)
      if (preview.filter) state.filter = preview.filter
      if (preview.selectedEnvironmentId) state.selectedEnvironmentId = preview.selectedEnvironmentId
      if (typeof preview.selectedHour === 'number') state.selectedHour = preview.selectedHour
      if (Array.isArray(preview.openBots)) {
        state.openBots = new Set(preview.openBots)
        state.openBotsInitialized = true
      }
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
      showToast('ok', t('toastRefreshedCmd'))
    }
  })

  // Read plugin settings & persisted UI preferences
  try {
    const [langVal, intervalVal, showPausedVal, savedOpenBots, savedEnvId, cachedSnap] =
      await Promise.all([
        window.orca.settings.get('language').catch(() => 'auto'),
        window.orca.settings.get('refreshIntervalSeconds').catch(() => 60),
        window.orca.settings.get('showPausedByDefault').catch(() => false),
        window.orca.storage.get('openBots').catch(() => null),
        window.orca.storage.get('selectedEnvironmentId').catch(() => 'all'),
        window.orca.storage.get('lastSnapshot').catch(() => null)
      ])

    if (typeof langVal === 'string' && langVal) {
      state.languageSetting = langVal
    }
    if (typeof intervalVal === 'number' && Number.isFinite(intervalVal)) {
      state.refreshIntervalSec = intervalVal
    }
    if (showPausedVal === true) {
      state.filter = 'paused'
    }
    if (typeof savedEnvId === 'string' && savedEnvId) {
      state.selectedEnvironmentId = savedEnvId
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
      if (key === 'language') {
        window.orca.settings
          .get('language')
          .then((val) => {
            state.languageSetting = typeof val === 'string' && val ? val : 'auto'
            render()
            void fetchSnapshot(true)
          })
          .catch(() => {})
      } else if (key === 'refreshIntervalSeconds') {
        window.orca.settings
          .get('refreshIntervalSeconds')
          .then((val) => {
            if (typeof val === 'number' && Number.isFinite(val)) {
              state.refreshIntervalSec = val
              scheduleAutoRefresh()
            }
          })
          .catch(() => {})
      } else if (
        key === 'includeRemoteEnvironments' ||
        key === 'remoteTimeoutSeconds' ||
        key === 'orcaCliPath'
      ) {
        void fetchSnapshot(true)
      }
    })
  }

  startLocalTicker()
  scheduleAutoRefresh()
  await fetchSnapshot(true)
}

void bootstrap()
