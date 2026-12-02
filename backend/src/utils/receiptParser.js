// Pure text parsing for OCR output. No I/O, so it is easy to unit test.

const MONEY = /(\d{1,3}(?:[ ,.]\d{3})*|\d+)[.,](\d{2})(?!\d)/g;

const validDate = (year, month, day) => {
  const candidate = `${year}-${month}-${day}`;
  const parsed = new Date(`${candidate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10) === candidate ? candidate : null;
};

/** Converts "1,234.50" style text into minor units (123450). The last separator is the decimal point. */
const toMinor = (intPart, cents) => Number(intPart.replace(/[ ,.]/g, '')) * 100 + Number(cents);

/**
 * Returns { amountMinor, expenseDate, merchant }. Each field is null when not found.
 * Rules: amount = last money value on a line containing "total" (or the largest value as fallback);
 * date = YYYY-MM-DD, or DD/MM/YYYY (day first); merchant = first line that looks like a name.
 */
export const parseReceiptText = (text = '') => {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const merchantLine = lines.find(
    (line) => /[A-Za-z]{3,}/.test(line) && !/(receipt|invoice|tel|tax|vat|date|total)/i.test(line),
  );
  const merchant = merchantLine ? merchantLine.slice(0, 150) : null;

  let expenseDate = null;
  const iso = text.match(/\b(\d{4})[-/.](\d{2})[-/.](\d{2})\b/);
  const dayFirst = text.match(/\b(\d{2})[-/.](\d{2})[-/.](\d{4})\b/);
  if (iso) expenseDate = validDate(iso[1], iso[2], iso[3]);
  else if (dayFirst) expenseDate = validDate(dayFirst[3], dayFirst[2], dayFirst[1]);

  const totalCandidates = lines
    .filter((line) => /(grand\s*total|total\s*due|amount\s*due|total|montant)/i.test(line))
    .flatMap((line) => [...line.matchAll(MONEY)].map((m) => toMinor(m[1], m[2])));

  let amountMinor = totalCandidates.length ? totalCandidates[totalCandidates.length - 1] : null;
  if (amountMinor === null) {
    const all = [...text.matchAll(MONEY)].map((m) => toMinor(m[1], m[2]));
    amountMinor = all.length ? Math.max(...all) : null;
  }

  return { amountMinor, expenseDate, merchant };
};
