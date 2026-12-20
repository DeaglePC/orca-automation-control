<div align="center">

<img src="./assets/banner.svg" alt="Automation Control for Orca" width="100%" />

# Automation Control

**为 [Orca](https://orca.dev) 打造的多机自动化精密控制室：24 小时触发热力密度图、同分并发撞车雷达、远程 Orca 环境聚合与 Bot 舰队监控。**

<p>
  <a href="./README.md">English</a> ·
  <a href="./README.zh-CN.md"><strong>简体中文</strong></a>
</p>

<p>
  <img src="https://img.shields.io/badge/Orca_Plugin-v1.4.291+-38bdf8?style=for-the-badge" alt="Orca Plugin" />
  <img src="https://img.shields.io/badge/TypeScript-Strict-3178c6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Dependencies-Zero-10b981?style=for-the-badge" alt="零依赖" />
  <img src="https://img.shields.io/badge/i18n-8_Languages-8b5cf6?style=for-the-badge" alt="8 种语言" />
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-f59e0b?style=for-the-badge" alt="MIT 许可" /></a>
</p>

<p>
  <a href="#界面预览">界面预览</a> ·
  <a href="#核心特性">核心特性</a> ·
  <a href="#安装方式">安装方式</a> ·
  <a href="#多语言支持">多语言支持</a> ·
  <a href="#架构设计">架构设计</a> ·
  <a href="#设置与命令">设置与命令</a> ·
  <a href="#隐私与权限">隐私与权限</a> ·
  <a href="#本地开发与测试">本地开发</a>
</p>

</div>

---

## 界面预览

Automation Control 自动适配 Orca 窄侧边栏与宽屏双栏布局，自动跟随 Orca 浅色 / 深色主题与界面语言。

<table>
  <tr><th width="50%">深色模式（English）</th><th width="50%">浅色模式（English）</th></tr>
  <tr>
    <td width="50%" valign="top"><a href="./assets/screenshots/overview-dark-en.jpg"><img src="./assets/screenshots/overview-dark-en.jpg" alt="深色模式总览：24h 热力图、同分并发检查、即将执行与 Bot 舰队" width="100%" /></a></td>
    <td width="50%" valign="top"><a href="./assets/screenshots/overview-light-en.jpg"><img src="./assets/screenshots/overview-light-en.jpg" alt="浅色模式总览：24h 热力图、同分并发检查、即将执行与 Bot 舰队" width="100%" /></a></td>
  </tr>
  <tr><th width="50%">近期运行记录</th><th width="50%">简体中文界面</th></tr>
  <tr>
    <td width="50%" valign="top"><a href="./assets/screenshots/runs-dark-en.jpg"><img src="./assets/screenshots/runs-dark-en.jpg" alt="近期运行记录：状态标签、错误高亮与输出摘要" width="100%" /></a></td>
    <td width="50%" valign="top"><a href="./assets/screenshots/overview-dark-zh-CN.jpg"><img src="./assets/screenshots/overview-dark-zh-CN.jpg" alt="简体中文界面与本地化规则文案" width="100%" /></a></td>
  </tr>
</table>

---

## 核心特性

- **多机 & 远程 Orca 环境聚合** — 自动发现已配对的远程 Orca 服务器（`orca environment list`）与中继 WSL 主机，并行拉取各机器的定时任务与运行历史；顶部支持在 **全部机器** 与任意单机间零延迟切换，自动展示 **SSH / WSL 执行目标主机标签**，并支持跨机 `运行`（自动携带 `--environment`）。离线远程机器优雅降级提示，绝不阻塞本机数据。
- **24 小时触发热力密度图 & 同分并发撞车雷达** — 完整解析标准 5 段 Cron、iCal `RRULE` 与一次性 `once.by` 排期，按各任务时区精准还原今日 24 小时触发分布。自动标识峰值时段，并在同一分钟存在多任务撞车时点亮 **同分并发** 徽章；点击任意小时柱状条即可穿透查看分钟级排期明细。
- **4 项可交互 KPI 指标条** — 一览 **启用任务**、**今日触发**、**执行中** 与 **撞车峰值**；点击卡片直接定位热力图、峰值时段或近期运行流。
- **即将执行 & 一次性预约队列** — 按时间先后排列并附带本地实时刷新的相对倒计时（`+5m`、`+2h25m`、`即将`），同时提供 **预约（One-Shot）** 与 **已暂停（Paused）** 专属视图。
- **按 Bot 舰队聚合 + 6 次运行状态火花条** — 自动按归属 Bot（或 Workspace）分组、按日触发频次降序排列，内置最近 6 次执行健康度火花条，并持久化记住各分组展开/收起状态。
- **近期运行记录审计流** — 展示最新 20 条运行记录，包含状态标签（`完成`、`执行中`、`运行中`、`排队中`、`派发失败`、`失败`、`已取消`、`已跳过`）、运行编号、触发方式、错误高亮框与清洗后的输出预览。
- **安全两步确认「立即运行」** — 支持手动触发任意启用任务，采用 4 秒两步确认机制（`运行` → `确认执行?`），防止误触。
- **双模式容错（CLI 增强 + Host API 自动降级）** — 优先通过本地 `orca` CLI 拉取完整 Bot 归属、运行历史与即时触发能力；若本地 CLI 不可用，则无缝降级为 Orca 原生 `automation.list` Host API，确保核心视图始终可用。
- **冷启动秒开缓存** — 将最近一次快照持久化在插件独立存储中，打开面板瞬间首屏渲染，同时后台静默刷新最新数据。

---

## 安装方式

### 方式一：Orca 插件市场（推荐）

1. 打开 **Orca → 设置 → 插件（Settings → Plugins）**。
2. 搜索 **Automation Control**（或访问 [orca.dev/plugins/DeaglePC/orca-automation-control](https://orca.dev/plugins/DeaglePC/orca-automation-control)）。
3. 点击 **安装（Install）** 并确认权限授权即可使用。

### 方式二：Orca CLI 一键安装

```bash
orca plugin install DeaglePC/orca-automation-control
```

Orca 会清晰展示该插件所需的权限清单，并给出带有 `--approve <fingerprint>` 的确认安装命令。

### 方式三：本地开发目录加载

```bash
git clone https://github.com/DeaglePC/orca-automation-control.git
cd orca-automation-control
orca plugin validate .
orca plugin dev load .
```

---

## 多语言支持

Automation Control 内置 **8 种语言**，默认采用 **Auto（自动跟随 Orca 界面语言）**，包括时间规则的人类可读文案也会同步本地化（例如 `每日 09:30` / `Daily 09:30` / `毎日 09:30` / `Täglich 09:30`）。

| 设置值 | 语言 | 支持状态 |
| :--- | :--- | :--- |
| `auto` *(默认)* | 自动跟随 Orca 界面语言 | 内置 |
| `en` | English | 内置 |
| `zh-CN` | 简体中文 | 内置 |
| `zh-TW` | 繁體中文 | 内置 |
| `ja` | 日本語 | 内置 |
| `ko` | 한국어 | 内置 |
| `de` | Deutsch | 内置 |
| `fr` | Français | 内置 |
| `es` | Español | 内置 |

你可随时在 **Orca → 设置 → 插件 → Automation Control → Language / 界面语言** 中手动切换。

---

## 架构设计

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                       Orca 桌面端 / Host 运行时                         │
├───────────────────────────────────┬─────────────────────────────────────┤
│  Trusted Worker (src/worker.ts)   │  隔离 HTML 面板 (src/panel.*)       │
│  ───────────────────────────────  │  ─────────────────────────────────  │
│  1. 本地 & 远程 CLI（主通道）:     │  • 纯 HTML / CSS / ES Module JS     │
│     • orca host list --include-wsl│  • 多机 / 远程环境秒级切换栏        │
│     • orca environment list       │  • 零外部运行时依赖                 │
│     • orca automations list/runs  │  • 零外部网络请求                   │
│       (--environment <id>)        │  • 原生深色 / 浅色主题自动同步      │
│     • orca bot list / run <id>    │  • 8 语言实时切换                   │
│  2. Host API（降级通道）:          │  • 本地 30 秒时钟与倒计时刷新       │
│     • automation.list             │                                     │
│  3. 排期引擎 (schedule.ts):        │  RPC: snapshot / runNow             │
│     • 5 段 Cron / RRULE / once    │  Event: snapshot.updated            │
│     • 精准时区 24h 分桶与撞车检测  │                                     │
└───────────────────────────────────┴─────────────────────────────────────┘
```

- **零外部 npm 依赖**：纯 TypeScript（由 Orca 原生转译加载）与原生 HTML/CSS/JS。
- **零外部网络访问**：全部资源本地随插件打包，所有数据仅在本机处理。

---

## 设置与命令

### 插件设置项

| 设置键 | 类型 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- |
| `language` | `string`（枚举） | `auto` | 面板语言（`auto`、`en`、`zh-CN`、`zh-TW`、`ja`、`ko`、`de`、`fr`、`es`）。 |
| `includeRemoteEnvironments` | `boolean` | `true` | 自动发现并聚合已配对的远程 Orca 服务器与中继 WSL 主机。 |
| `remoteTimeoutSeconds` | `integer`（`3`–`30`） | `8` | 单个远程 Orca 环境的拉取超时秒数，超时或离线不会影响本机数据。 |
| `refreshIntervalSeconds` | `integer`（`15`–`600`） | `60` | 自动刷新快照的间隔秒数。 |
| `showPausedByDefault` | `boolean` | `false` | 打开面板时默认切换到「暂停」标签页。 |
| `orcaCliPath` | `string` | `""` | 可选的原生 Orca CLI 路径（留空即在 macOS / Windows / Linux 上自动检测）。 |

### 命令面板

| 命令 ID | 标题 | 说明 |
| :--- | :--- | :--- |
| `automation-control.refresh` | `Automation Control: Refresh Snapshot` | 立即拉取最新自动化快照、向已打开的面板推送 `snapshot.updated` 事件并返回摘要。 |

---

## 隐私与权限

Automation Control 遵循 **最小权限原则**，仅申请以下三项能力：

| 权限 | 用途说明 |
| :--- | :--- |
| `automation:read` | 在本地 CLI 不可用时，通过 Host API（`automation.list`）读取自动化任务列表。 |
| `settings:own` | 读取用户配置的插件选项（语言、刷新间隔、默认筛选）。 |
| `storage:own` | 缓存最近一次快照以实现秒开体验，并记住 Bot 分组展开状态。 |

**安全保障：**
- **零遥测、零外联**：绝不向任何第三方服务器发送数据。
- **安全子进程调用**：所有本地及远程 CLI 调用均通过 `child_process.execFile(..., { shell: false })` 执行，杜绝命令注入；`automationId` 与 `environmentId` 均经过严格正则白名单校验，远程发现仅查询用户已在 Orca 中配对保存的环境。
- **两步防误触触发**：手动立即执行需先点击 `运行`，并在 4 秒内二次点击 `确认执行?`。

---

## 本地开发与测试

```bash
# 更新 Orca TypeScript 类型定义
orca plugin types . --json

# 校验清单、图片资源与 Host API 合法性
orca plugin validate . --json

# 运行单元测试（排期解析、快照聚合、Worker 降级与安全校验）
orca plugin test . --json

# 运行插件完整性检查
orca plugin check . --json

# 以开发模式加载到 Orca（支持保存自动重载）
orca plugin dev load .
```

---

## 开源许可

MIT © 2026 [DeaglePC](https://github.com/DeaglePC) — 详见 [LICENSE](./LICENSE)。
