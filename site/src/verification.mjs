export function verificationLabel(record = {}, now = Date.now()) {
  const time = Date.parse(record.lastVerifiedAt);
  const age = now - time;
  if (record.linkState === 'Expired') return 'Expired';
  return record.linkState === 'Verified Live ✓' && record.verificationResult === 'Confirmed' && age >= 0 && age < 48 * 3600000 ? 'Verified live' : 'Unconfirmed';
}
const verifiedDateFormatter = new Intl.DateTimeFormat('en-SG', {
  timeZone: 'Asia/Singapore',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  second: '2-digit',
  timeZoneName: 'short'
});

export function verificationTime(record = {}) {
  const time = Date.parse(record.lastVerifiedAt);
  return Number.isFinite(time) ? verifiedDateFormatter.format(time) : 'No successful verification recorded';
}

export function applicationVerification(application, scout) {
  if (!application.vacancy?.url || !application.company || !application.role) return {};
  const matches = scout.filter(row => row.masterCompanyKey === application.company && row.masterRoleKey === application.role && row.vacancy?.url === application.vacancy.url);
  return matches.length === 1 ? matches[0] : {};
}
