const validator = require('validator');
const { AppError } = require('./errors');

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

// Which donor groups can give to which recipient group (used ONLY to choose whom to notify).
const COMPATIBLE_DONORS = {
  'O-': ['O-'], 'O+': ['O+', 'O-'],
  'A-': ['A-', 'O-'], 'A+': ['A+', 'A-', 'O+', 'O-'],
  'B-': ['B-', 'O-'], 'B+': ['B+', 'B-', 'O+', 'O-'],
  'AB-': ['AB-', 'A-', 'B-', 'O-'], 'AB+': BLOOD_GROUPS
};
const groupsDonorCanServe = g => BLOOD_GROUPS.filter(r => COMPATIBLE_DONORS[r].includes(g));

const str = v => (typeof v === 'string' ? v.trim() : '');
const fail = (msg, details) => { throw new AppError(400, msg, details); };

function name(v, label = 'Full name') {
  const s = str(v);
  if (s.length < 2 || s.length > 100) fail(`${label} must be 2-100 characters.`);
  if (/[<>]/.test(s)) fail(`${label} contains invalid characters.`);
  return s;
}
function email(v) {
  const s = str(v).toLowerCase();
  if (!validator.isEmail(s) || s.length > 150) fail('Please enter a valid email address.');
  return s;
}
function phone(v) {
  const s = str(v).replace(/[\s-]/g, '').replace(/^\+91/, '');
  if (!/^[6-9]\d{9}$/.test(s)) fail('Phone must be a valid 10-digit Indian mobile number.');
  return s;
}
function password(v) {
  if (typeof v !== 'string' || v.length < 8 || v.length > 72) fail('Password must be 8-72 characters.');
  if (!/[A-Za-z]/.test(v) || !/\d/.test(v)) fail('Password must contain at least one letter and one number.');
  return v;
}
function bloodGroup(v) {
  const s = str(v).toUpperCase();
  if (!BLOOD_GROUPS.includes(s)) fail('Invalid blood group.');
  return s;
}
function id(v, label = 'id') {
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0) fail(`Invalid ${label}.`);
  return n;
}
function pastDate(v, label = 'Date') {
  const s = str(v);
  if (!validator.isDate(s, { format: 'YYYY-MM-DD', strictMode: true })) fail(`${label} must be in YYYY-MM-DD format.`);
  const d = new Date(s + 'T00:00:00Z');
  const today = new Date(); today.setUTCHours(0, 0, 0, 0);
  if (d > today) fail(`${label} cannot be in the future.`);
  if (d.getUTCFullYear() < 1990) fail(`${label} is too far in the past.`);
  return s;
}
function oneOf(v, list, label) {
  const s = str(v);
  if (!list.includes(s)) fail(`${label} must be one of: ${list.join(', ')}.`);
  return s;
}
function text(v, label, max, required = true) {
  const s = str(v);
  if (!s) { if (required) fail(`${label} is required.`); return null; }
  if (s.length > max) fail(`${label} must be at most ${max} characters.`);
  if (/[<>]/.test(s)) fail(`${label} contains invalid characters.`);
  return s;
}
const page = (q, maxLimit = 50) => {
  const p = Math.max(1, parseInt(q.page, 10) || 1);
  const l = Math.min(maxLimit, Math.max(1, parseInt(q.limit, 10) || 10));
  return { page: p, limit: l, offset: (p - 1) * l };
};

module.exports = { BLOOD_GROUPS, COMPATIBLE_DONORS, groupsDonorCanServe, name, email, phone, password, bloodGroup, id, pastDate, oneOf, text, page };
