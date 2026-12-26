export function verificationLabel(record = {}, now = Date.now()) {
  const time = Date.parse(record.lastVerifiedAt);
  const age = now - time;
  if (record.linkState === 'Expired') return 'Expired';
  return record.linkState === 'Verified Live ✓' && record.verificationResult === 'Confirmed' && age >= 0 && age < 48 * 3600000 ? 'Verified live' : 'Unconfirmed';
}
export function verificationTime(record = {}) {
  const time = Date.parse(record.lastVerifiedAt);
  return Number.isFinite(time) ? new Date(time).toLocaleString('en-SG', {timeZone:'Asia/Singapore'}) + ' SGT' : 'No successful verification recorded';
}

export function applicationVerification(application, scout) {
  if (!application.vacancy?.url || !application.company || !application.role) return {};
  const matches = scout.filter(row => row.masterCompanyKey === application.company && row.masterRoleKey === application.role && row.vacancy?.url === application.vacancy.url);
  return matches.length === 1 ? matches[0] : {};
}
