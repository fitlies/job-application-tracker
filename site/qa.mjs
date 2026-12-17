import { requestGoogleToken, WRITE_SCOPE } from './src/auth.mjs';
import { updateApplication, promoteScout } from './src/actions.mjs';

const result = document.getElementById('result');
const button = document.getElementById('run');
const clientId = window.JOB_TRACKER_CONFIG?.googleClientId;
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Singapore', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

async function api(token, path, { method = 'GET', body, query = {} } = {}) {
  const suffix = Object.keys(query).length ? `?${new URLSearchParams(query)}` : '';
  const response = await fetch(`https://sheets.googleapis.com/v4/spreadsheets${path}${suffix}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error?.message || `Sheets request failed (${response.status})`);
  return payload;
}

function fixtureRows() {
  const applications = [
    ['Company', 'Role', 'Status', 'Applied date', 'Last update', 'Follow-up due', 'Min SGD/mo', 'Max SGD/mo', 'Vacancy', 'CV PDF', 'CV DOCX', 'Next action', 'Notes / evidence', 'Email source'],
    ['QA Alpha Example', 'Marketing Director', 'Applied', '', today, '2026-12-24', 8000, 10000, '=HYPERLINK("https://example.com/alpha","Vacancy")', '', '', 'Await response', 'Synthetic QA fixture', '']
  ];
  const masterStatus = '=IF(COUNTIFS(Applications!$A$2:$A$1000,O2,Applications!$B$2:$B$1000,P2)=0,"Not tracked",INDEX(FILTER(Applications!$C$2:$C$1000,Applications!$A$2:$A$1000=O2,Applications!$B$2:$B$1000=P2),1))';
  const scout = [[
    'Company', 'Role', 'Master status', 'Triage', 'Fit score', 'Scout decision', 'Scout link state', 'Scout saved date', 'Deadline', 'Min SGD/mo', 'Max SGD/mo', 'Vacancy', 'Source', 'Scout ID', 'Master company key', 'Master role key', 'Match basis', 'Scout stage'
  ], [
    'QA Gamma Example', 'Regional Marketing Lead', masterStatus, '=IF(C2="Not tracked","Review vacancy","Already in master")', 96, 'pending', 'Verified Live ✓', today, '', 10000, 14000, '=HYPERLINK("https://example.com/gamma","Vacancy")', 'Example QA', 'qa-gamma-1', 'QA Gamma Example', 'Regional Marketing Lead', 'Exact key only', ''
  ]];
  return { applications, scout };
}

button.addEventListener('click', async () => {
  button.disabled = true;
  result.textContent = 'Waiting for Google write authorization…';
  let spreadsheetId = '';
  try {
    const token = await requestGoogleToken(clientId, undefined, { scope: WRITE_SCOPE, prompt: 'consent' });
    result.textContent = 'Creating an isolated synthetic QA spreadsheet…';
    const created = await api(token, '', {
      method: 'POST',
      body: {
        properties: { title: `Job Tracker isolated QA ${today}` },
        sheets: [{ properties: { title: 'Overview' } }, { properties: { title: 'Applications' } }, { properties: { title: 'Scout feed' } }]
      }
    });
    spreadsheetId = created.spreadsheetId;
    if (!spreadsheetId) throw new Error('QA spreadsheet creation returned no ID');
    const { applications, scout } = fixtureRows();
    await api(token, `/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`, {
      method: 'POST',
      body: {
        valueInputOption: 'USER_ENTERED',
        data: [
          { range: 'Overview!A1:B2', values: [['Job application tracker'], ['Synthetic isolated QA']] },
          { range: 'Applications!A1:N2', values: applications },
          { range: "'Scout feed'!A1:R2", values: scout }
        ]
      }
    });

    result.textContent = 'Testing application edit and read-back…';
    const edit = await updateApplication({
      spreadsheetId, accessToken: token, rowNumber: 2,
      company: 'QA Alpha Example', role: 'Marketing Director',
      status: 'Rejected', followUpDue: '2026-12-30', lastUpdate: today
    });
    result.textContent = 'Testing Scout promotion and formula read-back…';
    const promotion = await promoteScout({
      spreadsheetId, accessToken: token, lastUpdate: today,
      record: {
        sheetRow: 2, company: 'QA Gamma Example', role: 'Regional Marketing Lead',
        masterStatus: 'Not tracked', triage: 'Review vacancy', fitScore: 96,
        scoutDecision: 'pending', linkState: 'Verified Live ✓',
        minSalary: 10000, maxSalary: 14000,
        vacancy: { url: 'https://example.com/gamma', label: 'Vacancy' },
        source: 'Example QA', scoutId: 'qa-gamma-1',
        masterCompanyKey: 'QA Gamma Example', masterRoleKey: 'Regional Marketing Lead'
      }
    });
    const finalRows = await api(token, `/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent('Applications!A1:N3')}`, { query: { valueRenderOption: 'FORMULA' } });
    const second = finalRows.values?.[2] || [];
    if (second[0] !== 'QA Gamma Example' || second[2] !== 'Shortlisted') throw new Error('Final QA row read-back failed');
    result.textContent = `PASS\nEdit verified: ${edit.status}, follow-up ${edit.followUpDue}\nPromotion verified: ${promotion.company}, Scout ${promotion.scoutStatus}\nQA spreadsheet: https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit\nSynthetic data only.`;
  } catch (error) {
    result.textContent = `FAIL: ${error.message}${spreadsheetId ? `\nPartial QA spreadsheet for inspection: https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit` : ''}`;
  } finally {
    button.disabled = false;
  }
});
