import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APPLICATION_STATUSES,
  updateApplication,
  promoteScout
} from '../site/src/actions.mjs';

test('exports the application statuses and quick action functions', () => {
  assert.deepEqual(APPLICATION_STATUSES, [
    'Applied', 'Shortlisted', 'Interview', 'Offer',
    'Rejected', 'Withdrawn', 'Skipped', 'Accepted'
  ]);
  assert.equal(typeof updateApplication, 'function');
  assert.equal(typeof promoteScout, 'function');
});

const validUpdate = {
  spreadsheetId: 'sheet-123',
  accessToken: 'token-123',
  rowNumber: 2,
  company: 'Example Co',
  role: 'Head of Growth',
  status: 'Interview',
  lastUpdate: '2026-12-17',
  followUpDue: '2026-12-24',
  expected: { status: 'Applied', followUpDue: '' }
};

const freshApplicationRow = ['Example Co', 'Head of Growth', 'Applied', '', '', ''];

test('updateApplication rejects invalid row numbers before fetching', async () => {
  let fetches = 0;
  const fetchImpl = async () => { fetches += 1; };
  for (const rowNumber of [1, 0, -2, 2.5, '2', null]) {
    await assert.rejects(
      updateApplication({ ...validUpdate, rowNumber, fetchImpl }),
      /rowNumber.*integer.*>= 2/i
    );
  }
  assert.equal(fetches, 0);
});

test('updateApplication rejects unsupported statuses before fetching', async () => {
  let fetches = 0;
  const fetchImpl = async () => { fetches += 1; };
  for (const status of ['=IMPORTXML("https://bad.invalid", "//a")', 'pending', '', null]) {
    await assert.rejects(
      updateApplication({ ...validUpdate, status, fetchImpl }),
      /status.*not.*allowed/i
    );
  }
  assert.equal(fetches, 0);
});

test('updateApplication rejects malformed and impossible ISO dates before fetching', async () => {
  let fetches = 0;
  const fetchImpl = async () => { fetches += 1; };
  const invalidDates = [
    ['lastUpdate', '2023-02-29'],
    ['lastUpdate', '2026-12-17T00:00:00Z'],
    ['lastUpdate', '17 Dec 2026'],
    ['lastUpdate', ''],
    ['followUpDue', '2026-02-30'],
    ['followUpDue', '2026-13-01'],
    ['followUpDue', '20261217'],
    ['followUpDue', null]
  ];
  for (const [field, value] of invalidDates) {
    await assert.rejects(
      updateApplication({ ...validUpdate, [field]: value, fetchImpl }),
      new RegExp(`${field}.*real ISO YYYY-MM-DD date`, 'i')
    );
  }
  assert.equal(fetches, 0);
});

function testDateSerial(isoDate) {
  return Date.parse(`${isoDate}T00:00:00Z`) / 86400000 + 25569;
}

function jsonResponse(payload, overrides = {}) {
  return { ok: true, status: 200, json: async () => payload, ...overrides };
}

test('updateApplication batch-updates only C, E and F then returns verified values', async () => {
  const requests = [];
  const controller = new AbortController();
  const fetchImpl = async (url, options = {}) => {
    requests.push({ url, options });
    if (decodeURIComponent(url).includes('Applications!A2:F2')) {
      return jsonResponse({ range: 'Applications!A2:F2', values: [freshApplicationRow] });
    }
    if (options.method === 'POST') {
      return jsonResponse({ spreadsheetId: 'sheet-123', totalUpdatedCells: 3 });
    }
    return jsonResponse({
      range: 'Applications!C2:F2',
      majorDimension: 'ROWS',
      values: [[
        'Interview',
        'unchanged applied date',
        testDateSerial('2026-12-17'),
        testDateSerial('2026-12-24')
      ]]
    });
  };

  const result = await updateApplication({
    ...validUpdate,
    fetchImpl,
    signal: controller.signal
  });

  assert.equal(requests.length, 3);
  assert.equal(
    requests[1].url,
    'https://sheets.googleapis.com/v4/spreadsheets/sheet-123/values:batchUpdate'
  );
  assert.equal(requests[1].options.method, 'POST');
  assert.deepEqual(JSON.parse(requests[1].options.body), {
    valueInputOption: 'USER_ENTERED',
    data: [
      { range: 'Applications!C2', values: [['Interview']] },
      { range: 'Applications!E2', values: [['2026-12-17']] },
      { range: 'Applications!F2', values: [['2026-12-24']] }
    ]
  });
  const readUrl = new URL(requests[2].url);
  assert.equal(
    decodeURIComponent(readUrl.pathname),
    '/v4/spreadsheets/sheet-123/values/Applications!C2:F2'
  );
  assert.equal(readUrl.searchParams.get('valueRenderOption'), 'UNFORMATTED_VALUE');
  assert.equal(readUrl.searchParams.get('dateTimeRenderOption'), 'SERIAL_NUMBER');
  for (const request of requests) {
    assert.equal(request.options.headers.Authorization, 'Bearer token-123');
    assert.equal(request.options.signal, controller.signal);
  }
  assert.deepEqual(result, {
    range: 'Applications!C2:F2',
    rowNumber: 2,
    status: 'Interview',
    lastUpdate: '2026-12-17',
    followUpDue: '2026-12-24'
  });
});

test('updateApplication throws when status or date read-back does not match', async () => {
  const matchingRow = [
    'Interview',
    'leave D untouched',
    testDateSerial('2026-12-17'),
    testDateSerial('2026-12-24')
  ];
  const mismatches = [
    ['Rejected', matchingRow[1], matchingRow[2], matchingRow[3]],
    ['Interview', matchingRow[1], matchingRow[2] + 1, matchingRow[3]],
    ['Interview', matchingRow[1], matchingRow[2], matchingRow[3] + 1],
    []
  ];
  for (const values of mismatches) {
    await assert.rejects(
      updateApplication({
        ...validUpdate,
        fetchImpl: async (url, options = {}) => {
          if (decodeURIComponent(url).includes('Applications!A2:F2')) {
            return jsonResponse({ values: [freshApplicationRow] });
          }
          return options.method === 'POST'
            ? jsonResponse({ totalUpdatedCells: 3 })
            : jsonResponse({ range: 'Applications!C2:F2', values: [values] });
        }
      }),
      /update.*verification failed/i
    );
  }
});

test('updateApplication clears a blank follow-up and accepts omitted trailing cells', async () => {
  const requests = [];
  const result = await updateApplication({
    ...validUpdate,
    followUpDue: '',
    fetchImpl: async (url, options = {}) => {
      requests.push({ url, options });
      if (decodeURIComponent(url).includes('Applications!A2:F2')) {
        return jsonResponse({ values: [freshApplicationRow] });
      }
      return options.method === 'POST'
        ? jsonResponse({ totalUpdatedCells: 3 })
        : jsonResponse({
          range: 'Applications!C2:F2',
          values: [['Interview', 'unchanged', testDateSerial('2026-12-17')]]
        });
    }
  });

  const write = JSON.parse(requests[1].options.body);
  assert.deepEqual(write.data[2], {
    range: 'Applications!F2',
    values: [['']]
  });
  assert.equal(result.followUpDue, '');
  assert.equal(result.range, 'Applications!C2:F2');
});

test('updateApplication surfaces failed write and read HTTP responses', async () => {
  for (const [failureAt, status] of [[1, 403], [2, 503]]) {
    let calls = 0;
    await assert.rejects(
      updateApplication({
        ...validUpdate,
        fetchImpl: async (url, options = {}) => {
          const call = calls++;
          if (call === failureAt) {
            return jsonResponse({ error: { message: 'mock failure' } }, { ok: false, status });
          }
          if (decodeURIComponent(url).includes('Applications!A2:F2')) {
            return jsonResponse({ values: [freshApplicationRow] });
          }
          return options.method === 'POST'
            ? jsonResponse({ totalUpdatedCells: 3 })
            : jsonResponse({
              values: [[
                'Interview', '', testDateSerial('2026-12-17'), testDateSerial('2026-12-24')
              ]]
            });
        }
      }),
      new RegExp(`Google Sheets request failed \\(${status}\\)`)
    );
    assert.equal(calls, failureAt + 1);
  }
});

test('updateApplication re-reads and exact-matches the opened identity immediately before writing', async () => {
  const requests = [];
  const result = await updateApplication({
    ...validUpdate,
    company: 'Example Co',
    role: 'Head of Growth',
    fetchImpl: async (url, options = {}) => {
      const decoded = decodeURIComponent(url);
      requests.push({ decoded, options });
      if (decoded.includes('Applications!A2:F2')) {
        return jsonResponse({ range: 'Applications!A2:F2', values: [freshApplicationRow] });
      }
      if (options.method === 'POST') return jsonResponse({ totalUpdatedCells: 3 });
      return jsonResponse({
        range: 'Applications!C2:F2',
        values: [['Interview', '', testDateSerial('2026-12-17'), testDateSerial('2026-12-24')]]
      });
    }
  });
  assert.equal(result.rowNumber, 2);
  assert.deepEqual(requests.map(request => request.decoded.includes('Applications!A2:F2')
    ? 'identity'
    : request.options.method === 'POST' ? 'write' : 'read-back'), ['identity', 'write', 'read-back']);
  const identityUrl = new URL(requests[0].decoded);
  assert.equal(identityUrl.searchParams.get('valueRenderOption'), 'FORMATTED_VALUE');
  assert.equal(identityUrl.searchParams.get('dateTimeRenderOption'), 'FORMATTED_STRING');
});

test('updateApplication rejects inserted or changed row identities before any write', async () => {
  for (const freshIdentity of [
    ['Other Co', 'Head of Growth'],
    ['Example Co', 'Other role'],
    ['example co', 'Head of Growth'],
    ['Example Co ', 'Head of Growth'],
    []
  ]) {
    let writes = 0;
    await assert.rejects(
      updateApplication({
        ...validUpdate,
        company: 'Example Co',
        role: 'Head of Growth',
        fetchImpl: async (url, options = {}) => {
          const decoded = decodeURIComponent(url);
          if (decoded.includes('Applications!A2:F2')) {
            return jsonResponse({ range: 'Applications!A2:F2', values: [freshIdentity] });
          }
          if (options.method === 'POST') {
            writes += 1;
            return jsonResponse({ totalUpdatedCells: 3 });
          }
          return jsonResponse({
            values: [['Interview', '', testDateSerial('2026-12-17'), testDateSerial('2026-12-24')]]
          });
        }
      }),
      /application row.*stale|identity.*changed|expected.*Example Co/i
    );
    assert.equal(writes, 0);
  }
});

test('updateApplication accepts a matching non-blank expected follow-up date', async () => {
  const result = await updateApplication({
    ...validUpdate,
    expected: { status: 'Applied', followUpDue: '2026-12-24' },
    fetchImpl: async (url, options = {}) => {
      const decoded = decodeURIComponent(url);
      if (decoded.includes('Applications!A2:F2')) {
        return jsonResponse({ values: [['Example Co', 'Head of Growth', 'Applied', '', '', '2026-12-24']] });
      }
      if (options.method === 'POST') return jsonResponse({ totalUpdatedCells: 3 });
      return jsonResponse({
        range: 'Applications!C2:F2',
        values: [['Interview', '', testDateSerial('2026-12-17'), testDateSerial('2026-12-24')]]
      });
    }
  });
  assert.equal(result.status, 'Interview');
  assert.equal(result.followUpDue, '2026-12-24');
});

test('updateApplication refuses a stale write when the row changed on another device', async () => {
  const cases = [
    { expected: { status: 'Applied', followUpDue: '' }, current: ['Example Co', 'Head of Growth', 'Interview', '', '', ''] },
    { expected: { status: 'Applied', followUpDue: '' }, current: ['Example Co', 'Head of Growth', 'Applied', '', '', '2026-12-20'] },
    { expected: { status: 'Applied', followUpDue: '2026-12-24' }, current: ['Example Co', 'Head of Growth', 'Applied', '', '', '2026-12-31'] },
    { expected: { status: 'Applied', followUpDue: '2026-12-24' }, current: ['Example Co', 'Head of Growth', 'Applied', '', '', ''] },
    { expected: { status: 'Applied', followUpDue: '2026-12-24' }, current: ['Example Co', 'Head of Growth', 'Rejected', '', '', '2026-12-31'] }
  ];
  for (const { expected, current } of cases) {
    let writes = 0;
    await assert.rejects(
      updateApplication({
        ...validUpdate,
        expected,
        fetchImpl: async (url, options = {}) => {
          const decoded = decodeURIComponent(url);
          if (decoded.includes('Applications!A2:F2')) {
            return jsonResponse({ range: 'Applications!A2:F2', values: [current] });
          }
          if (options.method === 'POST') {
            writes += 1;
            return jsonResponse({ totalUpdatedCells: 3 });
          }
          return jsonResponse({
            values: [['Interview', '', testDateSerial('2026-12-17'), testDateSerial('2026-12-24')]]
          });
        }
      }),
      error => {
        assert.equal(error.code, 'UPDATE_NEEDS_RECONCILIATION');
        assert.equal(error.needsReconciliation, true);
        assert.match(error.message, /changed on another device/i);
        assert.match(error.message, /refresh/i);
        assert.match(error.message, /Nothing was written/i);
        return true;
      }
    );
    assert.equal(writes, 0);
  }
});

test('updateApplication requires the loaded expected status and follow-up before fetching', async () => {
  let fetches = 0;
  for (const expected of [{}, { status: 'Applied' }, { followUpDue: '' }]) {
    await assert.rejects(
      updateApplication({ ...validUpdate, expected, fetchImpl: async () => { fetches += 1; } }),
      /expected\.status and expected\.followUpDue.*required/i
    );
  }
  assert.equal(fetches, 0);
});

const validScoutRecord = {
  sheetRow: 7,
  company: 'Example Co',
  role: 'Head of Growth',
  masterCompanyKey: 'example co',
  masterRoleKey: 'head of growth',
  masterStatus: 'Not tracked',
  triage: 'Review vacancy',
  fitScore: 94,
  scoutDecision: 'pending',
  linkState: 'Verified Live ✓',
  minSalary: 10000,
  maxSalary: 14000,
  vacancy: { url: 'https://example.com/jobs/123', label: 'Vacancy' },
  source: 'Example Jobs',
  scoutId: 'scout-123'
};

function freshScoutSnapshot(record = validScoutRecord) {
  const row = Array(16).fill('');
  row[0] = record.company;
  row[1] = record.role;
  row[2] = record.masterStatus;
  row[3] = record.triage;
  row[4] = record.fitScore;
  row[5] = record.scoutDecision;
  row[6] = record.linkState;
  row[14] = record.masterCompanyKey;
  row[15] = record.masterRoleKey;
  return row;
}

test('promoteScout requires nonempty opened master keys without display-name fallback', async () => {
  for (const field of ['masterCompanyKey', 'masterRoleKey']) {
    for (const value of [undefined, '', '   ']) {
      let fetches = 0;
      await assert.rejects(
        promoteScout({
          spreadsheetId: 'sheet-123',
          accessToken: 'token-123',
          record: { ...validScoutRecord, [field]: value },
          lastUpdate: '2026-12-17',
          fetchImpl: async () => { fetches += 1; }
        }),
        new RegExp(`${field}.*required`, 'i')
      );
      assert.equal(fetches, 0);
    }
  }
});

test('promoteScout freshly reads Scout identity, C:G, and master keys before duplicate lookup', async () => {
  const requests = [];
  await assert.rejects(
    promoteScout({
      spreadsheetId: 'sheet-123',
      accessToken: 'token-123',
      record: validScoutRecord,
      lastUpdate: '2026-12-17',
      fetchImpl: async (url, options = {}) => {
        const decoded = decodeURIComponent(url);
        requests.push({ decoded, options });
        if (decoded.includes("'Scout feed'!A7:P7")) {
          return jsonResponse({ values: [freshScoutSnapshot()] });
        }
        if (decoded.includes('Applications!A:B')) {
          return jsonResponse({ values: [['example co', 'head of growth']] });
        }
        throw new Error(`Unexpected request: ${decoded}`);
      }
    }),
    /duplicate/i
  );
  assert.deepEqual(requests.map(request => request.decoded.includes("'Scout feed'!A7:P7")
    ? 'fresh Scout A:P'
    : 'Applications duplicate check'), ['fresh Scout A:P', 'Applications duplicate check']);
  assert.equal(requests.every(request => request.options.method === 'GET'), true);
});

test('promoteScout rejects changed or blank fresh Scout identity, C:G, and master keys before append', async () => {
  const mutations = [
    [0, 'Other Co'], [1, 'Other role'], [2, 'Interview'], [3, 'Other triage'],
    [4, 1], [5, 'other decision'], [6, 'Check Portal ↗'], [14, 'other key'],
    [15, 'other key'], [14, ''], [15, '']
  ];
  for (const [index, value] of mutations) {
    const fresh = freshScoutSnapshot();
    fresh[index] = value;
    let writes = 0;
    await assert.rejects(
      promoteScout({
        spreadsheetId: 'sheet-123',
        accessToken: 'token-123',
        record: validScoutRecord,
        lastUpdate: '2026-12-17',
        fetchImpl: async (url, options = {}) => {
          const decoded = decodeURIComponent(url);
          if (decoded.includes("'Scout feed'!A7:P7")) return jsonResponse({ values: [fresh] });
          if (decoded.includes("'Scout feed'!C7:G7")) return jsonResponse({ values: [fresh.slice(2, 7)] });
          if (decoded.includes('Applications!A:B')) return jsonResponse({ values: [['Other Co', 'Other role']] });
          if (options.method === 'POST') {
            writes += 1;
            return jsonResponse({ updates: {} });
          }
          return jsonResponse({ values: [] });
        }
      }),
      /Scout row.*stale|master.*required|identity.*changed/i
    );
    assert.equal(writes, 0);
  }
});

test('promoteScout rejects ineligible records before fetching', async () => {
  let fetches = 0;
  const fetchImpl = async () => { fetches += 1; };
  const cases = [
    [{ sheetRow: 1 }, /sheetRow.*integer.*>= 2/i],
    [{ sheetRow: 2.5 }, /sheetRow.*integer.*>= 2/i],
    [{ company: '' }, /company.*required/i],
    [{ role: null }, /role.*required/i],
    [{ masterStatus: 'Shortlisted' }, /masterStatus.*Not tracked/i],
    [{ scoutDecision: 'passed' }, /scoutDecision.*passed/i],
    [{ linkState: 'Expired' }, /linkState.*Verified Live/i]
  ];
  for (const [patch, error] of cases) {
    await assert.rejects(
      promoteScout({
        spreadsheetId: 'sheet-123',
        accessToken: 'token-123',
        record: { ...validScoutRecord, ...patch },
        lastUpdate: '2026-12-17',
        fetchImpl
      }),
      error
    );
  }
  await assert.rejects(
    promoteScout({
      spreadsheetId: 'sheet-123',
      accessToken: 'token-123',
      record: validScoutRecord,
      lastUpdate: '2026-02-29',
      fetchImpl
    }),
    /lastUpdate.*real ISO YYYY-MM-DD date/i
  );
  assert.equal(fetches, 0);
});

test('promoteScout rejects non-HTTP and malformed vacancy URL objects before fetching', async () => {
  let fetches = 0;
  const invalidVacancies = [
    'https://example.com/job',
    {},
    { url: '' },
    { url: 'not a URL' },
    { url: 'javascript:alert(1)' },
    { url: 'ftp://example.com/job' }
  ];
  for (const vacancy of invalidVacancies) {
    await assert.rejects(
      promoteScout({
        spreadsheetId: 'sheet-123',
        accessToken: 'token-123',
        record: { ...validScoutRecord, vacancy },
        lastUpdate: '2026-12-17',
        fetchImpl: async () => { fetches += 1; }
      }),
      /vacancy.*HTTP\(S\).*URL object/i
    );
  }
  assert.equal(fetches, 0);
});

test('promoteScout rejects duplicate master company and role keys before append', async () => {
  const requests = [];
  await assert.rejects(
    promoteScout({
      spreadsheetId: 'sheet-123',
      accessToken: 'token-123',
      record: validScoutRecord,
      lastUpdate: '2026-12-17',
      fetchImpl: async (url, options = {}) => {
        requests.push({ url, options });
        const decoded = decodeURIComponent(url);
        if (decoded.includes("'Scout feed'!A7:P7")) {
          return jsonResponse({ range: "'Scout feed'!A7:P7", values: [freshScoutSnapshot()] });
        }
        return jsonResponse({
          range: 'Applications!A:B',
          values: [
            ['Company', 'Role'],
            ['Unrelated Co', 'Other role'],
            ['Example Co', 'Head of Growth']
          ]
        });
      }
    }),
    /duplicate.*example co.*head of growth/i
  );
  assert.equal(requests.length, 2);
  const url = new URL(requests[1].url);
  assert.equal(decodeURIComponent(url.pathname), '/v4/spreadsheets/sheet-123/values/Applications!A:B');
  assert.equal(url.searchParams.get('valueRenderOption'), 'UNFORMATTED_VALUE');
  assert.equal(requests.every(request => request.options.method === 'GET'), true);
});

test('promoteScout rejects stale, already-linked, and expired Scout rows before append', async () => {
  const states = [
    { row: ['Shortlisted', 'Review vacancy', 94, 'pending', 'Verified Live ✓'], error: /already linked/i },
    { row: ['Not tracked', 'Review vacancy', 94, 'passed', 'Verified Live ✓'], error: /stale.*passed/i },
    { row: ['Not tracked', 'Review vacancy', 94, 'pending', 'Expired'], error: /expired|no longer verified/i },
    { row: [], error: /stale/i }
  ];
  for (const { row, error } of states) {
    const requests = [];
    const fresh = freshScoutSnapshot();
    if (row.length) fresh.splice(2, 5, ...row);
    await assert.rejects(
      promoteScout({
        spreadsheetId: 'sheet-123',
        accessToken: 'token-123',
        record: validScoutRecord,
        lastUpdate: '2026-12-17',
        fetchImpl: async (url, options = {}) => {
          requests.push({ url, options });
          return jsonResponse({ range: "'Scout feed'!A7:P7", values: [row.length ? fresh : []] });
        }
      }),
      error
    );
    assert.equal(requests.length, 1);
    assert.equal(requests.every(request => request.options.method === 'GET'), true);
    const scoutUrl = new URL(requests[0].url);
    assert.equal(
      decodeURIComponent(scoutUrl.pathname),
      "/v4/spreadsheets/sheet-123/values/'Scout feed'!A7:P7"
    );
  }
});

test('promoteScout surfaces append HTTP failures without claiming success', async () => {
  let calls = 0;
  await assert.rejects(
    promoteScout({
      spreadsheetId: 'sheet-123',
      accessToken: 'token-123',
      record: validScoutRecord,
      lastUpdate: '2026-12-17',
      fetchImpl: async (url, options = {}) => {
        calls += 1;
        if (calls === 1) return jsonResponse({ values: [freshScoutSnapshot()] });
        if (calls === 2) return jsonResponse({ values: [['Other Co', 'Other role']] });
        assert.equal(options.method, 'POST');
        return jsonResponse({ error: { message: 'append failed' } }, { ok: false, status: 500 });
      }
    }),
    /Google Sheets request failed \(500\)/
  );
  assert.equal(calls, 3);
});

test('promoteScout appends one verified Applications row and confirms Scout becomes Shortlisted', async () => {
  const requests = [];
  const controller = new AbortController();
  const expectedRow = [
    'example co',
    'head of growth',
    'Shortlisted',
    '',
    '2026-12-17',
    '',
    10000,
    14000,
    '=HYPERLINK("https://example.com/jobs/123","Vacancy")',
    '',
    '',
    'Review vacancy and tailor CV',
    'Scout source: Example Jobs · Scout ID: scout-123',
    ''
  ];
  const expectedReadBack = [...expectedRow];
  expectedReadBack[4] = testDateSerial('2026-12-17');
  const fetchImpl = async (url, options = {}) => {
    requests.push({ url, options });
    switch (requests.length) {
      case 1:
        return jsonResponse({
          range: "'Scout feed'!A7:P7",
          values: [freshScoutSnapshot()]
        });
      case 2:
        return jsonResponse({
          range: 'Applications!A:B',
          values: [['Company', 'Role'], ['Other Co', 'Other role'], ['Trailing Co']]
        });
      case 3:
        return jsonResponse({
          spreadsheetId: 'sheet-123',
          updates: {
            spreadsheetId: 'sheet-123',
            updatedRange: 'Applications!A12:N12',
            updatedRows: 1,
            updatedColumns: 14,
            updatedCells: 14
          }
        });
      case 4:
        return jsonResponse({
          range: 'Applications!A12:N12',
          majorDimension: 'ROWS',
          values: [expectedReadBack.slice(0, 13)]
        });
      case 5:
        return jsonResponse({
          range: 'Applications!A:B',
          values: [['Company', 'Role'], ['Other Co', 'Other role'], ['example co', 'head of growth']]
        });
      case 6:
        return jsonResponse({ range: "'Scout feed'!C7", values: [['Shortlisted']] });
      default:
        throw new Error('Unexpected extra request');
    }
  };

  const result = await promoteScout({
    spreadsheetId: 'sheet-123',
    accessToken: 'token-123',
    record: validScoutRecord,
    lastUpdate: '2026-12-17',
    fetchImpl,
    signal: controller.signal
  });

  assert.equal(requests.length, 6);
  const appendUrl = new URL(requests[2].url);
  assert.equal(
    decodeURIComponent(appendUrl.pathname),
    '/v4/spreadsheets/sheet-123/values/Applications!A:N:append'
  );
  assert.equal(appendUrl.searchParams.get('valueInputOption'), 'USER_ENTERED');
  assert.equal(appendUrl.searchParams.get('insertDataOption'), 'INSERT_ROWS');
  assert.deepEqual(JSON.parse(requests[2].options.body), {
    range: 'Applications!A:N',
    majorDimension: 'ROWS',
    values: [expectedRow]
  });
  const appendedReadUrl = new URL(requests[3].url);
  assert.equal(
    decodeURIComponent(appendedReadUrl.pathname),
    '/v4/spreadsheets/sheet-123/values/Applications!A12:N12'
  );
  assert.equal(appendedReadUrl.searchParams.get('valueRenderOption'), 'FORMULA');
  assert.equal(
    decodeURIComponent(new URL(requests[4].url).pathname),
    '/v4/spreadsheets/sheet-123/values/Applications!A:B'
  );
  assert.equal(
    decodeURIComponent(new URL(requests[5].url).pathname),
    "/v4/spreadsheets/sheet-123/values/'Scout feed'!C7"
  );
  assert.equal(requests.filter(request => request.options.method === 'POST').length, 1);
  for (const request of requests) {
    assert.equal(request.options.headers.Authorization, 'Bearer token-123');
    assert.equal(request.options.signal, controller.signal);
  }
  assert.deepEqual(result, {
    range: 'Applications!A12:N12',
    company: 'example co',
    role: 'head of growth',
    status: 'Shortlisted',
    vacancy: 'https://example.com/jobs/123',
    scoutRow: 7,
    scoutStatus: 'Shortlisted'
  });
});

function matchingAppendedReadBack() {
  return [
    'example co',
    'head of growth',
    'Shortlisted',
    '',
    testDateSerial('2026-12-17'),
    '',
    10000,
    14000,
    '=HYPERLINK("https://example.com/jobs/123","Vacancy")',
    '',
    '',
    'Review vacancy and tailor CV',
    'Scout source: Example Jobs · Scout ID: scout-123',
    ''
  ];
}

function promotionReadBackFetch(appendedRow, scoutStatus = 'Shortlisted') {
  let calls = 0;
  return async () => {
    calls += 1;
    switch (calls) {
      case 1:
        return jsonResponse({ values: [freshScoutSnapshot()] });
      case 2:
        return jsonResponse({ values: [['Other Co', 'Other role']] });
      case 3:
        return jsonResponse({ updates: { updatedRange: 'Applications!A12:N12' } });
      case 4:
        return jsonResponse({ range: 'Applications!A12:N12', values: [appendedRow] });
      case 5:
        return jsonResponse({ values: [['Other Co', 'Other role'], ['example co', 'head of growth']] });
      case 6:
        return jsonResponse({ values: [[scoutStatus]] });
      default:
        throw new Error('Unexpected extra request');
    }
  };
}

test('promoteScout rejects a wrong value in every appended A:N cell', async () => {
  const matching = matchingAppendedReadBack();
  const wrongValues = [
    'wrong co',
    'wrong role',
    'Applied',
    'unexpected applied date',
    matching[4] + 1,
    testDateSerial('2026-12-18'),
    9999,
    19999,
    '=HYPERLINK("https://evil.invalid","Vacancy")',
    '=HYPERLINK("https://evil.invalid/cv.pdf","PDF")',
    '=HYPERLINK("https://evil.invalid/cv.docx","Word")',
    'Wrong next action',
    'Wrong provenance',
    '=HYPERLINK("https://evil.invalid/email","Email")'
  ];
  const mismatches = wrongValues.map((value, index) => {
    const row = [...matching];
    row[index] = value;
    return row;
  });
  mismatches.push([]);
  for (const appendedRow of mismatches) {
    await assert.rejects(
      promoteScout({
        spreadsheetId: 'sheet-123',
        accessToken: 'token-123',
        record: validScoutRecord,
        lastUpdate: '2026-12-17',
        fetchImpl: promotionReadBackFetch(appendedRow)
      }),
      /append verification failed/i
    );
  }
});

test('promoteScout rejects a Scout row that does not become Shortlisted', async () => {
  for (const scoutStatus of ['Not tracked', '']) {
    await assert.rejects(
      promoteScout({
        spreadsheetId: 'sheet-123',
        accessToken: 'token-123',
        record: validScoutRecord,
        lastUpdate: '2026-12-17',
        fetchImpl: promotionReadBackFetch(matchingAppendedReadBack(), scoutStatus)
      }),
      /Scout promotion verification failed/i
    );
  }
});

test('promoteScout prefixes formula-like text and escapes hyperlink quotes', async () => {
  const record = {
    ...validScoutRecord,
    company: '=1+1',
    role: '@cmd',
    masterCompanyKey: '=1+1',
    masterRoleKey: '@cmd',
    vacancy: { url: 'https://example.com/search?q="growth"', label: 'Vacancy' }
  };
  const expectedFormula = '=HYPERLINK("https://example.com/search?q=""growth""","Vacancy")';
  const requests = [];
  const fetchImpl = async (url, options = {}) => {
    requests.push({ url, options });
    switch (requests.length) {
      case 1:
        return jsonResponse({ values: [freshScoutSnapshot(record)] });
      case 2:
        return jsonResponse({ values: [['Other Co', 'Other role']] });
      case 3:
        return jsonResponse({ updates: { updatedRange: 'Applications!A12:N12' } });
      case 4:
        return jsonResponse({
          values: [[
            '=1+1', '@cmd', 'Shortlisted', '', testDateSerial('2026-12-17'), '', 10000, 14000,
            expectedFormula, '', '', 'Review vacancy and tailor CV',
            'Scout source: Example Jobs · Scout ID: scout-123'
          ]]
        });
      case 5:
        return jsonResponse({ values: [['=1+1', '@cmd']] });
      case 6:
        return jsonResponse({ values: [['Shortlisted']] });
      default:
        throw new Error('Unexpected extra request');
    }
  };

  const result = await promoteScout({
    spreadsheetId: 'sheet-123',
    accessToken: 'token-123',
    record,
    lastUpdate: '2026-12-17',
    fetchImpl
  });

  const appendedRow = JSON.parse(requests[2].options.body).values[0];
  assert.equal(appendedRow[0], "'=1+1");
  assert.equal(appendedRow[1], "'@cmd");
  assert.equal(appendedRow[8], expectedFormula);
  assert.equal(result.company, '=1+1');
  assert.equal(result.role, '@cmd');
  assert.equal(result.vacancy, 'https://example.com/search?q="growth"');
});

test('promoteScout appends blank salary and vacancy cells when those values are absent', async () => {
  const record = {
    ...validScoutRecord,
    minSalary: '',
    maxSalary: undefined,
    vacancy: undefined
  };
  const requests = [];
  const fetchImpl = async (url, options = {}) => {
    requests.push({ url, options });
    switch (requests.length) {
      case 1:
        return jsonResponse({ values: [freshScoutSnapshot(record)] });
      case 2:
        return jsonResponse({ values: [['Other Co', 'Other role']] });
      case 3:
        return jsonResponse({ updates: { updatedRange: 'Applications!A12:N12' } });
      case 4:
        return jsonResponse({
          values: [[
            'example co', 'head of growth', 'Shortlisted', '', testDateSerial('2026-12-17'), '',
            '', '', '', '', '', 'Review vacancy and tailor CV',
            'Scout source: Example Jobs · Scout ID: scout-123'
          ]]
        });
      case 5:
        return jsonResponse({ values: [['example co', 'head of growth']] });
      case 6:
        return jsonResponse({ values: [['Shortlisted']] });
      default:
        throw new Error('Unexpected extra request');
    }
  };

  const result = await promoteScout({
    spreadsheetId: 'sheet-123',
    accessToken: 'token-123',
    record,
    lastUpdate: '2026-12-17',
    fetchImpl
  });

  const appendedRow = JSON.parse(requests[2].options.body).values[0];
  assert.equal(appendedRow.length, 14);
  assert.equal(appendedRow[6], '');
  assert.equal(appendedRow[7], '');
  assert.equal(appendedRow[8], '');
  assert.equal(appendedRow[13], '');
  assert.equal(result.vacancy, '');
});

test('promoteScout marks append-dispatch and read-back failures as indeterminate', async () => {
  for (const scenario of ['append-http', 'append-read-http', 'row-mismatch', 'key-read-http', 'missing-key']) {
    let appendDispatched = false;
    let writes = 0;
    const fetchImpl = async (url, options = {}) => {
      const decoded = decodeURIComponent(url);
      if (decoded.includes(':append')) {
        appendDispatched = true;
        writes += 1;
        if (scenario === 'append-http') {
          return jsonResponse({ error: { message: 'mock append failure' } }, { ok: false, status: 500 });
        }
        return jsonResponse({ updates: { updatedRange: 'Applications!A12:N12' } });
      }
      if (decoded.includes("'Scout feed'!A7:P7")) return jsonResponse({ values: [freshScoutSnapshot()] });
      if (decoded.includes("'Scout feed'!C7:G7")) {
        return jsonResponse({ values: [freshScoutSnapshot().slice(2, 7)] });
      }
      if (decoded.includes('Applications!A12:N12')) {
        if (scenario === 'append-read-http') {
          return jsonResponse({ error: { message: 'mock read failure' } }, { ok: false, status: 503 });
        }
        const row = matchingAppendedReadBack();
        if (scenario === 'row-mismatch') row[12] = 'wrong provenance';
        return jsonResponse({ values: [row] });
      }
      if (decoded.includes('Applications!A:B')) {
        if (!appendDispatched) return jsonResponse({ values: [['Other Co', 'Other role']] });
        if (scenario === 'key-read-http') {
          return jsonResponse({ error: { message: 'mock key read failure' } }, { ok: false, status: 503 });
        }
        return jsonResponse({
          values: scenario === 'missing-key' ? [['Other Co', 'Other role']] : [['example co', 'head of growth']]
        });
      }
      if (decoded.includes("'Scout feed'!C7")) return jsonResponse({ values: [['Shortlisted']] });
      throw new Error(`Unexpected request: ${decoded}`);
    };
    await assert.rejects(
      promoteScout({
        spreadsheetId: 'sheet-123',
        accessToken: 'token-123',
        record: validScoutRecord,
        lastUpdate: '2026-12-17',
        fetchImpl
      }),
      error => {
        assert.equal(error.indeterminate, true, scenario);
        assert.equal(error.needsReview, true, scenario);
        assert.equal(error.code, 'PROMOTION_INDETERMINATE', scenario);
        assert.match(error.message, /indeterminate/i, scenario);
        assert.match(error.message, /refresh/i, scenario);
        assert.match(error.message, /before retrying/i, scenario);
        return true;
      }
    );
    assert.equal(writes, 1, scenario);
  }
});

test('two interleaved promotions both reject duplicate read-back without success, retry, or cleanup', async () => {
  let applicationKeyReads = 0;
  let postAppendKeyReads = 0;
  let appendCount = 0;
  let releaseBothAppends;
  const bothAppends = new Promise(resolve => { releaseBothAppends = resolve; });
  const requests = [];
  const fetchImpl = async (url, options = {}) => {
    const decoded = decodeURIComponent(url);
    requests.push({ decoded, method: options.method || 'GET' });
    if (decoded.includes(':append')) {
      appendCount += 1;
      const appendedRowNumber = 11 + appendCount;
      if (appendCount === 2) releaseBothAppends();
      return jsonResponse({ updates: { updatedRange: `Applications!A${appendedRowNumber}:N${appendedRowNumber}` } });
    }
    if (decoded.includes("'Scout feed'!A7:P7")) return jsonResponse({ values: [freshScoutSnapshot()] });
    if (decoded.includes("'Scout feed'!C7:G7")) {
      return jsonResponse({ values: [freshScoutSnapshot().slice(2, 7)] });
    }
    if (/Applications!A1[23]:N1[23]/.test(decoded)) {
      await bothAppends;
      return jsonResponse({ values: [matchingAppendedReadBack()] });
    }
    if (decoded.includes('Applications!A:B')) {
      applicationKeyReads += 1;
      if (applicationKeyReads <= 2) return jsonResponse({ values: [['Other Co', 'Other role']] });
      postAppendKeyReads += 1;
      await bothAppends;
      return jsonResponse({
        values: [['example co', 'head of growth'], ['Example Co', 'Head of Growth']]
      });
    }
    if (decoded.includes("'Scout feed'!C7")) return jsonResponse({ values: [['Shortlisted']] });
    throw new Error(`Unexpected request: ${decoded}`);
  };
  const input = {
    spreadsheetId: 'sheet-123',
    accessToken: 'token-123',
    record: validScoutRecord,
    lastUpdate: '2026-12-17',
    fetchImpl
  };
  const outcomes = await Promise.allSettled([promoteScout(input), promoteScout(input)]);
  assert.equal(appendCount, 2);
  assert.equal(postAppendKeyReads, 2);
  assert.deepEqual(outcomes.map(outcome => outcome.status), ['rejected', 'rejected']);
  for (const outcome of outcomes) {
    assert.equal(outcome.reason.code, 'PROMOTION_NEEDS_RECONCILIATION');
    assert.equal(outcome.reason.indeterminate, true);
    assert.equal(outcome.reason.needsReview, true);
    assert.equal(outcome.reason.needsReconciliation, true);
    assert.match(outcome.reason.message, /needs reconciliation/i);
    assert.match(outcome.reason.message, /refresh/i);
    assert.match(outcome.reason.message, /before retrying/i);
  }
  assert.equal(requests.filter(request => request.method === 'POST').length, 2);
  assert.equal(requests.some(request => ['DELETE', 'PATCH', 'PUT'].includes(request.method)), false);
});

test('promoteScout rejects non-numeric salary values before fetching', async () => {
  let fetches = 0;
  const invalidSalaries = [
    ['minSalary', '10,000'],
    ['minSalary', Number.NaN],
    ['maxSalary', '=1+1'],
    ['maxSalary', Number.POSITIVE_INFINITY],
    ['maxSalary', {}]
  ];
  for (const [field, value] of invalidSalaries) {
    await assert.rejects(
      promoteScout({
        spreadsheetId: 'sheet-123',
        accessToken: 'token-123',
        record: { ...validScoutRecord, [field]: value },
        lastUpdate: '2026-12-17',
        fetchImpl: async () => { fetches += 1; }
      }),
      new RegExp(`${field}.*finite number or blank`, 'i')
    );
  }
  assert.equal(fetches, 0);
});
