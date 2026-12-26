const HYPERLINK_PATTERN = /^=HYPERLINK\(\s*"((?:[^"]|"")*)"\s*(?:,\s*"((?:[^"]|"")*)"\s*)?\)$/i;

export function parseLink(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const cell = value.trim();
  const formula = cell.match(HYPERLINK_PATTERN);
  if (formula) {
    const url = formula[1].replaceAll('""', '"');
    if (!/^https?:\/\//i.test(url)) return null;
    return {
      url,
      label: (formula[2] || 'Open link').replaceAll('""', '"')
    };
  }
  if (/^https?:\/\//i.test(cell)) return { url: cell, label: 'Open link' };
  return null;
}

function numericValue(value, fallback = '') {
  if (value == null || String(value).trim() === '') return fallback;
  const numeric = typeof value === 'number'
    ? value
    : Number(String(value).replaceAll(',', '').replace(/[^0-9.+-]/g, ''));
  return Number.isFinite(numeric) ? numeric : fallback;
}

export function normalizeApplications(formatted, formulas) {
  return formatted.slice(1).flatMap((row, index) => {
    if (!row.some(cell => String(cell ?? '').trim())) return [];
    const formulaRow = formulas[index + 1] || [];
    return {
      sheetRow: index + 2,
      company: row[0] || '',
      role: row[1] || '',
      status: row[2] || '',
      appliedDate: row[3] || '',
      lastUpdate: row[4] || '',
      followUpDue: row[5] || '',
      minSalary: numericValue(row[6]),
      maxSalary: numericValue(row[7]),
      vacancy: parseLink(formulaRow[8]),
      cvPdf: parseLink(formulaRow[9]),
      cvDocx: parseLink(formulaRow[10]),
      nextAction: row[11] || '',
      notes: row[12] || '',
      emailSource: parseLink(formulaRow[13])
    };
  });
}

export function normalizeScout(formatted, formulas) {
  return formatted.slice(1).flatMap((row, index) => {
    if (!row.some(cell => String(cell ?? '').trim())) return [];
    const formulaRow = formulas[index + 1] || [];
    return {
      sheetRow: index + 2,
      company: row[0] || '',
      role: row[1] || '',
      masterStatus: row[2] || '',
      triage: row[3] || '',
      fitScore: numericValue(row[4], 0),
      scoutDecision: row[5] || '',
      linkState: row[6] || '',
      savedDate: row[7] || '',
      deadline: row[8] || '',
      minSalary: numericValue(row[9]),
      maxSalary: numericValue(row[10]),
      vacancy: parseLink(formulaRow[11]),
      source: row[12] || '',
      scoutId: row[13] || '',
      masterCompanyKey: row[14] || '',
      masterRoleKey: row[15] || '',
      matchBasis: row[16] || '',
      scoutStage: row[17] || '',
      lastVerifiedAt: row[18] || '',
      verificationResult: row[19] || ''
    };
  });
}

async function fetchValues({ spreadsheetId, accessToken, fetchImpl, range, renderOption, signal }) {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}?valueRenderOption=${renderOption}&dateTimeRenderOption=FORMATTED_STRING`;
  const response = await fetchImpl(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal
  });
  if (!response.ok) throw new Error(`Google Sheets request failed (${response.status})`);
  const payload = await response.json();
  return payload.values || [];
}

export async function loadSheetData({ spreadsheetId, accessToken, fetchImpl = fetch, signal }) {
  const shared = { spreadsheetId, accessToken, fetchImpl, signal };
  const [overview, applications, applicationFormulas, scout, scoutFormulas] = await Promise.all([
    fetchValues({ ...shared, range: 'Overview!A1:E30', renderOption: 'FORMATTED_VALUE' }),
    fetchValues({ ...shared, range: 'Applications!A1:N', renderOption: 'FORMATTED_VALUE' }),
    fetchValues({ ...shared, range: 'Applications!A1:N', renderOption: 'FORMULA' }),
    fetchValues({ ...shared, range: "'Scout feed'!A1:T", renderOption: 'FORMATTED_VALUE' }),
    fetchValues({ ...shared, range: "'Scout feed'!A1:T", renderOption: 'FORMULA' })
  ]);
  return {
    overview,
    applications: normalizeApplications(applications, applicationFormulas),
    scout: normalizeScout(scout, scoutFormulas)
  };
}
