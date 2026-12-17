import test from 'node:test';
import assert from 'node:assert/strict';

test('formatted sheet follow-ups parse into Singapore calendar buckets', async () => {
  const { parseFollowUpDate, followUpGroup } = await import('../site/src/dates.mjs');
  assert.equal(parseFollowUpDate('2026-12-24'), '2026-12-24');
  assert.equal(parseFollowUpDate('24 Dec 26'), '2026-12-24');
  assert.equal(parseFollowUpDate('4 Jan 2027'), '2027-01-04');
  assert.equal(parseFollowUpDate('not a date'), '');
  assert.equal(parseFollowUpDate('2026-02-31'), '');
  assert.equal(parseFollowUpDate('31 Feb 26'), '');
  assert.equal(followUpGroup('16 Dec 26', '2026-12-17'), 'overdue');
  assert.equal(followUpGroup('17 Dec 26', '2026-12-17'), 'today');
  assert.equal(followUpGroup('18 Dec 26', '2026-12-17'), 'upcoming');
  assert.equal(followUpGroup('', '2026-12-17'), 'none');
});

test('Singapore date keys respect the UTC+8 day boundary', async () => {
  const { singaporeDateKey } = await import('../site/src/dates.mjs');
  assert.equal(singaporeDateKey(new Date('2026-12-17T15:59:59Z')), '2026-12-17');
  assert.equal(singaporeDateKey(new Date('2026-12-17T16:00:00Z')), '2026-12-18');
});

test('Snooze adds seven Singapore calendar days across month boundaries', async () => {
  const { snoozeDateKey } = await import('../site/src/dates.mjs');
  assert.equal(snoozeDateKey(new Date('2026-12-17T12:00:00+08:00')), '2026-12-24');
  assert.equal(snoozeDateKey(new Date('2026-12-31T12:00:00+08:00')), '2027-01-07');
});

test('urgent follow-up count includes overdue and today only', async () => {
  const { urgentFollowUpCount } = await import('../site/src/dates.mjs');
  const records = [
    { followUpDue: '16 Dec 26' },
    { followUpDue: '17 Dec 26' },
    { followUpDue: '18 Dec 26' },
    { followUpDue: '' },
    { followUpDue: 'invalid' }
  ];
  assert.equal(urgentFollowUpCount(records, '2026-12-17'), 2);
});
