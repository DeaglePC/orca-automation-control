<div align="center">

<img src="./assets/banner.svg" alt="Automation Control for Orca" width="100%" />

# Automation Control

**High-density 24-hour schedule heatmap, same-minute collision radar, and multi-machine bot fleet monitor for [Orca](https://orca.dev) automations.**

<p>
  <a href="./README.md"><strong>English</strong></a> ·
  <a href="./README.zh-CN.md">简体中文</a>
</p>

<p>
  <img src="https://img.shields.io/badge/Orca_Plugin-v1.4.291+-38bdf8?style=for-the-badge" alt="Orca Plugin" />
  <img src="https://img.shields.io/badge/TypeScript-Strict-3178c6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Dependencies-Zero-10b981?style=for-the-badge" alt="Zero Dependencies" />
  <img src="https://img.shields.io/badge/i18n-8_Languages-8b5cf6?style=for-the-badge" alt="8 Languages" />
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-f59e0b?style=for-the-badge" alt="MIT License" /></a>
</p>

<p>
  <a href="#screenshots">Screenshots</a> ·
  <a href="#features">Features</a> ·
  <a href="#installation">Installation</a> ·
  <a href="#languages">Languages</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#settings--commands">Settings</a> ·
  <a href="#privacy--permissions">Privacy</a> ·
  <a href="#development">Development</a>
</p>

</div>

---

## Screenshots

Automation Control adapts seamlessly between compact sidebar widths and wide layouts, automatically syncing with Orca's Dark & Light themes and UI locale.

<table>
  <tr><th width="50%">Dark Theme (English)</th><th width="50%">Light Theme (English)</th></tr>
  <tr>
    <td width="50%" valign="top"><a href="./assets/screenshots/overview-dark-en.jpg"><img src="./assets/screenshots/overview-dark-en.jpg" alt="Dark mode overview with 24h heatmap, collision drawer, Next Up queue, and Bot Fleet" width="100%" /></a></td>
    <td width="50%" valign="top"><a href="./assets/screenshots/overview-light-en.jpg"><img src="./assets/screenshots/overview-light-en.jpg" alt="Light mode overview with 24h heatmap, collision drawer, Next Up queue, and Bot Fleet" width="100%" /></a></td>
  </tr>
  <tr><th width="50%">Recent Runs Feed</th><th width="50%">Localized UI (简体中文)</th></tr>
  <tr>
    <td width="50%" valign="top"><a href="./assets/screenshots/runs-dark-en.jpg"><img src="./assets/screenshots/runs-dark-en.jpg" alt="Recent Runs view showing status badges, error details, and output previews" width="100%" /></a></td>
    <td width="50%" valign="top"><a href="./assets/screenshots/overview-dark-zh-CN.jpg"><img src="./assets/screenshots/overview-dark-zh-CN.jpg" alt="Simplified Chinese interface with localized schedule descriptions" width="100%" /></a></td>
  </tr>
</table>

---

## Features

- **Multi-Machine & Remote Orca Environments** — Automatically discovers saved paired remote Orca servers (`orca environment list`) and relayed WSL hosts, aggregates automations and run history across all machines in parallel, lets you switch instantly between **All Machines** and any single machine, shows **SSH/WSL execution target** badges (`hostId` / `executionTargetId`), and routes **Run Now** to the right remote server via `--environment`. Offline machines degrade gracefully with a clear status indicator and never block local data.
- **24-Hour Trigger Density Heatmap & Collision Radar** — Visualizes every scheduled trigger across all 24 hours of today (`5-field cron`, iCal `RRULE`, and one-shot `once.by`) with timezone-accurate conversion. Highlights peak hours and flags **same-minute collisions** when multiple automations fire at the exact same minute. Click any hour bar to drill into the exact minute-by-minute schedule.
- **Actionable 4-KPI Control Strip** — Glanceable counts for **Active**, **Today's Triggers**, **Live Running**, and **Peak Hour**; click any KPI card to jump straight to the matching view or peak-hour breakdown.
- **Next Up & One-Shot Queues** — Chronological queue with live relative countdowns (`+5m`, `+2h25m`, `Now`) that tick locally without hammering the worker, plus dedicated views for **One-Shot** and **Paused** automations.
- **Bot Fleet Grouping with 6-Run Sparklines** — Groups active automations by owning Orca Bot (or Workspace), sorted by daily trigger volume, with a 6-bar execution health sparkline per bot and persistent expand/collapse state.
- **Recent Runs Audit Feed** — Inspect the latest 20 runs with status pills (`Done`, `Dispatched`, `Running`, `Queued`, `Dispatch Err`, `Failed`, `Cancelled`, `Skipped`), run numbers, trigger source, highlighted error boxes, and cleaned Markdown output previews.
- **Safe Two-Step Run Now** — Trigger any enabled automation on demand with a 4-second two-step confirmation guard (`Run` → `Confirm?`) to prevent accidental clicks.
- **Dual-Mode Resilience (CLI Enriched + Host API Fallback)** — Automatically enriches schedules with Bot ownership, run history, and on-demand execution via the local `orca` CLI, while gracefully falling back to Orca's native `automation.list` Host API whenever the CLI is unavailable.
- **Instant Cold-Open Caching** — Persists the latest snapshot in plugin-scoped storage so the panel paints immediately on open while refreshing in the background.

---

## Installation

### Option 1: Orca Plugin Marketplace (Recommended)

1. Open **Orca → Settings → Plugins**.
2. Search for **Automation Control** (or visit [orca.dev/plugins/DeaglePC/orca-automation-control](https://orca.dev/plugins/DeaglePC/orca-automation-control)).
3. Click **Install** and approve the requested permissions.

### Option 2: Orca CLI

```bash
orca plugin install DeaglePC/orca-automation-control
```

Orca will display the plugin's exact permission grants and an `--approve <fingerprint>` command to confirm installation.

### Option 3: Local Development Folder

```bash
git clone https://github.com/DeaglePC/orca-automation-control.git
cd orca-automation-control
orca plugin validate .
orca plugin dev load .
```

---

## Languages

Automation Control ships with **8 built-in languages** and defaults to **Auto (Follow Orca)**, matching Orca's UI locale automatically — including localized human-readable schedule descriptions (e.g., `Daily 09:30`, `每日 09:30`, `毎日 09:30`, `Täglich 09:30`).

| Setting Value | Language | Status |
| :--- | :--- | :--- |
| `auto` *(default)* | Auto (Follow Orca UI locale) | Built-in |
| `en` | English | Built-in |
| `zh-CN` | 简体中文 (Simplified Chinese) | Built-in |
| `zh-TW` | 繁體中文 (Traditional Chinese) | Built-in |
| `ja` | 日本語 (Japanese) | Built-in |
| `ko` | 한국어 (Korean) | Built-in |
| `de` | Deutsch (German) | Built-in |
| `fr` | Français (French) | Built-in |
| `es` | Español (Spanish) | Built-in |

Change the override anytime under **Orca → Settings → Plugins → Automation Control → Language**.

---

## Architecture

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                        Orca Desktop / Host Runtime                      │
├───────────────────────────────────┬─────────────────────────────────────┤
│  Trusted Worker (src/worker.ts)   │  Isolated HTML Panel (src/panel.*)  │
│  ───────────────────────────────  │  ─────────────────────────────────  │
│  1. Local & Remote CLI (primary): │  • Pure HTML / CSS / ES Module JS   │
│     • orca host list --include-wsl│  • Instant multi-machine switcher   │
│     • orca environment list       │  • Zero runtime dependencies        │
│     • orca automations list/runs  │  • Zero external network requests   │
│       (--environment <id>)        │  • Native Dark & Light theme sync   │
│     • orca bot list / run <id>    │  • 8-language live i18n             │
│  2. Host API (fallback):          │  • Local 30s clock & countdown tick │
│     • automation.list             │                                     │
│  3. Schedule Engine (schedule.ts) │  RPC: snapshot / runNow             │
│     • 5-field cron, RRULE, once   │  Event: snapshot.updated            │
│     • Timezone-exact 24h buckets  │                                     │
└───────────────────────────────────┴─────────────────────────────────────┘
```

- **Zero external npm dependencies**: Pure TypeScript (transpiled natively by Orca) and vanilla HTML/CSS/JS.
- **No external network calls**: All assets are bundled locally and all telemetry stays on your machine.

---

## Settings & Commands

### Plugin Settings

| Key | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `language` | `string` (enum) | `auto` | UI language (`auto`, `en`, `zh-CN`, `zh-TW`, `ja`, `ko`, `de`, `fr`, `es`). |
| `includeRemoteEnvironments` | `boolean` | `true` | Discover and aggregate paired remote Orca servers and relayed WSL hosts. |
| `remoteTimeoutSeconds` | `integer` (`3`–`30`) | `8` | Per-machine timeout when querying remote Orca environments. |
| `refreshIntervalSeconds` | `integer` (`15`–`600`) | `60` | Auto-refresh interval in seconds. |
| `showPausedByDefault` | `boolean` | `false` | Open the panel directly on the **Paused** filter tab. |
| `orcaCliPath` | `string` | `""` | Optional custom path to the native Orca CLI executable (leave empty for automatic macOS / Windows / Linux detection). |

### Command Palette

| Command ID | Title | Description |
| :--- | :--- | :--- |
| `automation-control.refresh` | `Automation Control: Refresh Snapshot` | Immediately refreshes automation data, pushes `snapshot.updated` to open panels, and returns a live summary. |

---

## Privacy & Permissions

Automation Control follows the **principle of least privilege** and requests only three capabilities:

| Capability | Why it is needed |
| :--- | :--- |
| `automation:read` | Read your Orca automations via Host API (`automation.list`) when local CLI enrichment is unavailable. |
| `settings:own` | Read your plugin settings (`language`, `refreshIntervalSeconds`, `showPausedByDefault`). |
| `storage:own` | Cache the last snapshot for instant panel startup and remember expanded bot groups. |

**Security notes:**
- **Zero telemetry / zero network**: The plugin never contacts any external server.
- **Safe CLI invocation**: Local and remote CLI commands run via `child_process.execFile` with `shell: false` (no shell interpolation). Every `automationId` and `environmentId` passed to `runNow` or `--environment` is strictly regex-validated, and remote discovery only queries Orca environments you have already paired.
- **Two-step execution guard**: Manual triggers require clicking `Run` and confirming `Confirm?` within 4 seconds.

---

## Development

```bash
# Regenerate Orca TypeScript declarations
orca plugin types . --json

# Validate manifest, assets, and API usage
orca plugin validate . --json

# Run unit tests (schedule parser, snapshot engine, worker fallback & security)
orca plugin test . --json

# Run plugin runtime check
orca plugin check . --json

# Load into Orca with live reload
orca plugin dev load .
```

---

## License

MIT © 2026 [DeaglePC](https://github.com/DeaglePC) — see [LICENSE](./LICENSE).
