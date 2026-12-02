// All dates are UTC. Date-only values are 'YYYY-MM-DD' strings.

export const todayUtc = () => new Date().toISOString().slice(0, 10);

/** Current time with milliseconds removed, because MySQL DATETIME stores whole seconds. */
export const nowSecond = () => new Date(Math.floor(Date.now() / 1000) * 1000);

/** True only for a real calendar date in YYYY-MM-DD form (rejects 2026-02-30). */
export const isDateString = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};

/** Adds one or more periods to a date. Monthly dates are clamped (Jan 31 + 1 month = Feb 28). */
export const addInterval = (dateStr, frequency, times = 1) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  let target;
  if (frequency === 'DAILY') {
    target = new Date(Date.UTC(y, m - 1, d + times));
  } else if (frequency === 'WEEKLY') {
    target = new Date(Date.UTC(y, m - 1, d + 7 * times));
  } else {
    const months = frequency === 'YEARLY' ? 12 * times : times;
    const first = new Date(Date.UTC(y, m - 1 + months, 1));
    const lastDay = new Date(
      Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
    ).getUTCDate();
    target = new Date(
      Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), Math.min(d, lastDay)),
    );
  }
  return target.toISOString().slice(0, 10);
};

/** 'YYYY-MM' -> first and last day of that month. */
export const monthRange = (yearMonth) => {
  const [y, m] = yearMonth.split('-').map(Number);
  return {
    start: `${yearMonth}-01`,
    end: new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10),
  };
};
