import { assert, describe, test } from 'orca/testing'
import {
  buildMultiEnvironmentSnapshot,
  buildSnapshot,
  normalizeHostApiAutomations
} from '../src/snapshot.ts'

const NOW_MS = Date.parse('2026-12-19T13:00:00+08:00')

describe('buildSnapshot', () => {
  test('detects peak-hour collision, groups by Bot, builds sparklines & queues', () => {
    const bots = [
      { id: 'bot-auto', name: 'x-autopilot' },
      { id: 'bot-radar', name: 'ai-radar' },
      { id: 'bot-bug', name: 'orca-bugfixer' },
      { id: 'bot-pub', name: 'media-publisher' }
    ]

    const automations = [
      {
        id: 'a1',
        name: '每半小时 AI 短评',
        bot: { botId: 'bot-auto' },
        rrule: '10,40 8-23 * * *',
        timezone: 'Asia/Shanghai',
        enabled: true,
        nextRunAt: Date.parse('2026-12-19T13:10:00+08:00')
      },
      {
        id: 'a2',
        name: '09:00 早报',
        bot: { botId: 'bot-radar' },
        rrule: 'FREQ=DAILY;BYHOUR=9;BYMINUTE=0',
        timezone: 'Asia/Shanghai',
        enabled: true,
        nextRunAt: Date.parse('2026-12-20T09:00:00+08:00')
      },
      {
        id: 'a3',
        name: '09:00 巡检 Issues',
        bot: { botId: 'bot-bug' },
        rrule: 'FREQ=DAILY;BYHOUR=9;BYMINUTE=0',
        timezone: 'Asia/Shanghai',
        enabled: true,
        nextRunAt: Date.parse('2026-12-20T09:00:00+08:00')
      },
      {
        id: 'a4',
        name: '09:15 定时补充',
        bot: null,
        rrule: '15 9 * * *',
        timezone: 'Asia/Shanghai',
        enabled: true,
        nextRunAt: Date.parse('2026-12-20T09:15:00+08:00')
      },
      {
        id: 'a5',
        name: '12/19 16:00 一次性引用帖',
        bot: { botId: 'bot-pub' },
        once: { by: Date.parse('2026-12-19T16:00:00+08:00') },
        rrule: null,
        timezone: 'Asia/Shanghai',
        enabled: true,
        nextRunAt: null
      },
      {
        id: 'a6',
        name: '已暂停草稿任务',
        bot: { botId: 'bot-radar' },
        rrule: '0 8 * * *',
        timezone: 'Asia/Shanghai',
        enabled: false,
        nextRunAt: null
      }
    ]

    const runs = [
      {
        id: 'r1',
        automationId: 'a1',
        runNumber: 12,
        status: 'dispatched',
        trigger: 'scheduled',
        startedAt: NOW_MS - 60_000,
        error: null,
        outputSnapshot: null
      },
      {
        id: 'r2',
        automationId: 'a1',
        runNumber: 11,
        status: 'completed',
        trigger: 'scheduled',
        startedAt: NOW_MS - 1_860_000,
        error: null,
        outputSnapshot: { format: 'plain_text', content: '**成功** 发送 [15 条](https://x.com)' }
      },
      {
        id: 'r3',
        automationId: 'a3',
        runNumber: 4,
        status: 'dispatch_failed',
        trigger: 'scheduled',
        startedAt: NOW_MS - 7_200_000,
        error: 'Agent busy',
        outputSnapshot: null
      }
    ]

    const snap = buildSnapshot({
      automations,
      bots,
      runs,
      source: 'cli-enriched',
      nowMs: NOW_MS,
      timezone: 'Asia/Shanghai'
    })

    assert.equal(snap.source, 'cli-enriched')
    assert.equal(snap.summary.totalCount, 6)
    assert.equal(snap.summary.enabledCount, 5)
    assert.equal(snap.summary.pausedCount, 1)
    assert.equal(snap.summary.onceCount, 1)
    assert.equal(snap.summary.liveRunningCount, 1)
    assert.equal(snap.summary.recentFailedCount, 1)

    // Hour 9 has: a2 (09:00), a3 (09:00), a1 (09:10), a4 (09:15), a1 (09:40) => 5 triggers with same-minute collision at 09:00
    assert.equal(snap.summary.peakHour, 9)
    assert.equal(snap.summary.peakHourCount, 5)
    assert.equal(snap.hourBuckets[9].sameMinuteCollision, true)
    assert.deepEqual(
      snap.hourBuckets[9].triggers.map((t) => t.timeLabel),
      ['09:00', '09:00', '09:10', '09:15', '09:40']
    )

    // Unbound automation attributed to Workspace
    const workspaceGroup = snap.botGroups.find((g) => g.bot === 'Workspace')
    assert.ok(workspaceGroup)
    assert.equal(workspaceGroup.automationCount, 1)

    // Top bot group is x-autopilot (32 triggers/day) with sparkline [dispatched, completed]
    assert.equal(snap.botGroups[0].bot, 'x-autopilot')
    assert.equal(snap.botGroups[0].todayTriggerCount, 32)
    assert.deepEqual(snap.botGroups[0].recentRunStatuses, ['dispatched', 'completed'])

    // Upcoming sorted chronologically: a1 (13:10), a5 (16:00), ...
    assert.equal(snap.upcoming[0].id, 'a1')
    assert.equal(snap.upcoming[1].id, 'a5')
    assert.equal(snap.onceQueue.length, 1)
    assert.equal(snap.onceQueue[0].id, 'a5')
    assert.equal(snap.paused.length, 1)
    assert.equal(snap.paused[0].id, 'a6')

    // Recent runs clean markdown preview & preserve errors
    assert.equal(snap.recentRuns[1].outputPreview, '成功 发送 15 条')
    assert.equal(snap.recentRuns[2].error, 'Agent busy')
  })

  test('normalizes Host API fallback payload cleanly', () => {
    const normalized = normalizeHostApiAutomations([
      {
        id: 'h1',
        name: 'Host Fallback Job',
        agent: 'claude',
        hostId: 'ssh:prod-eu',
        schedule: '0 9 * * *',
        timezone: 'Asia/Shanghai',
        enabled: true,
        nextRunAt: Date.parse('2026-12-20T09:00:00+08:00'),
        lastRunAt: Date.parse('2026-12-19T09:00:00+08:00')
      }
    ])

    const snap = buildSnapshot({
      automations: normalized,
      source: 'host-api',
      fallbackReason: 'CLI unavailable',
      nowMs: NOW_MS
    })

    assert.equal(snap.source, 'host-api')
    assert.equal(snap.fallbackReason, 'CLI unavailable')
    assert.equal(snap.summary.enabledCount, 1)
    assert.equal(snap.summary.todayTriggerCount, 1)
    assert.equal(snap.botGroups[0].bot, 'claude')
    assert.equal(snap.upcoming[0].targetHost, 'ssh:prod-eu')
    assert.equal(snap.upcoming[0].targetType, 'ssh')
    assert.equal(snap.recentRuns.length, 0)
  })

  test('aggregates local, remote online, and remote offline environments with SSH host resolution', () => {
    const snap = buildMultiEnvironmentSnapshot({
      source: 'cli-enriched',
      remoteDiscoveryEnabled: true,
      nowMs: NOW_MS,
      timezone: 'Asia/Shanghai',
      locale: 'en',
      environments: [
        {
          id: 'local',
          name: 'HomeMacMini',
          kind: 'local',
          platform: 'darwin',
          status: 'online',
          hosts: [
            { id: 'ssh-eu-1', name: 'prod-eu-01', kind: 'ssh', sshHost: 'eu.example.com' }
          ],
          bots: [{ id: 'b-local', name: 'ops-bot' }],
          automations: [
            {
              id: 'local-job-1',
              name: 'Local SSH Deploy Check',
              bot: { botId: 'b-local' },
              executionTargetType: 'ssh',
              executionTargetId: 'ssh-eu-1',
              rrule: '0 9 * * *',
              timezone: 'Asia/Shanghai',
              enabled: true,
              nextRunAt: Date.parse('2026-12-20T09:00:00+08:00')
            }
          ],
          runs: [
            {
              id: 'run-local-1',
              automationId: 'local-job-1',
              runNumber: 5,
              status: 'completed',
              startedAt: NOW_MS - 300_000
            }
          ]
        },
        {
          id: 'env-gpu-01',
          name: 'gpu-box-01',
          kind: 'remote',
          platform: 'linux',
          status: 'online',
          bots: [{ id: 'b-remote', name: 'ops-bot' }],
          automations: [
            {
              id: 'remote-job-1',
              name: 'Remote Training Checkpoint',
              bot: { botId: 'b-remote' },
              rrule: '0 9 * * *',
              timezone: 'Asia/Shanghai',
              enabled: true,
              nextRunAt: Date.parse('2026-12-20T09:00:00+08:00')
            }
          ],
          runs: [
            {
              id: 'run-remote-1',
              automationId: 'remote-job-1',
              runNumber: 12,
              status: 'dispatched',
              startedAt: NOW_MS - 60_000
            }
          ]
        },
        {
          id: 'env-staging-02',
          name: 'staging-vm',
          kind: 'remote',
          platform: 'linux',
          status: 'offline',
          error: 'Connection timed out',
          automations: []
        }
      ]
    })

    assert.equal(snap.environments.length, 3)
    assert.equal(snap.environments[0].name, 'HomeMacMini')
    assert.equal(snap.environments[0].enabledCount, 1)
    assert.equal(snap.environments[1].name, 'gpu-box-01')
    assert.equal(snap.environments[1].liveRunningCount, 1)
    assert.equal(snap.environments[2].status, 'offline')
    assert.equal(snap.environments[2].error, 'Connection timed out')

    // Total across all machines
    assert.equal(snap.summary.enabledCount, 2)
    assert.equal(snap.summary.liveRunningCount, 1)
    // Both fire at 09:00 -> same-minute collision detected across fleet
    assert.equal(snap.hourBuckets[9].count, 2)
    assert.equal(snap.hourBuckets[9].sameMinuteCollision, true)

    // Friendly SSH host label resolved on local automation
    const localItem = snap.upcoming.find((a) => a.id === 'local-job-1')
    assert.ok(localItem)
    assert.equal(localItem.targetHost, 'prod-eu-01')
    assert.equal(localItem.targetType, 'ssh')
    assert.equal(localItem.environmentName, 'HomeMacMini')

    // Same bot name ("ops-bot") on two machines stays cleanly separated by composite key
    assert.equal(snap.botGroups.length, 2)
    assert.deepEqual(
      snap.botGroups.map((g) => g.key).sort(),
      ['env-gpu-01:ops-bot', 'local:ops-bot']
    )

    // Runs merged newest-first with environment attribution
    assert.equal(snap.recentRuns[0].id, 'run-remote-1')
    assert.equal(snap.recentRuns[0].environmentId, 'env-gpu-01')
    assert.equal(snap.recentRuns[1].id, 'run-local-1')
    assert.equal(snap.recentRuns[1].environmentId, 'local')
  })
})
