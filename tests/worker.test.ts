import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, assert, describe, mockHost, mountWorker, test } from 'orca/testing'
import * as main from '../src/worker.ts'
import type { RunNowOutput, SnapshotData } from '../src/protocol.ts'

const ORIGINAL_ORCA_CLI = process.env.ORCA_CLI_COMMAND
const tempDirs: string[] = []

afterEach(() => {
  if (ORIGINAL_ORCA_CLI === undefined) {
    delete process.env.ORCA_CLI_COMMAND
  } else {
    process.env.ORCA_CLI_COMMAND = ORIGINAL_ORCA_CLI
  }
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()
    if (dir) rmSync(dir, { recursive: true, force: true })
  }
})

function createMockCliExecutable(): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'ac-mock-orca-'))
  tempDirs.push(dir)
  const scriptPath = path.join(dir, 'orca-mock.mjs')
  const script = `#!/usr/bin/env node
const args = process.argv.slice(2);
const envIdx = args.indexOf('--environment');
const envId = envIdx >= 0 ? args[envIdx + 1] : 'local';

if (args[0] === 'host' && args[1] === 'list') {
  console.log(JSON.stringify({
    ok: true,
    result: {
      hosts: [
        { kind: 'local', id: 'local', name: 'this machine', machineName: 'HomeMacMini', platform: 'darwin' },
        { kind: 'ssh', id: 'ssh-eu-1', name: 'prod-eu-01', sshHost: 'eu.example.com' }
      ]
    }
  }));
  process.exit(0);
}

if (args[0] === 'environment' && args[1] === 'list') {
  console.log(JSON.stringify({
    ok: true,
    result: {
      environments: [
        { id: 'env-gpu-01', name: 'gpu-box-01', platform: 'linux' },
        { id: 'env-offline-02', name: 'offline-vm', platform: 'linux' }
      ]
    }
  }));
  process.exit(0);
}

if (envId === 'env-offline-02') {
  console.error('remote runtime unreachable');
  process.exit(1);
}

if (args[0] === 'automations' && args[1] === 'list') {
  if (envId === 'env-gpu-01') {
    console.log(JSON.stringify({
      ok: true,
      result: {
        automations: [
          {
            id: 'remote-auto-001',
            name: 'Nightly Eval Sweep',
            bot: { botId: 'bot-gpu' },
            rrule: '0 10 * * *',
            timezone: 'Asia/Shanghai',
            enabled: true
          }
        ]
      }
    }));
  } else {
    console.log(JSON.stringify({
      ok: true,
      result: {
        automations: [
          {
            id: 'local-auto-001',
            name: 'Local Fleet Check',
            bot: { botId: 'bot-local' },
            executionTargetType: 'ssh',
            executionTargetId: 'ssh-eu-1',
            rrule: '0 9 * * *',
            timezone: 'Asia/Shanghai',
            enabled: true
          }
        ]
      }
    }));
  }
  process.exit(0);
}

if (args[0] === 'bot' && args[1] === 'list') {
  const bots = envId === 'env-gpu-01'
    ? [{ id: 'bot-gpu', name: 'gpu-trainer' }]
    : [{ id: 'bot-local', name: 'orion-ops' }];
  console.log(JSON.stringify({ ok: true, result: { bots } }));
  process.exit(0);
}

if (args[0] === 'automations' && args[1] === 'runs') {
  console.log(JSON.stringify({ ok: true, result: { runs: [] } }));
  process.exit(0);
}

if (args[0] === 'automations' && args[1] === 'run') {
  const targetId = args[2];
  console.log(JSON.stringify({
    ok: true,
    result: { runId: 'run-' + envId + '-' + targetId }
  }));
  process.exit(0);
}

console.error('unexpected args: ' + args.join(' '));
process.exit(1);
`
  writeFileSync(scriptPath, script, 'utf8')
  chmodSync(scriptPath, 0o755)
  return scriptPath
}

describe('worker', () => {
  test('falls back gracefully to Host API automation.list when CLI is unavailable', async () => {
    process.env.ORCA_CLI_COMMAND = '/nonexistent/orca-cli-does-not-exist'

    const host = mockHost({
      results: {
        'automation.list': {
          automations: [
            {
              id: 'auto-host-1',
              name: '每日早报',
              agent: 'antigravity',
              prompt: 'generate report',
              promptTruncated: false,
              projectId: null,
              hostId: 'ssh:prod-eu',
              workspaceId: null,
              workspaceMode: 'existing',
              schedule: 'FREQ=DAILY;BYHOUR=9;BYMINUTE=0',
              timezone: 'Asia/Shanghai',
              enabled: true,
              nextRunAt: Date.parse('2026-12-20T09:00:00+08:00'),
              lastRunAt: null,
              createdByThisPlugin: false
            }
          ],
          truncated: false
        }
      }
    })

    const worker = await mountWorker(main, { host })
    const snap = (await worker.request('snapshot', { force: true })) as SnapshotData

    assert.equal(snap.source, 'host-api')
    assert.ok(snap.fallbackReason)
    assert.equal(snap.summary.enabledCount, 1)
    assert.equal(snap.summary.totalCount, 1)
    assert.equal(snap.summary.peakHour, 9)
    assert.equal(snap.summary.peakHourCount, 1)
    assert.equal(snap.upcoming[0].targetHost, 'ssh:prod-eu')
    assert.equal(host.callsOf('automation.list').length, 1)
    assert.ok(host.data().storage.lastSnapshot)
    assert.deepEqual(worker.refusals, [])

    // Refresh command posts snapshot.updated to panels
    const msg = await worker.command('automation-control.refresh')
    assert.equal(typeof msg, 'string')
    assert.equal(worker.posts.length, 1)
    assert.equal(worker.posts[0].event, 'snapshot.updated')

    await worker.deactivate()
  })

  test('discovers paired remote Orca environments, handles offline nodes, and routes remote runNow', async () => {
    process.env.ORCA_CLI_COMMAND = createMockCliExecutable()

    const host = mockHost()
    const worker = await mountWorker(main, { host })
    const snap = (await worker.request('snapshot', { force: true, locale: 'en' })) as SnapshotData

    assert.equal(snap.source, 'cli-enriched')
    assert.equal(snap.environments.length, 3)

    const localEnv = snap.environments.find((e) => e.id === 'local')
    const gpuEnv = snap.environments.find((e) => e.id === 'env-gpu-01')
    const offlineEnv = snap.environments.find((e) => e.id === 'env-offline-02')

    assert.ok(localEnv && localEnv.name === 'HomeMacMini' && localEnv.status === 'online')
    assert.ok(gpuEnv && gpuEnv.name === 'gpu-box-01' && gpuEnv.status === 'online' && gpuEnv.enabledCount === 1)
    assert.ok(offlineEnv && offlineEnv.status === 'offline' && offlineEnv.error?.includes('unreachable'))

    assert.equal(snap.summary.enabledCount, 2)
    const localAuto = snap.upcoming.find((a) => a.id === 'local-auto-001')
    const remoteAuto = snap.upcoming.find((a) => a.id === 'remote-auto-001')
    assert.equal(localAuto?.targetHost, 'prod-eu-01')
    assert.equal(remoteAuto?.environmentId, 'env-gpu-01')
    assert.equal(remoteAuto?.bot, 'gpu-trainer')

    // Trigger remote runNow with --environment routing
    const runRes = (await worker.request('runNow', {
      automationId: 'remote-auto-001',
      environmentId: 'env-gpu-01',
      locale: 'en'
    })) as RunNowOutput
    assert.equal(runRes.ok, true)
    assert.equal(runRes.runId, 'run-env-gpu-01-remote-auto-001')

    assert.deepEqual(worker.refusals, [])
    await worker.deactivate()
  })

  test('strictly validates automationId and environmentId before invoking runNow', async () => {
    const host = mockHost()
    const worker = await mountWorker(main, { host })

    const badIds = ['', '--help', 'a b', 'abc;echo hi', '../etc/passwd', 'ab']
    for (const bad of badIds) {
      const res = (await worker.request('runNow', { automationId: bad, locale: 'en' })) as RunNowOutput
      assert.equal(res.ok, false)
      assert.equal(res.error, 'invalid_automation_id')
      assert.equal(res.message, 'Invalid automation ID')
    }

    const badEnvIds = ['--help', 'env with space', 'env;rm -rf', '../escape', ' leading']
    for (const badEnv of badEnvIds) {
      const res = (await worker.request('runNow', {
        automationId: 'valid-auto-1234',
        environmentId: badEnv,
        locale: 'en'
      })) as RunNowOutput
      assert.equal(res.ok, false)
      assert.equal(res.error, 'invalid_environment_id')
      assert.equal(res.message, 'Invalid environment ID')
    }

    const zhRes = (await worker.request('runNow', { automationId: 'bad', locale: 'zh-CN' })) as RunNowOutput
    assert.equal(zhRes.ok, false)
    assert.equal(zhRes.message, '无效的自动化任务 ID')

    assert.equal(main.isValidEnvironmentId('local'), true)
    assert.equal(main.isValidEnvironmentId('env-gpu-01'), true)
    assert.equal(main.isValidEnvironmentId('relayed-wsl:Ubuntu-24.04'), true)
    assert.equal(main.isValidEnvironmentId('--bad'), false)
    assert.equal(main.isValidEnvironmentId('../bad'), false)

    assert.deepEqual(worker.refusals, [])
    await worker.deactivate()
  })

  test('Windows CLI resolution prefers resources/bin/orca.exe and never picks desktop Orca.exe', () => {
    const root = mkdtempSync(path.join(tmpdir(), 'ac-win-cli-'))
    tempDirs.push(root)

    const appDir = path.join(root, 'Programs', 'orca')
    const binDir = path.join(appDir, 'resources', 'bin')
    const otherBin = path.join(root, 'custom-bin')
    const anotherAppDir = path.join(root, 'AltOrca')
    mkdirSync(binDir, { recursive: true })
    mkdirSync(otherBin, { recursive: true })
    mkdirSync(path.join(anotherAppDir, 'resources'), { recursive: true })

    // Desktop Electron executable lives directly in appDir and anotherAppDir
    writeFileSync(path.join(appDir, 'orca.exe'), 'desktop-electron-app')
    writeFileSync(path.join(anotherAppDir, 'orca.exe'), 'alt-desktop-electron-app')
    writeFileSync(path.join(anotherAppDir, 'resources', 'app.asar'), 'asar')

    const searchPath = `.;${appDir};"${anotherAppDir}";"${otherBin}"`

    // Neither appDir nor anotherAppDir should ever be returned
    assert.equal(main.findWindowsOrcaCli([appDir], searchPath), null)

    // Safe non-app-dir PATH entry is found when packaged CLI is absent
    const otherExe = path.join(otherBin, 'orca.exe')
    writeFileSync(otherExe, 'native-cli-in-path')
    assert.equal(main.findWindowsOrcaCli([appDir], searchPath), otherExe)

    // Packaged resources/bin/orca.exe takes highest priority
    const packagedExe = path.join(binDir, 'orca.exe')
    writeFileSync(packagedExe, 'packaged-native-cli')
    assert.equal(main.findWindowsOrcaCli([appDir], searchPath), packagedExe)

    // LOCALAPPDATA fallback discovers %LOCALAPPDATA%\Programs\orca\resources\bin\orca.exe
    assert.equal(main.findWindowsOrcaCli([], '', root), packagedExe)
  })

  test('strips ELECTRON_RUN_AS_NODE from child CLI env and supports orcaCliPath setting override', async () => {
    const cleanEnv = main.buildCliChildEnv(
      { PATH: '/custom/bin', ELECTRON_RUN_AS_NODE: '1', HOME: '/tmp/home' },
      'win32'
    )
    assert.equal(cleanEnv.ELECTRON_RUN_AS_NODE, undefined)
    assert.equal(cleanEnv.PATH, '/custom/bin')

    // Verify setting `orcaCliPath` overrides broken ORCA_CLI_COMMAND
    process.env.ORCA_CLI_COMMAND = '/nonexistent/broken-orca'
    const mockCli = createMockCliExecutable()
    const host = mockHost({
      settings: {
        orcaCliPath: mockCli,
        includeRemoteEnvironments: true,
        remoteTimeoutSeconds: 8
      }
    })
    const worker = await mountWorker(main, { host })
    const snap = (await worker.request('snapshot', { force: true, locale: 'en' })) as SnapshotData

    assert.equal(snap.source, 'cli-enriched')
    assert.equal(snap.environments.length, 3)
    assert.deepEqual(worker.refusals, [])
    await worker.deactivate()
  })
})
