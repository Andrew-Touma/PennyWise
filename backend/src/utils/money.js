// Money is always an integer count of minor units (cents). Floats are only used for rate ratios.

/** Round to the nearest integer; exact .5 values go to the nearest even integer (banker's rounding). */
export const roundHalfEven = (value) => {
  const floor = Math.floor(value);
  const diff = value - floor;
  if (Math.abs(diff - 0.5) < 1e-9) return floor % 2 === 0 ? floor : floor + 1;
  return diff < 0.5 ? floor : floor + 1;
};

/**
 * Convert an amount in minor units of one currency into minor units of the base currency.
 * rate = units of the foreign currency per 1 unit of the base currency (e.g. 0.92 EUR per 1 USD).
 */
export const convertMinor = (amountMinor, rate) => {
  if (!(rate > 0)) throw new Error('Exchange rate must be positive');
  return roundHalfEven(amountMinor / rate);
};

/** 1250 -> "12.50" for display in reports. */
export const formatMinor = (minor) => (minor / 100).toFixed(2);
