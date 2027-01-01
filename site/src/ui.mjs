import { followUpGroup, parseFollowUpDate, singaporeDateKey, snoozeDateKey, urgentFollowUpCount } from './dates.mjs';
import { applicationVerification, verificationLabel, verificationTime } from './verification.mjs';

export function themeToggleMarkup(id = 'theme-toggle') {
  return `<button type="button" class="theme-toggle-btn" id="${id}" data-theme-toggle aria-label="Theme">Theme: Auto</button>`;
}

export function bindThemeToggle(scope = document) {
  const api = typeof window !== 'undefined' ? window.FitriTheme : null;
  if (!api) return;
  const labels = { auto: 'Theme: Auto', light: 'Theme: Light', dark: 'Theme: Dark', oled: 'Theme: OLED' };
  scope.querySelectorAll('[data-theme-toggle]').forEach(button => {
    if (button.dataset.themeBound) return;
    button.dataset.themeBound = '1';
    const mode = api.get();
    const label = labels[mode] || labels.auto;
    button.textContent = label;
    button.setAttribute('aria-label', `${label} (click to switch)`);
    button.dataset.themeState = mode;
    button.addEventListener('click', () => api.cycle());
  });
}

const STATUS_ORDER = ['Applied', 'Shortlisted', 'Interview', 'Offer', 'Rejected', 'Withdrawn', 'Skipped', 'Accepted'];
const money = new Intl.NumberFormat('en-SG', { style: 'currency', currency: 'SGD', maximumFractionDigits: 0 });
const compactNumber = new Intl.NumberFormat('en-SG', { notation: 'compact', maximumFractionDigits: 1 });

const APPLICATION_COLUMNS = [
  { key: 'role', label: 'Role / company', asc: 'Role / company A–Z', desc: 'Role / company Z–A', value: record => String(record.role || record.company || '').toLowerCase() },
  { key: 'status', label: 'Status', asc: 'Status · pipeline order', desc: 'Status · reverse pipeline order', value: record => { if (!record.status) return ''; const index = STATUS_ORDER.indexOf(record.status); return index === -1 ? STATUS_ORDER.length : index; } },
  { key: 'followup', label: 'Follow-up', asc: 'Follow-up · soonest first', desc: 'Follow-up · latest first', value: record => parseFollowUpDate(record.followUpDue) },
  { key: 'salary', label: 'Salary', asc: 'Salary · low to high', desc: 'Salary · high to low', value: record => record.minSalary === '' ? (record.maxSalary === '' ? '' : record.maxSalary) : record.minSalary },
  { key: 'nextAction', label: 'Next action', asc: 'Next action A–Z', desc: 'Next action Z–A', value: record => String(record.nextAction || '').toLowerCase() },
  { key: 'cv', label: 'Tailored CV', asc: 'Tailored CV · none first', desc: 'Tailored CV · most first', value: record => (record.cvPdf ? 1 : 0) + (record.cvDocx ? 1 : 0) },
  { key: 'vacancy', label: 'Vacancy', asc: 'Vacancy · no link first', desc: 'Vacancy · link first', value: record => (record.vacancy ? 1 : 0) }
];

const SCOUT_COLUMNS = [
  { key: 'role', label: 'Role / company', asc: 'Role / company A–Z', desc: 'Role / company Z–A', value: record => String(record.role || record.company || '').toLowerCase() },
  { key: 'fit', label: 'Fit', asc: 'Fit · low to high', desc: 'Fit · high to low', value: record => Number(record.fitScore) || 0 },
  { key: 'triage', label: 'Triage', asc: 'Triage A–Z', desc: 'Triage Z–A', value: record => String(record.triage || '').toLowerCase() },
  { key: 'linkState', label: 'Link state', asc: 'Link state A–Z', desc: 'Link state Z–A', value: record => String(record.linkState || '').toLowerCase() },
  { key: 'deadline', label: 'Deadline', asc: 'Deadline · soonest first', desc: 'Deadline · latest first', value: record => parseFollowUpDate(record.deadline) },
  { key: 'salary', label: 'Salary', asc: 'Salary · low to high', desc: 'Salary · high to low', value: record => record.minSalary === '' ? (record.maxSalary === '' ? '' : record.maxSalary) : record.minSalary },
  { key: 'source', label: 'Source', asc: 'Source A–Z', desc: 'Source Z–A', value: record => String(record.source || '').toLowerCase() },
  { key: 'vacancy', label: 'Vacancy', asc: 'Vacancy · no link first', desc: 'Vacancy · link first', value: record => (record.vacancy ? 1 : 0) }
];

function compareRecords(a, b, column, dir) {
  const av = column.value(a.record);
  const bv = column.value(b.record);
  const aBlank = av === '' || av == null;
  const bBlank = bv === '' || bv == null;
  if (aBlank && bBlank) return 0;
  if (aBlank) return 1;
  if (bBlank) return -1;
  const cmp = (typeof av === 'number' && typeof bv === 'number')
    ? av - bv
    : String(av).localeCompare(String(bv));
  return cmp === 0
    ? a.record.company.localeCompare(b.record.company) || a.record.role.localeCompare(b.record.role)
    : cmp * dir;
}

function sortableHeaders(columns, sort) {
  return `<tr>${columns.map(column => {
    const active = sort.key === column.key;
    const ariaSort = active ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none';
    const arrow = active ? (sort.dir === 1 ? '▲' : '▼') : '↕';
    const ariaLabel = `Sort by ${column.label}${active ? (sort.dir === 1 ? ', sorted ascending' : ', sorted descending') : ''}`;
    return `<th scope="col" aria-sort="${ariaSort}"><button type="button" class="sort-header${active ? ' is-sorted' : ''}" data-sort="${column.key}" aria-label="${escapeHtml(ariaLabel)}">${escapeHtml(column.label)}<span class="sort-arrow" aria-hidden="true">${arrow}</span></button></th>`;
  }).join('')}</tr>`;
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>'"]/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
  })[character]);
}

function slug(value) {
  return String(value || 'unknown').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function safeLink(link, label, className = 'text-link') {
  if (!link?.url || !/^https?:\/\//i.test(link.url)) return '';
  return `<a class="${className}" href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}<span aria-hidden="true"> ↗</span></a>`;
}

function formatSalary(min, max, precise = false) {
  if (min === '' && max === '') return 'Undisclosed';
  if (precise) {
    if (min !== '' && max !== '') return `${money.format(min)}–${money.format(max)} / month`;
    if (min !== '') return `From ${money.format(min)} / month`;
    return `Up to ${money.format(max)} / month`;
  }
  const compact = value => `S$${compactNumber.format(Number(value))}`;
  if (min !== '' && max !== '') return `${compact(min)}–${compact(max)} / mo`;
  if (min !== '') return `${compact(min)}+ / mo`;
  return `Up to ${compact(max)} / mo`;
}

function statusPill(status) {
  return `<span class="status-pill status-${slug(status)}">${escapeHtml(status || 'No status')}</span>`;
}

function dateInputValue(value) {
  return parseFollowUpDate(value);
}

function applicationEditor(record, index) {
  const statuses = [...new Set([record.status, ...STATUS_ORDER].filter(Boolean))];
  return `<form class="quick-action-form" data-application-edit data-index="${index}">
    <div><h3>Quick actions</h3><p>Save writes to Google Sheets, then reads the cells back before confirming.</p></div>
    <div class="quick-action-fields"><label>Status<select name="status" required>${statuses.map(status => `<option value="${escapeHtml(status)}"${status === record.status ? ' selected' : ''}>${escapeHtml(status === 'Skipped' ? 'Skipped / Not interested' : status)}</option>`).join('')}</select></label>
    <label>Follow-up due<input name="followUpDue" type="date" value="${escapeHtml(dateInputValue(record.followUpDue))}"></label></div>
    <button class="button button-primary" type="submit">Save and verify</button><p class="action-feedback" role="status" aria-live="polite"></p>
  </form>`;
}

function scoutPromoter(record, index) {
  const reasons = [];
  if (record.masterStatus !== 'Not tracked') reasons.push(`already ${record.masterStatus}`);
  if (record.linkState !== 'Verified Live ✓') reasons.push(`link is ${record.linkState || 'unverified'}`);
  if (record.scoutDecision === 'passed') reasons.push('Scout decision is passed');
  if (reasons.length) return `<p class="quiet-empty">Not eligible for promotion (${escapeHtml(reasons.join('; '))}).</p>`;
  return `<form class="quick-action-form" data-promote-scout data-index="${index}"><div><h3>Quick action</h3><p>Add one Shortlisted row to Applications. Existing Scout formulas remain untouched.</p></div><button class="button button-primary" type="submit">Promote and verify</button><p class="action-feedback" role="status" aria-live="polite"></p></form>`;
}

function cvActions(record) {
  const actions = [];
  if (record.cvPdf) actions.push(safeLink(record.cvPdf, 'PDF', 'doc-link'));
  else actions.push('<span class="doc-not-ready">PDF · Not yet tailored</span>');
  if (record.cvDocx) actions.push(safeLink(record.cvDocx, 'Word', 'doc-link'));
  else actions.push('<span class="doc-not-ready">Word · Not yet tailored</span>');
  return `<div class="document-actions">${actions.join('')}</div>`;
}

function uniqueValues(records, key) {
  return [...new Set(records.map(record => record[key]).filter(Boolean))].sort();
}

function sortValue(sort) {
  return `${sort.key}:${sort.dir}`;
}

function sortSelect(columns, sort, includeDefault, label) {
  const value = sortValue(sort);
  const options = [];
  if (includeDefault) options.push(`<option value=":1"${sort.key === '' ? ' selected' : ''}>Sheet order</option>`);
  columns.forEach(column => {
    [1, -1].forEach(dir => {
      const optionValue = `${column.key}:${dir}`;
      options.push(`<option value="${optionValue}"${value === optionValue ? ' selected' : ''}>${escapeHtml(dir === 1 ? column.asc : column.desc)}</option>`);
    });
  });
  return `<label class="sort-field"><span aria-hidden="true">Sort</span><select name="sort" data-sort-select aria-label="${escapeHtml(label)}">${options.join('')}</select></label>`;
}

function optionTags(values, selected, allLabel) {
  return [`<option value="">${escapeHtml(allLabel)}</option>`, ...values.map(value =>
    `<option value="${escapeHtml(value)}"${value === selected ? ' selected' : ''}>${escapeHtml(value)}</option>`
  )].join('');
}

function emptyState(title, detail) {
  return `<div class="empty-state"><p class="empty-title">${escapeHtml(title)}</p><p>${escapeHtml(detail)}</p><button class="button button-secondary" type="button" data-reset-filters>Clear filters</button></div>`;
}

function detailRows(rows) {
  return `<dl class="detail-list">${rows.filter(([, value]) => value !== '' && value != null).map(([label, value, late]) =>
    `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}${late ? ' <em class="overdue-tag">Overdue</em>' : ''}</dd></div>`
  ).join('')}</dl>`;
}

const VALID_VIEWS = new Set(['overview', 'applications', 'followups', 'scout']);

function readUrlState() {
  const params = new URLSearchParams(location.search);
  const rawView = params.get('view');
  const view = VALID_VIEWS.has(rawView) ? rawView : 'overview';
  const parseSort = (raw, columns, fallback) => {
    const [key, dir] = String(raw || '').split(':');
    if (key === '') return fallback;
    if (!columns.some(column => column.key === key)) return fallback;
    return { key, dir: Number(dir) === -1 ? -1 : 1 };
  };
  return {
    view,
    applicationSearch: params.get('aq') || '',
    applicationStatus: params.get('status') || '',
    scoutSearch: params.get('sq') || '',
    scoutTriage: params.get('triage') || '',
    scoutSource: params.get('source') || '',
    applicationSort: params.has('asort') ? parseSort(params.get('asort'), APPLICATION_COLUMNS, { key: '', dir: 1 }) : { key: '', dir: 1 },
    scoutSort: params.has('ssort') ? parseSort(params.get('ssort'), SCOUT_COLUMNS, { key: 'fit', dir: -1 }) : { key: 'fit', dir: -1 }
  };
}

function writeUrlState(state) {
  try {
    const params = new URLSearchParams(location.search);
    const setOrDelete = (key, value) => {
      if (value) params.set(key, value);
      else params.delete(key);
    };
    setOrDelete('view', state.view === 'overview' ? '' : state.view);
    setOrDelete('aq', state.applicationSearch);
    setOrDelete('status', state.applicationStatus);
    setOrDelete('sq', state.scoutSearch);
    setOrDelete('triage', state.scoutTriage);
    setOrDelete('source', state.scoutSource);
    setOrDelete('asort', state.applicationSort.key ? sortValue(state.applicationSort) : '');
    setOrDelete('ssort', (state.scoutSort.key === 'fit' && state.scoutSort.dir === -1) ? '' : sortValue(state.scoutSort));
    const query = params.toString();
    const nextUrl = `${location.pathname}${query ? `?${query}` : ''}${location.hash}`;
    history.replaceState(null, '', nextUrl);
  } catch { /* Sandboxed previews or restricted origins still work without URL sync. */ }
}

export function mountDashboard(root, data, options = {}) {
  const events = new AbortController();
  const state = readUrlState();
  if (state.applicationStatus && !uniqueValues(data.applications, 'status').includes(state.applicationStatus)) state.applicationStatus = '';
  if (state.scoutTriage && !uniqueValues(data.scout, 'triage').includes(state.scoutTriage)) state.scoutTriage = '';
  if (state.scoutSource && !uniqueValues(data.scout, 'source').includes(state.scoutSource)) state.scoutSource = '';
  const syncUrl = () => writeUrlState(state);
  const updated = options.lastUpdated || new Date();
  const updatedLabel = new Intl.DateTimeFormat('en-SG', {
    day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit'
  }).format(updated);

  root.innerHTML = `
    <div class="tracker-shell">
      <a class="skip-link" href="#current-view">Skip to content</a>
      <header class="topbar">
        <div class="brand-lockup">
          <span class="brand-mark" aria-hidden="true">JT</span>
          <div><strong>Job tracker</strong><span>Private workspace</span></div>
        </div>
        <div class="topbar-actions">
          <span class="connection-state"><span class="live-dot" aria-hidden="true"></span>Live Google Sheet</span>
          ${themeToggleMarkup('dashboard-theme-toggle')}
          ${options.onEnableEdit && !options.canEdit ? '<button class="button button-quiet" type="button" data-enable-edit>Enable editing</button>' : ''}
          ${options.onRefresh ? '<button class="button button-quiet" type="button" data-refresh>Refresh</button>' : ''}
          ${options.onSignOut ? '<button class="button button-quiet" type="button" data-signout>Disconnect</button>' : ''}
        </div>
      </header>
      <div class="workspace-heading">
        <div>
          <p class="eyebrow">Job search in Singapore</p>
          <h1>Your application desk</h1>
          <p class="heading-note">Track follow-ups, open vacancies and find the right tailored CV.</p>
        </div>
        <div class="updated-stamp"><span>Last refreshed</span><strong class="tnum">${escapeHtml(updatedLabel)}</strong></div>
      </div>
      <nav class="view-nav" aria-label="Tracker views">
        <button type="button" data-nav="overview">Overview</button>
        <button type="button" data-nav="applications">Applications <span>${data.applications.length}</span></button>
        <button type="button" data-nav="followups">Follow-ups <span>${urgentFollowUpCount(data.applications, singaporeDateKey(options.now ? options.now() : new Date()))}</span></button>
        <button type="button" data-nav="scout">Scout feed <span>${data.scout.length}</span></button>
      </nav>
      <div data-dashboard-alerts></div>
      <p class="followup-feedback" data-followup-feedback role="status" aria-live="polite"></p>
      <main id="current-view" class="current-view" tabindex="-1"></main>
      <footer class="tracker-footer"><span data-workspace-mode>${options.canEdit ? 'Editing enabled · Writes are read back for verification' : 'Read-only · Source remains in Google Sheets'}</span><span>Blank CVs are not yet tailored</span></footer>
    </div>
    <dialog class="record-dialog" aria-labelledby="dialog-title"><div id="dialog-content"></div></dialog>`;

  const viewRoot = root.querySelector('#current-view');
  const dialog = root.querySelector('dialog');
  const dialogContent = root.querySelector('#dialog-content');
  bindThemeToggle(root);
  const formRecords = new WeakMap();
  const inlineRecords = new WeakMap();
  const clock = options.now || (() => new Date());
  const todayKey = () => singaporeDateKey(clock());
  let radarWritePending = false;

  function setRadarWriteControlsDisabled(disabled) {
    root.querySelectorAll('[data-followup-action]').forEach(button => {
      button.disabled = disabled;
    });
  }

  function followUpItems() {
    const fitByRole = new Map();
    data.scout.forEach(record => {
      const key = `${record.masterCompanyKey || record.company}\u0000${record.masterRoleKey || record.role}`.toLowerCase();
      fitByRole.set(key, Math.max(fitByRole.get(key) || 0, Number(record.fitScore) || 0));
    });
    const groupOrder = { overdue: 0, today: 1, upcoming: 2, none: 3 };
    return data.applications.map((record, index) => {
      const key = parseFollowUpDate(record.followUpDue);
      const fitKey = `${record.company}\u0000${record.role}`.toLowerCase();
      return {
        record, index, key,
        group: followUpGroup(record.followUpDue, todayKey()),
        fitScore: fitByRole.get(fitKey) || 0
      };
    }).sort((a, b) => groupOrder[a.group] - groupOrder[b.group]
      || b.fitScore - a.fitScore
      || a.key.localeCompare(b.key)
      || a.record.company.localeCompare(b.record.company));
  }

  function readableDateKey(key) {
    return new Intl.DateTimeFormat('en-SG', {
      day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'
    }).format(new Date(`${key}T00:00:00Z`));
  }

  function applicationResults() {
    const query = state.applicationSearch.toLowerCase();
    const results = data.applications.map((record, index) => ({ record, index })).filter(({ record }) => {
      const matchesQuery = !query || [record.company, record.role, record.status, record.nextAction, record.notes]
        .join(' ').toLowerCase().includes(query);
      return matchesQuery && (!state.applicationStatus || record.status === state.applicationStatus);
    });
    const column = APPLICATION_COLUMNS.find(candidate => candidate.key === state.applicationSort.key);
    if (column) results.sort((a, b) => compareRecords(a, b, column, state.applicationSort.dir));
    return results;
  }

  function scoutResults() {
    const query = state.scoutSearch.toLowerCase();
    const results = data.scout.map((record, index) => ({ record, index })).filter(({ record }) => {
      const matchesQuery = !query || [record.company, record.role, record.triage, record.source, record.masterStatus]
        .join(' ').toLowerCase().includes(query);
      return matchesQuery && (!state.scoutTriage || record.triage === state.scoutTriage) &&
        (!state.scoutSource || record.source === state.scoutSource);
    });
    const column = SCOUT_COLUMNS.find(candidate => candidate.key === state.scoutSort.key);
    if (column) results.sort((a, b) => compareRecords(a, b, column, state.scoutSort.dir));
    return results;
  }

  function dueDate(value, fallback = '') {
    const late = followUpGroup(value, todayKey()) === 'overdue';
    return `${escapeHtml(value || fallback)}${late ? ' <em class="overdue-tag">Overdue</em>' : ''}`;
  }

  function applicationRow({ record, index }) {
    const verification = applicationVerification(record, data.scout);
    return `<tr data-row="${escapeHtml(record.company)}">
      <td class="role-cell"><button type="button" class="role-button" data-detail="${escapeHtml(record.company)}" data-index="${index}">${escapeHtml(record.role)}</button><span>${escapeHtml(record.company)}</span></td>
      <td>${statusPill(record.status)}</td>
      <td><span class="cell-primary">${dueDate(record.followUpDue, 'Not scheduled')}</span><span class="cell-secondary">${record.appliedDate ? `Applied ${escapeHtml(record.appliedDate)}` : 'Applied date unknown'}</span></td>
      <td class="salary-cell">${escapeHtml(formatSalary(record.minSalary, record.maxSalary))}</td>
      <td>${escapeHtml(record.nextAction || '—')}</td>
      <td>${cvActions(record)}</td>
      <td>${record.vacancy ? safeLink(record.vacancy, 'Open', 'button button-small button-secondary') : '<span class="muted">No link</span>'}<span class="cell-secondary">${escapeHtml(verificationLabel(verification))} · Last verified: ${escapeHtml(verificationTime(verification))}</span></td>
    </tr>`;
  }

  function applicationCard({ record, index }) {
    const verification = applicationVerification(record, data.scout);
    const vacancyLink = safeLink(record.vacancy, 'Open vacancy', 'button button-primary');
    return `<article class="record-card" data-row="${escapeHtml(record.company)}">
      <div class="card-heading"><div><p class="company-name">${escapeHtml(record.company)}</p><button type="button" class="role-button" data-detail="${escapeHtml(record.company)}" data-index="${index}">${escapeHtml(record.role)}</button></div>${statusPill(record.status)}</div>
      <div class="card-facts"><div><span>Follow-up</span><strong>${dueDate(record.followUpDue, 'Not scheduled')}</strong></div><div><span>Salary</span><strong>${escapeHtml(formatSalary(record.minSalary, record.maxSalary))}</strong></div></div>
      <p class="source-line">${escapeHtml(verificationLabel(verification))} · Last verified: ${escapeHtml(verificationTime(verification))}</p>
      <p class="next-action"><span>Next action</span>${escapeHtml(record.nextAction || 'No action recorded')}</p>
      ${cvActions(record)}
      ${vacancyLink ? `<div class="card-actions">${vacancyLink}</div>` : ''}
    </article>`;
  }

  function updateApplicationResults() {
    const results = applicationResults();
    const target = root.querySelector('#application-results');
    if (!target) return;
    root.querySelector('#application-count').textContent = `${results.length} of ${data.applications.length} roles`;
    target.innerHTML = results.length ? `
      <div class="table-frame"><table class="data-table"><thead>${sortableHeaders(APPLICATION_COLUMNS, state.applicationSort)}</thead><tbody>${results.map(applicationRow).join('')}</tbody></table></div>
      <div class="record-cards">${results.map(applicationCard).join('')}</div>` :
      emptyState('No matching applications', 'Try another company, role or status.');
  }

  function scoutRow({ record, index }) {
    return `<tr data-row="${escapeHtml(record.company)}">
      <td class="role-cell"><button type="button" class="role-button" data-scout-detail="${escapeHtml(record.company)}" data-index="${index}">${escapeHtml(record.role)}</button><span>${escapeHtml(record.company)}</span></td>
      <td><div class="fit-score"><strong class="tnum">${record.fitScore}</strong><span class="fit-track"><span style="width:${Math.max(0, Math.min(100, record.fitScore))}%"></span></span></div></td>
      <td><span class="triage-label">${escapeHtml(record.triage)}</span></td>
      <td><span class="cell-primary">${escapeHtml(verificationLabel(record))}</span><span class="cell-secondary">Last verified: ${escapeHtml(verificationTime(record))}</span></td>
      <td>${escapeHtml(record.deadline || 'No deadline')}</td>
      <td class="salary-cell">${escapeHtml(formatSalary(record.minSalary, record.maxSalary))}</td>
      <td>${escapeHtml(record.source)}</td>
      <td>${record.vacancy ? safeLink(record.vacancy, 'Open', 'button button-small button-secondary') : '<span class="muted">No link</span>'}</td>
    </tr>`;
  }

  function scoutCard({ record, index }) {
    const vacancyLink = safeLink(record.vacancy, 'Open vacancy', 'button button-primary');
    return `<article class="record-card" data-row="${escapeHtml(record.company)}">
      <div class="card-heading"><div><p class="company-name">${escapeHtml(record.company)}</p><button type="button" class="role-button" data-scout-detail="${escapeHtml(record.company)}" data-index="${index}">${escapeHtml(record.role)}</button></div><span class="score-badge tnum">${record.fitScore}<small>fit</small></span></div>
      <div class="scout-card-meta"><span class="triage-label">${escapeHtml(record.triage)}</span><span>${escapeHtml(verificationLabel(record))}</span></div>
      <p class="source-line">Last verified: ${escapeHtml(verificationTime(record))}</p>
      <div class="card-facts"><div><span>Deadline</span><strong>${escapeHtml(record.deadline || 'No deadline')}</strong></div><div><span>Salary</span><strong>${escapeHtml(formatSalary(record.minSalary, record.maxSalary))}</strong></div></div>
      <p class="source-line">${escapeHtml(record.source)} · Saved ${escapeHtml(record.savedDate || 'unknown')}</p>
      ${vacancyLink ? `<div class="card-actions">${vacancyLink}</div>` : ''}
    </article>`;
  }

  function updateScoutResults() {
    const results = scoutResults();
    const target = root.querySelector('#scout-results');
    if (!target) return;
    root.querySelector('#scout-count').textContent = `${results.length} of ${data.scout.length} openings`;
    target.innerHTML = results.length ? `
      <div class="table-frame"><table class="data-table"><thead>${sortableHeaders(SCOUT_COLUMNS, state.scoutSort)}</thead><tbody>${results.map(scoutRow).join('')}</tbody></table></div>
      <div class="record-cards">${results.map(scoutCard).join('')}</div>` :
      emptyState('No matching openings', 'Try another company, triage state or source.');
  }

  function renderOverview() {
    const counts = Object.fromEntries(STATUS_ORDER.map(status => [status, data.applications.filter(record => record.status === status).length]));
    const reviewCount = data.scout.filter(record => record.triage === 'Review vacancy').length;
    const followUps = followUpItems().filter(item => item.key).slice(0, 5);
    const urgentCount = urgentFollowUpCount(data.applications, todayKey());
    const scoutQueue = data.scout.map((record, index) => ({ record, index })).filter(({ record }) => ['Review vacancy', 'Interested: recheck'].includes(record.triage)).sort((a, b) => b.record.fitScore - a.record.fitScore).slice(0, 5);
    const maxStatus = Math.max(1, ...Object.values(counts));
    const notes = data.overview.map(row => row[4]).filter(value => value && value !== 'How to use').slice(0, 4);
    viewRoot.innerHTML = `
      <section class="stats-strip" aria-label="Pipeline summary">
        <button type="button" class="stat-button" data-stat-view="applications"><span>Tracked roles</span><strong class="tnum">${data.applications.length}</strong><small>Applications master</small></button>
        <button type="button" class="stat-button" data-stat-view="applications" data-stat-status="Applied"><span>Applied</span><strong class="tnum">${counts.Applied || 0}</strong><small>Submissions in motion</small></button>
        <button type="button" class="stat-button" data-stat-view="applications" data-stat-status="Shortlisted"><span>Shortlisted</span><strong class="tnum">${counts.Shortlisted || 0}</strong><small>Fit review or tailoring</small></button>
        <button type="button" class="stat-button" data-stat-view="followups"><span>Follow-ups</span><strong class="tnum" data-followup-count>${urgentCount}</strong><small>Overdue or due today</small></button>
        <button type="button" class="stat-button" data-stat-view="scout" data-stat-triage="Review vacancy"><span>Scout review</span><strong class="tnum">${reviewCount}</strong><small>Saved openings to assess</small></button>
      </section>
      <div class="overview-grid">
        <section class="panel pipeline-panel"><div class="section-heading"><div><p class="eyebrow">Pipeline</p><h2>Where each role stands</h2></div><button class="text-button" type="button" data-open-view="applications">View all</button></div>
          <div class="pipeline-list">${STATUS_ORDER.map(status => `<div class="pipeline-row"><span>${status}</span><span class="pipeline-track"><span style="width:${(counts[status] || 0) / maxStatus * 100}%"></span></span><strong class="tnum">${counts[status] || 0}</strong></div>`).join('')}</div>
        </section>
        <section class="panel"><div class="section-heading"><div><p class="eyebrow">Next up</p><h2>Follow-ups scheduled</h2></div><button class="text-button" type="button" data-open-view="followups">View all</button></div>
          <div class="action-list">${followUps.length ? followUps.map(({ record, index }) => `<button type="button" class="action-item" data-detail="${escapeHtml(record.company)}" data-index="${index}"><span class="action-date tnum">${dueDate(record.followUpDue)}</span><span><strong>${escapeHtml(record.role)}</strong><small>${escapeHtml(record.company)} · ${escapeHtml(record.nextAction || 'Review')}</small></span><span aria-hidden="true">→</span></button>`).join('') : '<p class="quiet-empty">No follow-up dates recorded.</p>'}</div>
        </section>
      </div>
      <section class="panel scout-queue"><div class="section-heading"><div><p class="eyebrow">Scout queue</p><h2>Highest-fit openings to review</h2></div><button class="text-button" type="button" data-open-view="scout">Open Scout feed</button></div>
        <div class="queue-list">${scoutQueue.length ? scoutQueue.map(({ record, index }) => `<button type="button" class="queue-item" data-scout-detail="${escapeHtml(record.company)}" data-index="${index}"><span class="queue-score tnum">${record.fitScore}</span><span><strong>${escapeHtml(record.role)}</strong><small>${escapeHtml(record.company)}</small></span><span class="queue-source">${escapeHtml(record.source)}</span><span class="triage-label">${escapeHtml(record.triage)}</span></button>`).join('') : '<p class="quiet-empty">No openings currently need review.</p>'}</div>
      </section>
      ${notes.length ? `<details class="sheet-notes"><summary>Notes from the Overview sheet</summary><ul>${notes.map(note => `<li>${escapeHtml(note)}</li>`).join('')}</ul></details>` : ''}`;
  }

  function renderApplications() {
    viewRoot.innerHTML = `
      <section class="view-heading"><div><p class="eyebrow">Applications master</p><h2>Roles you’re tracking</h2></div><p id="application-count" class="result-count tnum"></p></section>
      <div class="filter-bar">
        <label class="search-field"><span class="sr-only">Search applications</span><input name="application-search" type="search" autocomplete="off" placeholder="Search company, role, action…" value="${escapeHtml(state.applicationSearch)}" data-search></label>
        <label><span>Status</span><select name="status" data-status-filter>${optionTags(uniqueValues(data.applications, 'status'), state.applicationStatus, 'All statuses')}</select></label>
        ${sortSelect(APPLICATION_COLUMNS, state.applicationSort, true, 'Sort applications')}
        <button class="button button-quiet filter-reset" type="button" data-reset-filters>Reset</button>
      </div>
      <div id="application-results"></div>`;
    updateApplicationResults();
  }

  function renderScout() {
    viewRoot.innerHTML = `
      <section class="view-heading"><div><p class="eyebrow">Saved openings</p><h2>Scout feed</h2><p class="view-description">Source inventory, sorted by fit. Review the vacancy before treating it as a new lead.</p></div><p id="scout-count" class="result-count tnum"></p></section>
      <div class="filter-bar filter-bar-wide">
        <label class="search-field"><span class="sr-only">Search Scout feed</span><input name="scout-search" type="search" autocomplete="off" placeholder="Search company, role, source…" value="${escapeHtml(state.scoutSearch)}" data-search></label>
        <label><span>Triage</span><select name="triage" data-triage-filter>${optionTags(uniqueValues(data.scout, 'triage'), state.scoutTriage, 'All triage states')}</select></label>
        <label><span>Source</span><select name="source" data-source-filter>${optionTags(uniqueValues(data.scout, 'source'), state.scoutSource, 'All sources')}</select></label>
        ${sortSelect(SCOUT_COLUMNS, state.scoutSort, false, 'Sort Scout openings')}
        <button class="button button-quiet filter-reset" type="button" data-reset-filters>Reset</button>
      </div>
      <div id="scout-results"></div>`;
    updateScoutResults();
  }

  function renderFollowUps() {
    const items = followUpItems();
    const groups = [
      ['overdue', 'Overdue'], ['today', 'Due today'],
      ['upcoming', 'Upcoming'], ['none', 'No date']
    ];
    viewRoot.innerHTML = `
      <section class="view-heading followup-heading"><div><p class="eyebrow">Follow-up radar</p><h2>What needs your attention</h2><p class="view-description">Singapore time · ${escapeHtml(readableDateKey(todayKey()))}. Done clears the follow-up date; Snooze moves it forward one week. Every write is read back.</p></div><p class="result-count tnum">${urgentFollowUpCount(data.applications, todayKey())} overdue or due today</p></section>
      ${options.canEdit ? '' : '<p class="radar-note">Read-only view. Open Details to choose a date after enabling editing.</p>'}
      <div class="followup-groups">${groups.map(([group, label]) => {
        const groupItems = items.filter(item => item.group === group);
        if (!groupItems.length) return '';
        return `<section class="panel followup-group" data-followup-group="${group}"><div class="section-heading"><h2>${label}</h2><span class="result-count tnum">${groupItems.length}</span></div><div class="followup-list">${groupItems.map((item, itemIndex) => {
          const { record, index, key, fitScore } = item;
          return `<article class="followup-item"><div class="followup-role"><p class="company-name">${escapeHtml(record.company)}</p><button type="button" class="role-button" data-detail="${escapeHtml(record.company)}" data-index="${index}">${escapeHtml(record.role)}</button><div class="followup-meta">${statusPill(record.status)}<span>${escapeHtml(record.nextAction || 'Review')}</span>${fitScore ? `<span>${fitScore} fit</span>` : ''}</div></div><div class="followup-schedule"><span>${group === 'none' ? 'Follow-up' : label}</span><strong class="tnum">${escapeHtml(record.followUpDue || 'Not scheduled')}</strong></div><div class="followup-actions">${options.canEdit && key ? `<button class="button button-quiet" type="button" data-followup-action="done" data-company="${escapeHtml(record.company)}" data-item="${itemIndex}">Mark done</button><button class="button button-quiet" type="button" data-followup-action="snooze" data-company="${escapeHtml(record.company)}" data-item="${itemIndex}">Snooze 1 week</button>` : ''}<button class="button button-secondary" type="button" data-detail="${escapeHtml(record.company)}" data-index="${index}">${key ? 'Details' : 'Set date / details'}</button></div></article>`;
        }).join('')}</div></section>`;
      }).join('') || '<p class="quiet-empty">No tracked applications yet.</p>'}</div>`;
    viewRoot.querySelectorAll('[data-followup-action]').forEach(button => {
      const group = button.closest('[data-followup-group]')?.dataset.followupGroup;
      const groupItems = items.filter(item => item.group === group);
      const record = groupItems[Number(button.dataset.item)]?.record;
      if (record) inlineRecords.set(button, record);
    });
    setRadarWriteControlsDisabled(radarWritePending);
  }

  function renderCurrentView() {
    root.querySelectorAll('[data-nav]').forEach(button => {
      if (button.closest('.view-nav')) {
        button.classList.toggle('is-active', button.dataset.nav === state.view);
        button.setAttribute('aria-current', button.dataset.nav === state.view ? 'page' : 'false');
      }
    });
    if (state.view === 'applications') renderApplications();
    else if (state.view === 'scout') renderScout();
    else if (state.view === 'followups') renderFollowUps();
    else renderOverview();
  }

  function openApplication(index) {
    const record = data.applications[index];
    if (!record) return;
    const verification = applicationVerification(record, data.scout);
    dialogContent.innerHTML = `<div class="dialog-heading"><div><p class="eyebrow">${escapeHtml(record.company)}</p><h2 id="dialog-title">${escapeHtml(record.role)}</h2></div><button class="dialog-close" type="button" data-close-dialog aria-label="Close details">×</button></div>
      <div class="dialog-status">${statusPill(record.status)}</div>
      <div class="dialog-actions">${record.vacancy ? safeLink(record.vacancy, 'Open vacancy', 'button button-primary') : ''}${record.emailSource ? safeLink(record.emailSource, 'Email evidence', 'button button-secondary') : ''}</div>
      <section><h3>Tailored documents</h3>${cvActions(record)}</section>
      ${detailRows([
        ['Verification', verificationLabel(verification)], ['Last verified', verificationTime(verification)],
        ['Applied date', record.appliedDate || 'Not confirmed'], ['Last update', record.lastUpdate || '—'],
        ['Follow-up due', record.followUpDue || 'Not scheduled', followUpGroup(record.followUpDue, todayKey()) === 'overdue'], ['Salary', formatSalary(record.minSalary, record.maxSalary, true)],
        ['Next action', record.nextAction || '—'], ['Notes / evidence', record.notes || '—']
      ])}
      ${options.canEdit ? applicationEditor(record, index) : ''}`;
    const form = dialogContent.querySelector('[data-application-edit]');
    if (form) formRecords.set(form, record);
    dialog.showModal();
  }

  function openScout(index) {
    const record = data.scout[index];
    if (!record) return;
    dialogContent.innerHTML = `<div class="dialog-heading"><div><p class="eyebrow">${escapeHtml(record.company)}</p><h2 id="dialog-title">${escapeHtml(record.role)}</h2></div><button class="dialog-close" type="button" data-close-dialog aria-label="Close details">×</button></div>
      <div class="dialog-status"><span class="score-badge tnum">${record.fitScore}<small>fit</small></span><span class="triage-label">${escapeHtml(record.triage)}</span></div>
      <div class="dialog-actions">${record.vacancy ? safeLink(record.vacancy, 'Open vacancy', 'button button-primary') : ''}</div>
      ${detailRows([
        ['Master status', record.masterStatus || 'Not tracked'], ['Scout decision', record.scoutDecision || '—'],
        ['Verification', verificationLabel(record)], ['Last verified', verificationTime(record)], ['Saved date', record.savedDate || '—'], ['Deadline', record.deadline || 'No deadline'],
        ['Salary', formatSalary(record.minSalary, record.maxSalary, true)], ['Source', record.source || '—'],
        ['Match basis', record.matchBasis || '—'], ['Scout stage', record.scoutStage || '—'], ['Scout ID', record.scoutId || '—']
      ])}
      ${options.canEdit ? scoutPromoter(record, index) : ''}`;
    const form = dialogContent.querySelector('[data-promote-scout]');
    if (form) formRecords.set(form, record);
    dialog.showModal();
  }

  async function handleFollowUpAction(button) {
    if (radarWritePending) return;
    const feedback = root.querySelector('[data-followup-feedback]');
    const action = button.dataset.followupAction;
    const record = inlineRecords.get(button);
    if (!record || !options.canEdit || !options.onUpdateApplication) {
      feedback.textContent = 'Reopen the current follow-up view and enable editing before retrying.';
      return;
    }
    const previousDue = record.followUpDue || '';
    radarWritePending = true;
    setRadarWriteControlsDisabled(true);
    feedback.textContent = action === 'done' ? 'Completing follow-up and verifying…' : 'Snoozing follow-up and verifying…';
    try {
      await options.onUpdateApplication(record, {
        status: record.status,
        followUpDue: action === 'done' ? '' : snoozeDateKey(clock())
      });
      if (action === 'done' && previousDue) {
        const restoreDueKey = parseFollowUpDate(previousDue);
        if (restoreDueKey) {
          feedback.innerHTML = '<span>Follow-up marked done and verified in Google Sheets.</span><button type="button" class="button button-secondary" data-followup-undo>Undo</button>';
          const undoBtn = feedback.querySelector('[data-followup-undo]');
          if (undoBtn) {
            undoBtn.addEventListener('click', async () => {
              if (radarWritePending) return;
              if (!options.canEdit || !options.onUpdateApplication) {
                feedback.textContent = 'Enable editing before undoing this follow-up.';
                return;
              }
              radarWritePending = true;
              setRadarWriteControlsDisabled(true);
              feedback.textContent = 'Restoring follow-up date and verifying…';
              try {
                await options.onUpdateApplication(
                  { ...record, followUpDue: '' },
                  { status: record.status, followUpDue: restoreDueKey }
                );
                feedback.textContent = `Restored follow-up date (${previousDue}) and verified in Google Sheets.`;
              } catch (err) {
                feedback.textContent = err.message;
              } finally {
                radarWritePending = false;
                setRadarWriteControlsDisabled(false);
              }
            });
          }
        } else {
          feedback.textContent = 'Follow-up marked done and verified in Google Sheets.';
        }
      } else {
        feedback.textContent = action === 'done'
          ? 'Follow-up marked done and verified in Google Sheets.'
          : 'Snoozed by 1 week and verified in Google Sheets.';
      }
    } catch (error) {
      feedback.textContent = error.message;
    } finally {
      radarWritePending = false;
      setRadarWriteControlsDisabled(false);
    }
  }

  root.addEventListener('click', event => {
    const statButton = event.target.closest('[data-stat-view]');
    if (statButton) {
      const nextView = statButton.dataset.statView;
      if (nextView === 'applications') {
        const wanted = statButton.dataset.statStatus || '';
        state.applicationSearch = '';
        state.applicationStatus = wanted && uniqueValues(data.applications, 'status').includes(wanted) ? wanted : '';
      }
      if (nextView === 'scout') {
        const wanted = statButton.dataset.statTriage || '';
        state.scoutSearch = '';
        state.scoutSource = '';
        state.scoutTriage = wanted && uniqueValues(data.scout, 'triage').includes(wanted) ? wanted : '';
      }
      if (nextView !== state.view) {
        const feedback = root.querySelector('[data-followup-feedback]');
        if (feedback) feedback.textContent = '';
      }
      state.view = nextView;
      syncUrl();
      renderCurrentView();
      return;
    }
    const nav = event.target.closest('[data-nav], [data-open-view]');
    if (nav) {
      const nextView = nav.dataset.nav || nav.dataset.openView;
      if (nextView !== state.view) {
        const feedback = root.querySelector('[data-followup-feedback]');
        if (feedback) feedback.textContent = '';
      }
      state.view = nextView;
      syncUrl();
      renderCurrentView();
      return;
    }
    const sortHeader = event.target.closest('[data-sort]');
    if (sortHeader) {
      const key = sortHeader.dataset.sort;
      const sort = state.view === 'applications' ? state.applicationSort : state.scoutSort;
      if (sort.key === key) sort.dir = -sort.dir;
      else { sort.key = key; sort.dir = 1; }
      const select = root.querySelector('[data-sort-select]');
      if (select) select.value = sortValue(sort);
      syncUrl();
      if (state.view === 'applications') updateApplicationResults();
      else updateScoutResults();
      return;
    }
    const followUpAction = event.target.closest('[data-followup-action]');
    if (followUpAction) { handleFollowUpAction(followUpAction); return; }
    const detail = event.target.closest('[data-detail]');
    if (detail) { openApplication(Number(detail.dataset.index)); return; }
    const scoutDetail = event.target.closest('[data-scout-detail]');
    if (scoutDetail) { openScout(Number(scoutDetail.dataset.index)); return; }
    if (event.target.closest('[data-close-dialog]')) { dialog.close(); return; }
    if (event.target.closest('[data-enable-edit]')) { options.onEnableEdit?.(); return; }
    if (event.target.closest('[data-refresh]')) { options.onRefresh?.(); return; }
    if (event.target.closest('[data-signout]')) { options.onSignOut?.(); return; }
    if (event.target.closest('[data-reset-filters]')) {
      if (state.view === 'applications') { state.applicationSearch = ''; state.applicationStatus = ''; }
      if (state.view === 'scout') { state.scoutSearch = ''; state.scoutTriage = ''; state.scoutSource = ''; }
      syncUrl();
      renderCurrentView();
    }
  }, { signal: events.signal });

  root.addEventListener('submit', async event => {
    const form = event.target;
    const applicationEdit = form.matches('[data-application-edit]');
    const promotion = form.matches('[data-promote-scout]');
    if (!applicationEdit && !promotion) return;
    event.preventDefault();
    const button = form.querySelector('button[type="submit"]');
    const feedback = form.querySelector('.action-feedback');
    button.disabled = true;
    feedback.textContent = applicationEdit ? 'Writing and reading back…' : 'Promoting and verifying…';
    try {
      const record = formRecords.get(form);
      if (!record) throw new Error('This record is no longer available. Close the dialog and reopen it.');
      if (applicationEdit) {
        if (!options.onUpdateApplication) throw new Error('Editing is not connected.');
        const fields = new FormData(form);
        await options.onUpdateApplication(record, {
          status: String(fields.get('status') || ''),
          followUpDue: String(fields.get('followUpDue') || '')
        });
        feedback.textContent = 'Saved and verified in Google Sheets.';
      } else {
        if (!options.onPromoteScout) throw new Error('Promotion is not connected.');
        await options.onPromoteScout(record);
        feedback.textContent = 'Promoted and verified in Google Sheets.';
      }
    } catch (error) {
      feedback.textContent = error.message;
      button.disabled = false;
    }
  }, { signal: events.signal });

  root.addEventListener('input', event => {
    if (!event.target.matches('[data-search]')) return;
    if (state.view === 'applications') { state.applicationSearch = event.target.value; syncUrl(); updateApplicationResults(); }
    if (state.view === 'scout') { state.scoutSearch = event.target.value; syncUrl(); updateScoutResults(); }
  }, { signal: events.signal });

  root.addEventListener('change', event => {
    if (event.target.matches('[data-status-filter]')) { state.applicationStatus = event.target.value; syncUrl(); updateApplicationResults(); }
    if (event.target.matches('[data-triage-filter]')) { state.scoutTriage = event.target.value; syncUrl(); updateScoutResults(); }
    if (event.target.matches('[data-source-filter]')) { state.scoutSource = event.target.value; syncUrl(); updateScoutResults(); }
    if (event.target.matches('[data-sort-select]')) {
      const [key, dir] = event.target.value.split(':');
      const sort = state.view === 'applications' ? state.applicationSort : state.scoutSort;
      sort.key = key;
      sort.dir = Number(dir) === -1 ? -1 : 1;
      syncUrl();
      if (state.view === 'applications') updateApplicationResults();
      else updateScoutResults();
    }
  }, { signal: events.signal });

  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  }, { signal: events.signal });

  renderCurrentView();
  return {
    setView(view) {
      if (!VALID_VIEWS.has(view)) return;
      state.view = view;
      syncUrl();
      renderCurrentView();
    },
    setEditing(enabled) {
      options.canEdit = Boolean(enabled);
      root.querySelector('[data-enable-edit]')?.remove();
      root.querySelector('[data-workspace-mode]').textContent = options.canEdit
        ? 'Editing enabled · Writes are read back for verification'
        : 'Read-only · Source remains in Google Sheets';
      renderCurrentView();
    },
    destroy() { events.abort(); },
    update(nextData, nextUpdated = new Date()) {
      data = nextData;
      let filterCleared = false;
      if (state.applicationStatus && !uniqueValues(data.applications, 'status').includes(state.applicationStatus)) { state.applicationStatus = ''; filterCleared = true; }
      if (state.scoutTriage && !uniqueValues(data.scout, 'triage').includes(state.scoutTriage)) { state.scoutTriage = ''; filterCleared = true; }
      if (state.scoutSource && !uniqueValues(data.scout, 'source').includes(state.scoutSource)) { state.scoutSource = ''; filterCleared = true; }
      if (filterCleared) syncUrl();
      root.querySelector('[data-nav="applications"] span').textContent = data.applications.length;
      root.querySelector('[data-nav="followups"] span').textContent = urgentFollowUpCount(data.applications, todayKey());
      root.querySelector('[data-nav="scout"] span').textContent = data.scout.length;
      root.querySelector('.updated-stamp strong').textContent = new Intl.DateTimeFormat('en-SG', {
        day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit'
      }).format(nextUpdated);
      renderCurrentView();
    }
  };
}
