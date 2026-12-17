const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function validDateKey(year, month, day) {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return '';
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function parseFollowUpDate(value) {
  const text = String(value || '').trim();
  let match = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) return validDateKey(Number(match[1]), Number(match[2]), Number(match[3]));
  match = text.match(/^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{2}|\d{4})$/);
  if (!match) return '';
  const month = MONTHS.findIndex(label => label.toLowerCase() === match[2].toLowerCase()) + 1;
  const year = match[3].length === 2 ? 2000 + Number(match[3]) : Number(match[3]);
  return validDateKey(year, month, Number(match[1]));
}

export function followUpGroup(value, todayKey) {
  const key = parseFollowUpDate(value);
  if (!key) return 'none';
  if (key < todayKey) return 'overdue';
  if (key === todayKey) return 'today';
  return 'upcoming';
}

export function singaporeDateKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-SG', {
    timeZone: 'Asia/Singapore', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function snoozeDateKey(date = new Date()) {
  const [year, month, day] = singaporeDateKey(date).split('-').map(Number);
  const target = new Date(0);
  target.setUTCFullYear(year, month - 1, day + 7);
  return validDateKey(target.getUTCFullYear(), target.getUTCMonth() + 1, target.getUTCDate());
}

export function urgentFollowUpCount(records, todayKey) {
  return records.filter(record => ['overdue', 'today'].includes(followUpGroup(record.followUpDue, todayKey))).length;
}
