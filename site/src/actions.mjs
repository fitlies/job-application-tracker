export const APPLICATION_STATUSES = Object.freeze([
  'Applied', 'Shortlisted', 'Interview', 'Offer',
  'Rejected', 'Withdrawn', 'Skipped', 'Accepted'
]);

function assertIsoDate(value, field, allowBlank = false) {
  if (allowBlank && value === '') return;
  const match = typeof value === 'string' && value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) throw new Error(`${field} must be a real ISO YYYY-MM-DD date`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    throw new Error(`${field} must be a real ISO YYYY-MM-DD date`);
  }
}

function protectUserText(value) {
  const text = String(value ?? '');
  return /^\s*[=+\-@]/.test(text) ? `'${text}` : text;
}

function textCellMatches(actual, expected) {
  return actual === expected || actual === protectUserText(expected);
}

function blankCell(value) {
  return value == null || value === '';
}

function scalarCellMatches(actual, expected) {
  return expected === '' ? blankCell(actual) : actual === expected;
}

function salaryCell(value, field) {
  if (value == null || value === '') return '';
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`record.${field} must be a finite number or blank`);
  }
  return value;
}

function isoDateSerial(value) {
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date.getTime() / 86400000 + 25569;
}

function indeterminatePromotionError(detail, cause) {
  const error = new Error(
    `Application promotion is indeterminate after append dispatch. Refresh, review, and reconcile the sheet before retrying. ${detail}`
  );
  error.code = 'PROMOTION_INDETERMINATE';
  error.indeterminate = true;
  error.needsReview = true;
  if (cause) error.cause = cause;
  return error;
}

function reconciliationUpdateError(company, role) {
  const error = new Error(
    `Application changed on another device since you last loaded it (${company} / ${role}). Refresh to see the latest values, then retry. Nothing was written.`
  );
  error.code = 'UPDATE_NEEDS_RECONCILIATION';
  error.needsReconciliation = true;
  return error;
}

function reconciliationPromotionError(count, company, role) {
  const error = new Error(
    `Application promotion needs reconciliation: found ${count} matching Applications rows after append for ${company} / ${role}. Refresh and reconcile the sheet before retrying; no automatic retry or deletion was attempted.`
  );
  error.code = 'PROMOTION_NEEDS_RECONCILIATION';
  error.indeterminate = true;
  error.needsReview = true;
  error.needsReconciliation = true;
  return error;
}

async function sheetsRequest({ spreadsheetId, accessToken, fetchImpl, signal }, path, options = {}) {
  const query = new URLSearchParams(options.query || {});
  const suffix = query.size ? `?${query}` : '';
  const response = await fetchImpl(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}${path}${suffix}`,
    {
      method: options.method || 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        ...(options.body ? { 'Content-Type': 'application/json' } : {})
      },
      ...(options.body ? { body: JSON.stringify(options.body) } : {}),
      signal
    }
  );
  if (!response.ok) {
    throw new Error(`Google Sheets request failed (${response.status})`);
  }
  return response.json();
}

export async function updateApplication({
  spreadsheetId,
  accessToken,
  rowNumber,
  company,
  role,
  status,
  followUpDue,
  lastUpdate,
  expected = {},
  fetchImpl = fetch,
  signal
}) {
  if (!Number.isInteger(rowNumber) || rowNumber < 2) {
    throw new Error('rowNumber must be an integer >= 2');
  }
  if (!APPLICATION_STATUSES.includes(status)) {
    throw new Error('status is not an allowed application status');
  }
  assertIsoDate(lastUpdate, 'lastUpdate');
  assertIsoDate(followUpDue, 'followUpDue', true);
  if (typeof company !== 'string' || !company.trim()) throw new Error('company is required');
  if (typeof role !== 'string' || !role.trim()) throw new Error('role is required');
  if (typeof expected.status !== 'string' || typeof expected.followUpDue !== 'string') {
    throw new Error('expected.status and expected.followUpDue (the values last loaded) are required to refuse overwriting another device\'s changes');
  }

  const shared = { spreadsheetId, accessToken, fetchImpl, signal };
  const identityRange = `Applications!A${rowNumber}:F${rowNumber}`;
  const identity = await sheetsRequest(shared, `/values/${encodeURIComponent(identityRange)}`, {
    query: { valueRenderOption: 'FORMATTED_VALUE', dateTimeRenderOption: 'FORMATTED_STRING' }
  });
  const currentIdentity = identity.values?.[0] || [];
  if (currentIdentity[0] !== company || currentIdentity[1] !== role) {
    throw new Error(`Application row is stale or its identity changed at ${identityRange}; expected ${company} / ${role}`);
  }
  const statusMatches = blankCell(expected.status)
    ? blankCell(currentIdentity[2])
    : currentIdentity[2] === expected.status;
  const followUpMatches = blankCell(expected.followUpDue)
    ? blankCell(currentIdentity[5])
    : currentIdentity[5] === expected.followUpDue;
  if (!statusMatches || !followUpMatches) {
    throw reconciliationUpdateError(company, role);
  }
  await sheetsRequest(shared, '/values:batchUpdate', {
    method: 'POST',
    body: {
      valueInputOption: 'USER_ENTERED',
      data: [
        { range: `Applications!C${rowNumber}`, values: [[status]] },
        { range: `Applications!E${rowNumber}`, values: [[lastUpdate]] },
        { range: `Applications!F${rowNumber}`, values: [[followUpDue]] }
      ]
    }
  });
  const range = `Applications!C${rowNumber}:F${rowNumber}`;
  const readBack = await sheetsRequest(shared, `/values/${encodeURIComponent(range)}`, {
    query: { valueRenderOption: 'UNFORMATTED_VALUE', dateTimeRenderOption: 'SERIAL_NUMBER' }
  });
  const values = readBack.values?.[0] || [];
  const followUpVerified = followUpDue === ''
    ? values[3] == null || values[3] === ''
    : values[3] === isoDateSerial(followUpDue);
  const verified = values[0] === status
    && values[2] === isoDateSerial(lastUpdate)
    && followUpVerified;
  if (!verified) {
    throw new Error(`Application update verification failed for ${range}`);
  }
  return {
    range: readBack.range || range,
    rowNumber,
    status,
    lastUpdate,
    followUpDue
  };
}

export async function promoteScout({
  spreadsheetId,
  accessToken,
  record,
  lastUpdate,
  fetchImpl = fetch,
  signal
}) {
  if (!record || typeof record !== 'object') throw new Error('record is required');
  if (!Number.isInteger(record.sheetRow) || record.sheetRow < 2) {
    throw new Error('record.sheetRow must be an integer >= 2');
  }
  if (typeof record.company !== 'string' || !record.company.trim()) {
    throw new Error('record.company is required');
  }
  if (typeof record.role !== 'string' || !record.role.trim()) {
    throw new Error('record.role is required');
  }
  if (typeof record.masterCompanyKey !== 'string' || !record.masterCompanyKey.trim()) {
    throw new Error('record.masterCompanyKey is required');
  }
  if (typeof record.masterRoleKey !== 'string' || !record.masterRoleKey.trim()) {
    throw new Error('record.masterRoleKey is required');
  }
  if (record.masterStatus !== 'Not tracked') {
    throw new Error("record.masterStatus must be 'Not tracked'");
  }
  if (record.scoutDecision === 'passed') {
    throw new Error("record.scoutDecision must not be 'passed'");
  }
  if (record.linkState !== 'Verified Live ✓') {
    throw new Error("record.linkState must be 'Verified Live ✓'");
  }
  if (record.vacancy != null) {
    let vacancyUrl;
    try {
      vacancyUrl = typeof record.vacancy === 'object' && typeof record.vacancy.url === 'string'
        ? new URL(record.vacancy.url)
        : null;
    } catch {
      vacancyUrl = null;
    }
    if (!vacancyUrl || !['http:', 'https:'].includes(vacancyUrl.protocol)) {
      throw new Error('record.vacancy must be an HTTP(S) URL object');
    }
  }
  assertIsoDate(lastUpdate, 'lastUpdate');

  const minSalary = salaryCell(record.minSalary, 'minSalary');
  const maxSalary = salaryCell(record.maxSalary, 'maxSalary');
  const masterCompanyKey = record.masterCompanyKey;
  const masterRoleKey = record.masterRoleKey;
  const shared = { spreadsheetId, accessToken, fetchImpl, signal };
  const scoutRange = `'Scout feed'!A${record.sheetRow}:P${record.sheetRow}`;
  const scout = await sheetsRequest(shared, `/values/${encodeURIComponent(scoutRange)}`, {
    query: { valueRenderOption: 'UNFORMATTED_VALUE', dateTimeRenderOption: 'SERIAL_NUMBER' }
  });
  const current = scout.values?.[0] || [];
  const freshMasterKeysPresent = typeof current[14] === 'string' && current[14].trim()
    && typeof current[15] === 'string' && current[15].trim();
  if (current[0] !== record.company || current[1] !== record.role
    || !freshMasterKeysPresent
    || current[14] !== masterCompanyKey || current[15] !== masterRoleKey) {
    throw new Error(`Scout row is stale: opened identity or master keys changed at ${scoutRange}`);
  }
  if (current[2] === 'Shortlisted') throw new Error('Scout row is already linked');
  if (current[5] === 'passed') throw new Error('Scout row is stale: scoutDecision is now passed');
  if (current[6] !== 'Verified Live ✓') {
    throw new Error('Scout row is stale: opening is expired or no longer verified live');
  }
  const currentCG = current.slice(2, 7);
  const openedCG = [record.masterStatus, record.triage, record.fitScore, record.scoutDecision, record.linkState];
  if (currentCG.length !== openedCG.length || currentCG.some((value, index) => value !== openedCG[index])) {
    throw new Error(`Scout row is stale: opened C:G values changed at ${scoutRange}`);
  }

  const applications = await sheetsRequest(shared, `/values/${encodeURIComponent('Applications!A:B')}`, {
    query: { valueRenderOption: 'UNFORMATTED_VALUE', dateTimeRenderOption: 'SERIAL_NUMBER' }
  });
  const key = value => String(value ?? '').trim().toLowerCase();
  const duplicate = (applications.values || []).some(row => (
    key(row[0]) === key(masterCompanyKey) && key(row[1]) === key(masterRoleKey)
  ));
  if (duplicate) {
    throw new Error(`Duplicate application for ${masterCompanyKey} / ${masterRoleKey}`);
  }

  const vacancyUrl = record.vacancy?.url || '';
  const vacancyFormula = vacancyUrl
    ? `=HYPERLINK("${vacancyUrl.replaceAll('"', '""')}","Vacancy")`
    : '';
  const provenance = `Scout source: ${record.source || 'Unknown'} · Scout ID: ${record.scoutId || 'Unknown'}`;
  const nextAction = 'Review vacancy and tailor CV';
  const row = [
    protectUserText(masterCompanyKey),
    protectUserText(masterRoleKey),
    'Shortlisted',
    '',
    lastUpdate,
    '',
    minSalary,
    maxSalary,
    vacancyFormula,
    '',
    '',
    protectUserText(nextAction),
    protectUserText(provenance),
    ''
  ];
  try {
    const append = await sheetsRequest(shared, `/values/${encodeURIComponent('Applications!A:N')}:append`, {
      method: 'POST',
      query: { valueInputOption: 'USER_ENTERED', insertDataOption: 'INSERT_ROWS' },
      body: { range: 'Applications!A:N', majorDimension: 'ROWS', values: [row] }
    });
    const updatedRange = append.updates?.updatedRange;
    if (typeof updatedRange !== 'string' || !updatedRange) {
      throw new Error('Application append verification failed: updates.updatedRange is missing');
    }
    const appended = await sheetsRequest(shared, `/values/${encodeURIComponent(updatedRange)}`, {
      query: { valueRenderOption: 'FORMULA', dateTimeRenderOption: 'SERIAL_NUMBER' }
    });
    const appendedValues = appended.values?.[0] || [];
    const vacancyMatches = vacancyFormula
      ? appendedValues[8] === vacancyFormula
      : blankCell(appendedValues[8]);
    const verified = textCellMatches(appendedValues[0], masterCompanyKey)
      && textCellMatches(appendedValues[1], masterRoleKey)
      && appendedValues[2] === 'Shortlisted'
      && blankCell(appendedValues[3])
      && appendedValues[4] === isoDateSerial(lastUpdate)
      && blankCell(appendedValues[5])
      && scalarCellMatches(appendedValues[6], minSalary)
      && scalarCellMatches(appendedValues[7], maxSalary)
      && vacancyMatches
      && blankCell(appendedValues[9])
      && blankCell(appendedValues[10])
      && textCellMatches(appendedValues[11], nextAction)
      && textCellMatches(appendedValues[12], provenance)
      && blankCell(appendedValues[13]);
    if (!verified) {
      throw new Error(`Application append verification failed for ${updatedRange}`);
    }

    const applicationsAfterAppend = await sheetsRequest(shared, `/values/${encodeURIComponent('Applications!A:B')}`, {
      query: { valueRenderOption: 'UNFORMATTED_VALUE', dateTimeRenderOption: 'SERIAL_NUMBER' }
    });
    const matchingKeyCount = (applicationsAfterAppend.values || []).filter(application => (
      key(application[0]) === key(masterCompanyKey) && key(application[1]) === key(masterRoleKey)
    )).length;
    if (matchingKeyCount > 1) {
      throw reconciliationPromotionError(matchingKeyCount, masterCompanyKey, masterRoleKey);
    }
    if (matchingKeyCount !== 1) {
      throw new Error(`Application append uniqueness verification failed: expected exactly one matching master key, found ${matchingKeyCount}`);
    }

    const scoutStatusRange = `'Scout feed'!C${record.sheetRow}`;
    const scoutStatus = await sheetsRequest(shared, `/values/${encodeURIComponent(scoutStatusRange)}`, {
      query: { valueRenderOption: 'UNFORMATTED_VALUE', dateTimeRenderOption: 'SERIAL_NUMBER' }
    });
    if (scoutStatus.values?.[0]?.[0] !== 'Shortlisted') {
      throw new Error(`Scout promotion verification failed for ${scoutStatusRange}`);
    }
    return {
      range: updatedRange,
      company: masterCompanyKey,
      role: masterRoleKey,
      status: 'Shortlisted',
      vacancy: vacancyUrl,
      scoutRow: record.sheetRow,
      scoutStatus: 'Shortlisted'
    };
  } catch (error) {
    if (error?.code === 'PROMOTION_NEEDS_RECONCILIATION') throw error;
    throw indeterminatePromotionError(error?.message || String(error), error);
  }
}
