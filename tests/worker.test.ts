import { afterEach, assert, describe, mockHost, mountWorker, test } from 'orca/testing'
import * as main from '../src/worker.ts'
import type { RunNowOutput, SnapshotData } from '../src/protocol.ts'

const ORIGINAL_ORCA_CLI = process.env.ORCA_CLI_COMMAND

afterEach(() => {
  if (ORIGINAL_ORCA_CLI === undefined) {
    delete process.env.ORCA_CLI_COMMAND
  } else {
    process.env.ORCA_CLI_COMMAND = ORIGINAL_ORCA_CLI
  }
})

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
              hostId: 'local',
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

  test('strictly validates automationId before invoking runNow', async () => {
    const host = mockHost()
    const worker = await mountWorker(main, { host })

    const badIds = ['', '--help', 'a b', 'abc;echo hi', '../etc/passwd', 'ab']
    for (const bad of badIds) {
      const res = (await worker.request('runNow', { automationId: bad, locale: 'en' })) as RunNowOutput
      assert.equal(res.ok, false)
      assert.equal(res.error, 'invalid_automation_id')
      assert.equal(res.message, 'Invalid automation ID')
    }

    const zhRes = (await worker.request('runNow', { automationId: 'bad', locale: 'zh-CN' })) as RunNowOutput
    assert.equal(zhRes.ok, false)
    assert.equal(zhRes.message, '无效的自动化任务 ID')

    assert.deepEqual(worker.refusals, [])
    await worker.deactivate()
  })
})
