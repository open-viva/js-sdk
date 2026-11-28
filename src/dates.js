const pad = (n) => String(n).padStart(2, '0');

// local time helpers, noon avoids dst edge cases
export const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const ymd = (d) => iso(d).replaceAll('-', '');

export const today = () => {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  return d;
};

export const addDays = (d, n) => {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
};

// accepts YYYY-MM-DD and YYYYMMDD
export const parseDate = (s) => {
  const m = /^(\d{4})-?(\d{2})-?(\d{2})$/.exec(s);
  if (!m) throw new TypeError(`bad date "${s}", use YYYY-MM-DD`);
  return new Date(+m[1], +m[2] - 1, +m[3], 12);
};

// Date or string to Date
export const toDate = (d) => {
  if (d instanceof Date) {
    if (Number.isNaN(d.getTime())) throw new TypeError('invalid date');
    return d;
  }
  if (typeof d === 'string') return parseDate(d);
  throw new TypeError('date must be a Date or a YYYY-MM-DD string');
};
