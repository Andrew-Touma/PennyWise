export const money = (amount, currency) =>
  new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(amount) / 100);
export const dateKey = (d) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
export const today = () => dateKey(new Date());
export function monthRange(month) {
  const [year, number] = month.split("-").map(Number);
  return { from: month + "-01", to: dateKey(new Date(year, number, 0)) };
}
