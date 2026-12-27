const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');

process.env.TZ = 'Europe/Helsinki';
const out = mkdtempSync(join(tmpdir(), 'calendar-period-'));
after(() => rmSync(out, { recursive: true, force: true }));
execFileSync(process.execPath, [require.resolve('typescript/bin/tsc'), '--ignoreConfig', '--module', 'commonjs', '--target', 'es2022', '--outDir', out, 'src/lib/date.ts', 'src/lib/period.ts'], { stdio: 'inherit' });
const { periodRange, shiftPeriod, monthGrid, paymentSummary, addDays } = require(join(out, 'period.js'));
const { isValidDate } = require(join(out, 'date.js'));

test('calendar periods use Monday and clamp across month/year boundaries', () => {
  assert.deepEqual(periodRange('2027-01-01', 'week'), {from:'2026-12-28',to:'2027-01-03'});
  assert.deepEqual(periodRange('2028-02-20', 'month'), {from:'2028-02-01',to:'2028-02-29'});
  assert.equal(shiftPeriod('2027-01-31','month',1),'2027-02-28');
  assert.equal(addDays('2027-03-27',2),'2027-03-29');
  const grid = monthGrid('2027-01-01');
  assert.equal(grid.length % 7,0);
  assert.equal(grid[0],'2026-12-28');
  assert.equal(grid.at(-1),'2027-01-31');
  assert.equal(isValidDate('2027-02-30'),false);
});

test('payments follow received date, not lesson date, with every method and partial payment counted', () => {
  const payments = [
    {lesson_id:'a',amount_cents:1500,method:'mobilepay',paid_at:'2026-12-31T22:30:00Z'},
    {lesson_id:'a',amount_cents:1000,method:'cash',paid_at:'2027-02-01T10:00:00Z'},
    {lesson_id:'b',amount_cents:2000,method:'bank_transfer',paid_at:'2027-01-20T12:00:00Z'},
    {lesson_id:'c',amount_cents:999,method:'card',paid_at:'2026-12-31T21:59:59Z'},
  ];
  const lessons = [
    {id:'a',starts_at:'2027-01-05T12:00:00Z',price_cents:3500,status:'completed'},
    {id:'b',starts_at:'2026-12-01T12:00:00Z',price_cents:2000,status:'completed'},
    {id:'c',starts_at:'2027-01-05T12:00:00Z',price_cents:3500,status:'cancelled'},
  ];
  const report = paymentSummary(payments, lessons, periodRange('2027-01-01','month'));
  assert.equal(report.total,3500);
  assert.equal(report.received.length,2);
  assert.equal(report.byMethod.find(m=>m.method==='mobilepay').cents,1500);
  assert.equal(report.byMethod.find(m=>m.method==='bank_transfer').cents,2000);
  assert.equal(report.byMethod.find(m=>m.method==='cash').cents,0);
  assert.equal(report.planned,3500);
  assert.equal(report.outstanding,1000);
  assert.equal(report.cancelled,1);
});
