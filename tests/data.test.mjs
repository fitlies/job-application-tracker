import test from 'node:test';
import assert from 'node:assert/strict';
import { parseLink, normalizeApplications, normalizeScout, loadSheetData } from '../site/src/data.mjs';

test('parseLink extracts a Sheets HYPERLINK URL and display label', () => {
  assert.deepEqual(
    parseLink('=HYPERLINK("https://example.com/job/123","Vacancy")'),
    { url: 'https://example.com/job/123', label: 'Vacancy' }
  );
});

test('parseLink rejects non-http hyperlink targets', () => {
  assert.equal(parseLink('=HYPERLINK("javascript:alert(1)","Bad link")'), null);
});

test('normalizeApplications combines display values with hyperlink formulas', () => {
  const formatted = [
    ['Company', 'Role', 'Status', 'Applied date', 'Last update', 'Follow-up due', 'Min SGD/mo', 'Max SGD/mo', 'Vacancy', 'CV PDF', 'CV DOCX', 'Next action', 'Notes / evidence', 'Email source'],
    ['Example Co', 'Marketing Director', 'Shortlisted', '', '17 Dec 26', '', '8,000', 'S$10,000', 'Vacancy', '', '', 'Review fit', 'Application unconfirmed', '']
  ];
  const formulas = [
    formatted[0],
    ['Example Co', 'Marketing Director', 'Shortlisted', '', '17 Dec 26', '', '8,000', 'S$10,000', '=HYPERLINK("https://example.com/role","Vacancy")', '', '', 'Review fit', 'Application unconfirmed', '']
  ];

  assert.deepEqual(normalizeApplications(formatted, formulas), [{
    sheetRow: 2,
    company: 'Example Co',
    role: 'Marketing Director',
    status: 'Shortlisted',
    appliedDate: '',
    lastUpdate: '17 Dec 26',
    followUpDue: '',
    minSalary: 8000,
    maxSalary: 10000,
    vacancy: { url: 'https://example.com/role', label: 'Vacancy' },
    cvPdf: null,
    cvDocx: null,
    nextAction: 'Review fit',
    notes: 'Application unconfirmed',
    emailSource: null
  }]);
});

test('normalizeScout keeps calculated triage values and extracts vacancy links', () => {
  const formatted = [[
    'Company', 'Role', 'Master status', 'Triage', 'Fit score', 'Scout decision',
    'Scout link state', 'Scout saved date', 'Deadline', 'Min SGD/mo', 'Max SGD/mo',
    'Vacancy', 'Source', 'Scout ID', 'Master company key', 'Master role key',
    'Match basis', 'Scout stage'
  ], [
    'Example Co', 'Head of Growth', 'Not tracked', 'Review vacancy', '94%', 'pending',
    'Verified Live ✓', '15 Dec 26', '28 Dec 26', 'S$10,000', 'S$14,000',
    'Vacancy', 'Example Jobs', 'example-123', 'Example Co', 'Head of Growth',
    'Exact key only', ''
  ]];
  const formulas = [formatted[0], [
    'Example Co', 'Head of Growth', '=IF(...)', '=IF(...)', '94%', 'pending',
    'Verified Live ✓', '15 Dec 26', '28 Dec 26', 'S$10,000', 'S$14,000',
    '=HYPERLINK("https://example.com/scout","Vacancy")', 'Example Jobs',
    'example-123', 'Example Co', 'Head of Growth', 'Exact key only', ''
  ]];

  assert.deepEqual(normalizeScout(formatted, formulas), [{
    sheetRow: 2,
    company: 'Example Co', role: 'Head of Growth', masterStatus: 'Not tracked',
    triage: 'Review vacancy', fitScore: 94, scoutDecision: 'pending',
    linkState: 'Verified Live ✓', savedDate: '15 Dec 26', deadline: '28 Dec 26',
    minSalary: 10000, maxSalary: 14000,
    vacancy: { url: 'https://example.com/scout', label: 'Vacancy' },
    source: 'Example Jobs', scoutId: 'example-123', masterCompanyKey: 'Example Co',
    masterRoleKey: 'Head of Growth', matchBasis: 'Exact key only',
    scoutStage: '', lastVerifiedAt: '', verificationResult: ''
  }]);
});

test('loadSheetData fetches all three tabs with the OAuth token', async () => {
  const requests = [];
  const applicationRows = [
    ['Company', 'Role', 'Status', 'Applied date', 'Last update', 'Follow-up due', 'Min SGD/mo', 'Max SGD/mo', 'Vacancy', 'CV PDF', 'CV DOCX', 'Next action', 'Notes / evidence', 'Email source'],
    ['Example Co', 'Marketing Director', 'Applied', '17 Dec 26', '17 Dec 26', '24 Dec 26', '', '', '', '', '', 'Await response', '', '']
  ];
  const scoutRows = [[
    'Company', 'Role', 'Master status', 'Triage', 'Fit score', 'Scout decision',
    'Scout link state', 'Scout saved date', 'Deadline', 'Min SGD/mo', 'Max SGD/mo',
    'Vacancy', 'Source', 'Scout ID', 'Master company key', 'Master role key',
    'Match basis', 'Scout stage'
  ], [
    'Example Co', 'Head of Growth', 'Not tracked', 'Review vacancy', '94%', 'pending',
    'Verified Live ✓', '15 Dec 26', '', '', '', '', 'Example Jobs', 'example-123',
    'Example Co', 'Head of Growth', 'Exact key only', ''
  ]];
  const overviewRows = [[''], ['', 'Job application tracker']];
  const fetchImpl = async (url, options) => {
    requests.push({ url, options });
    const decoded = decodeURIComponent(url);
    let values = overviewRows;
    if (decoded.includes('Applications!A1:N')) values = applicationRows;
    if (decoded.includes('Scout feed') && decoded.includes('A1:T')) values = scoutRows;
    return { ok: true, json: async () => ({ values }) };
  };

  const controller = new AbortController();
  const result = await loadSheetData({
    spreadsheetId: 'sheet-123', accessToken: 'token-123', fetchImpl,
    signal: controller.signal
  });

  assert.equal(requests.length, 5);
  assert.equal(result.applications.length, 1);
  assert.equal(result.scout.length, 1);
  assert.deepEqual(result.overview, overviewRows);
  for (const request of requests) {
    assert.equal(request.options.headers.Authorization, 'Bearer token-123');
    assert.equal(request.options.signal, controller.signal);
  }
});

test('normalizeApplications skips blank rows without losing hyperlink alignment', () => {
  const populated = Array(14).fill('');
  populated[0] = 'Real Co';
  populated[1] = 'Director';
  const formulaRow = Array(14).fill('');
  formulaRow[8] = '=HYPERLINK("https://example.com/real","Vacancy")';
  const result = normalizeApplications([['Header'], [], populated], [['Header'], [], formulaRow]);
  assert.equal(result.length, 1);
  assert.equal(result[0].company, 'Real Co');
  assert.equal(result[0].sheetRow, 3);
  assert.equal(result[0].vacancy.url, 'https://example.com/real');
});

test('normalizeScout skips blank rows', () => {
  const populated = Array(18).fill('');
  populated[0] = 'Real Co';
  populated[1] = 'Director';
  populated[4] = 90;
  const result = normalizeScout([['Header'], [], populated], [['Header'], [], populated]);
  assert.equal(result.length, 1);
  assert.equal(result[0].company, 'Real Co');
  assert.equal(result[0].sheetRow, 3);
});
