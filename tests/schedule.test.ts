import { assert, describe, test } from 'orca/testing'
import {
  computeNextRunTs,
  expandCronField,
  formatHumanSchedule,
  formatMonthDayTime,
  formatRelativeCountdown,
  getTodayTriggers,
  getZonedParts,
  parseRrule
} from '../src/schedule.ts'

// 2026-12-19 13:00:00+08:00 (Saturday)
const SAT_1300_SH = Date.parse('2026-12-19T13:00:00+08:00')
// 2026-12-21 09:00:00+08:00 (Monday)
const MON_0900_SH = Date.parse('2026-12-21T09:00:00+08:00')
// 2026-12-25 00:30:00+08:00 (Friday)
const FRI_0030_SH = Date.parse('2026-12-25T00:30:00+08:00')

describe('expandCronField', () => {
  test('expands wildcards, lists, ranges, mixed lists+ranges, steps, and DOW', () => {
    assert.deepEqual(expandCronField('10,40', 0, 59), [10, 40])
    assert.deepEqual(expandCronField('8-10', 0, 23), [8, 9, 10])
    assert.deepEqual(expandCronField('8-10,0-1', 0, 23), [0, 1, 8, 9, 10])
    assert.deepEqual(expandCronField('*/4', 0, 23), [0, 4, 8, 12, 16, 20])
    assert.deepEqual(expandCronField('*/30', 0, 59), [0, 30])
    assert.deepEqual(expandCronField('1,4', 0, 7, true), [1, 4])
    assert.deepEqual(expandCronField('7', 0, 7, true), [0])
    assert.deepEqual(expandCronField('MON,THU', 0, 7, true), [1, 4])
  })
})

describe('getTodayTriggers', () => {
  test('parses all real Orca 5-field cron formats', () => {
    // 10,40 8-23 * * * -> 16 hours * 2 = 32 triggers
    const halfHourly = getTodayTriggers(
      { enabled: true, rrule: '10,40 8-23 * * *', timezone: 'Asia/Shanghai' },
      SAT_1300_SH
    )
    assert.equal(halfHourly.length, 32)
    assert.deepEqual(halfHourly[0], { hour: 8, minute: 10 })
    assert.deepEqual(halfHourly[halfHourly.length - 1], { hour: 23, minute: 40 })

    // Mixed ranges+lists: */30 0-1,8-23 * * * -> 18 hours * 2 = 36 triggers
    const mixed = getTodayTriggers(
      { enabled: true, rrule: '*/30 0-1,8-23 * * *', timezone: 'Asia/Shanghai' },
      SAT_1300_SH
    )
    assert.equal(mixed.length, 36)
    assert.deepEqual(mixed[0], { hour: 0, minute: 0 })
    assert.deepEqual(mixed[3], { hour: 1, minute: 30 })
    assert.deepEqual(mixed[4], { hour: 8, minute: 0 })

    // Step hours: 0 */4 * * * -> 6 triggers
    const every4h = getTodayTriggers(
      { enabled: true, rrule: '0 */4 * * *', timezone: 'Asia/Shanghai' },
      SAT_1300_SH
    )
    assert.deepEqual(
      every4h.map((s) => s.hour),
      [0, 4, 8, 12, 16, 20]
    )

    // Day-of-week matching: Mon/Thu only
    const monThuSat = getTodayTriggers(
      { enabled: true, rrule: '0 10 * * 1,4', timezone: 'Asia/Shanghai' },
      SAT_1300_SH
    )
    assert.deepEqual(monThuSat, [])

    const monThuMon = getTodayTriggers(
      { enabled: true, rrule: '0 10 * * 1,4', timezone: 'Asia/Shanghai' },
      MON_0900_SH
    )
    assert.deepEqual(monThuMon, [{ hour: 10, minute: 0 }])

    // Friday only: 0 1 * * 5
    const fri = getTodayTriggers(
      { enabled: true, rrule: '0 1 * * 5', timezone: 'Asia/Shanghai' },
      FRI_0030_SH
    )
    assert.deepEqual(fri, [{ hour: 1, minute: 0 }])
  })

  test('parses iCal RRULE formats (DAILY, WEEKLY, HOURLY)', () => {
    const parsed = parseRrule('FREQ=WEEKLY;BYDAY=MO,TH;BYHOUR=10;BYMINUTE=0')
    assert.deepEqual(parsed, {
      freq: 'WEEKLY',
      interval: 1,
      byHour: [10],
      byMinute: [0],
      byDay: [1, 4]
    })

    const daily = getTodayTriggers(
      { enabled: true, rrule: 'FREQ=DAILY;BYHOUR=9;BYMINUTE=15', timezone: 'Asia/Shanghai' },
      SAT_1300_SH
    )
    assert.deepEqual(daily, [{ hour: 9, minute: 15 }])

    const weeklyOnSat = getTodayTriggers(
      { enabled: true, rrule: 'FREQ=WEEKLY;BYDAY=MO,TH;BYHOUR=10;BYMINUTE=0', timezone: 'Asia/Shanghai' },
      SAT_1300_SH
    )
    assert.deepEqual(weeklyOnSat, [])

    const weeklyOnMon = getTodayTriggers(
      { enabled: true, rrule: 'FREQ=WEEKLY;BYDAY=MO,TH;BYHOUR=10;BYMINUTE=0', timezone: 'Asia/Shanghai' },
      MON_0900_SH
    )
    assert.deepEqual(weeklyOnMon, [{ hour: 10, minute: 0 }])

    const hourly = getTodayTriggers(
      { enabled: true, rrule: 'FREQ=HOURLY;INTERVAL=6;BYMINUTE=30', timezone: 'Asia/Shanghai' },
      SAT_1300_SH
    )
    assert.deepEqual(hourly, [
      { hour: 0, minute: 30 },
      { hour: 6, minute: 30 },
      { hour: 12, minute: 30 },
      { hour: 18, minute: 30 }
    ])
  })

  test('handles one-shot once.by with exact Asia/Shanghai timezone conversion', () => {
    // 2026-12-19 16:00+08:00 falls on today (12-19) in Asia/Shanghai
    const todayOnce = Date.parse('2026-12-19T16:00:00+08:00')
    assert.deepEqual(
      getTodayTriggers({ enabled: true, once: { by: todayOnce }, timezone: 'Asia/Shanghai' }, SAT_1300_SH),
      [{ hour: 16, minute: 0 }]
    )

    // 2026-12-19T16:30:00Z is 2026-12-20 00:30+08:00 (tomorrow in Shanghai!)
    const boundaryUtc = Date.parse('2026-12-19T16:30:00Z')
    assert.equal(getZonedParts(boundaryUtc, 'Asia/Shanghai').day, 20)
    assert.deepEqual(
      getTodayTriggers({ enabled: true, once: { by: boundaryUtc }, timezone: 'Asia/Shanghai' }, SAT_1300_SH),
      []
    )
    assert.deepEqual(
      getTodayTriggers({ enabled: true, once: { by: boundaryUtc }, timezone: 'UTC' }, SAT_1300_SH),
      [{ hour: 16, minute: 30 }]
    )
  })

  test('returns empty triggers for disabled automations', () => {
    assert.deepEqual(
      getTodayTriggers({ enabled: false, rrule: '0 9 * * *', timezone: 'Asia/Shanghai' }, SAT_1300_SH),
      []
    )
  })
})

describe('formatHumanSchedule & helpers', () => {
  test('formats concise English and Chinese schedule descriptions', () => {
    // English (default)
    assert.equal(formatHumanSchedule({ rrule: '10,40 8-23 * * *' }, 'Asia/Shanghai', 'en'), '08:10–23:40 every 30m')
    assert.equal(formatHumanSchedule({ rrule: '25 8-23 * * *' }, 'Asia/Shanghai', 'en'), '08:25–23:25 hourly')
    assert.equal(formatHumanSchedule({ rrule: '0 */4 * * *' }, 'Asia/Shanghai', 'en'), 'Every 4h')
    assert.equal(formatHumanSchedule({ rrule: '30 9,21 * * *' }, 'Asia/Shanghai', 'en'), 'Daily 09:30 / 21:30')
    assert.equal(formatHumanSchedule({ rrule: '0 10 * * 1,4' }, 'Asia/Shanghai', 'en'), 'Mon/Thu 10:00')
    assert.equal(formatHumanSchedule({ rrule: '0 1 * * 5' }, 'Asia/Shanghai', 'en'), 'Fri 01:00')
    assert.equal(
      formatHumanSchedule({
        once: { by: Date.parse('2026-12-19T16:00:00+08:00') },
        timezone: 'Asia/Shanghai'
      }, 'Asia/Shanghai', 'en'),
      'Once · 12-19 16:00'
    )

    // Simplified Chinese
    assert.equal(formatHumanSchedule({ rrule: '10,40 8-23 * * *' }, 'Asia/Shanghai', 'zh-CN'), '08:10–23:40 每30分')
    assert.equal(formatHumanSchedule({ rrule: '25 8-23 * * *' }, 'Asia/Shanghai', 'zh-CN'), '08:25–23:25 每小时')
    assert.equal(formatHumanSchedule({ rrule: '0 */4 * * *' }, 'Asia/Shanghai', 'zh-CN'), '每 4 小时整点')
    assert.equal(formatHumanSchedule({ rrule: '30 9,21 * * *' }, 'Asia/Shanghai', 'zh-CN'), '每日 09:30 / 21:30')
    assert.equal(formatHumanSchedule({ rrule: '0 10 * * 1,4' }, 'Asia/Shanghai', 'zh-CN'), '每周一/四 10:00')
    assert.equal(formatHumanSchedule({ rrule: '0 1 * * 5' }, 'Asia/Shanghai', 'zh-CN'), '每周五 01:00')
    assert.equal(formatHumanSchedule({ rrule: 'FREQ=DAILY;BYHOUR=9;BYMINUTE=15' }, 'Asia/Shanghai', 'zh-CN'), '每日 09:15')
    assert.equal(
      formatHumanSchedule({ rrule: 'FREQ=WEEKLY;BYDAY=MO,TH;BYHOUR=10;BYMINUTE=0' }, 'Asia/Shanghai', 'zh-CN'),
      '每周一/四 10:00'
    )
    assert.equal(
      formatHumanSchedule({
        once: { by: Date.parse('2026-12-19T16:00:00+08:00') },
        timezone: 'Asia/Shanghai'
      }, 'Asia/Shanghai', 'zh-CN'),
      '一次性 · 12-19 16:00'
    )

    // Japanese, Korean, German, French, Spanish, Traditional Chinese
    assert.equal(formatHumanSchedule({ rrule: '30 9 * * *' }, 'Asia/Tokyo', 'ja'), '毎日 09:30')
    assert.equal(formatHumanSchedule({ rrule: '30 9 * * *' }, 'Asia/Seoul', 'ko'), '매일 09:30')
    assert.equal(formatHumanSchedule({ rrule: '30 9 * * *' }, 'Europe/Berlin', 'de'), 'Täglich 09:30')
    assert.equal(formatHumanSchedule({ rrule: '30 9 * * *' }, 'Europe/Paris', 'fr'), 'Quotidien 09:30')
    assert.equal(formatHumanSchedule({ rrule: '30 9 * * *' }, 'Europe/Madrid', 'es'), 'Diario 09:30')
    assert.equal(formatHumanSchedule({ rrule: '0 10 * * 1,4' }, 'Asia/Taipei', 'zh-TW'), '每週一/四 10:00')
  })

  test('formats timestamps, countdowns, and computes missing nextRunAt', () => {
    assert.equal(formatMonthDayTime(SAT_1300_SH, 'Asia/Shanghai'), '12-19 13:00')
    assert.equal(formatRelativeCountdown(SAT_1300_SH + 10 * 60_000, SAT_1300_SH), '+10m')
    assert.equal(formatRelativeCountdown(SAT_1300_SH + 135 * 60_000, SAT_1300_SH), '+2h15m')
    assert.equal(formatRelativeCountdown(SAT_1300_SH + 26 * 3600_000, SAT_1300_SH), '+1d')
    assert.equal(formatRelativeCountdown(SAT_1300_SH, SAT_1300_SH, 'en'), 'Now')
    assert.equal(formatRelativeCountdown(SAT_1300_SH, SAT_1300_SH, 'zh-CN'), '即将')

    const nextTs = computeNextRunTs(
      { enabled: true, rrule: '0 15,18 * * *', timezone: 'Asia/Shanghai', nextRunAt: null },
      SAT_1300_SH
    )
    assert.equal(formatMonthDayTime(nextTs, 'Asia/Shanghai'), '12-19 15:00')
  })
})
