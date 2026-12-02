import useQuery from "../config/useQuery";
import { money, monthRange } from "../config/format";
import State from "./State";
import { DonutChart, GroupedBarChart, monthShort } from "./Charts";

/** "2026-03" shifted by delta months -> "2026-01" etc. */
const shiftMonth = (month, delta) => {
  const [year, number] = month.split("-").map(Number);
  const date = new Date(year, number - 1 + delta, 1);
  return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0");
};

export default function ExpenseCharts({ month, base, revision }) {
  const sixMonthsStart = monthRange(shiftMonth(month, -5)).from;
  const thisMonth = monthRange(month);

  const byCategory = useQuery("/reports/summary", { ...thisMonth, groupBy: "category" }, revision);
  const spendingByMonth = useQuery(
    "/reports/summary",
    { from: sixMonthsStart, to: thisMonth.to, groupBy: "month" },
    revision,
  );
  const incomeByMonth = useQuery("/incomes/summary", { from: sixMonthsStart, to: thisMonth.to }, revision);

  const donut = (byCategory.data?.rows || []).map((row) => ({
    label: row.category || "Uncategorized",
    value: row.total,
  }));

  const months = Array.from({ length: 6 }, (_, i) => shiftMonth(month, i - 5));
  const bars = months.map((key) => {
    const spent = spendingByMonth.data?.rows.find((r) => r.month === key);
    const earned = incomeByMonth.data?.rows.find((r) => r.month === key);
    return {
      label: key,
      short: monthShort(key),
      income: earned ? earned.total : 0,
      spending: spent ? spent.total : 0,
    };
  });

  const current = bars[bars.length - 1];
  const left = current.income - current.spending;

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Where your money goes</h2>
        {incomeByMonth.data && (
          <span className={left < 0 ? "pill warn" : "pill good"}>
            {left < 0 ? "Over by " : "Left this month "}
            {money(Math.abs(left), base)}
          </span>
        )}
      </div>
      <div className="chart-grid">
        <div>
          <h3>This month by category</h3>
          <State query={byCategory} />
          {byCategory.data &&
            (donut.length ? (
              <DonutChart items={donut} currency={base} label="Spending by category this month" />
            ) : (
              <p className="empty">No spending this month yet.</p>
            ))}
        </div>
        <div>
          <h3>Income against spending, last six months</h3>
          <State query={spendingByMonth} />
          <State query={incomeByMonth} />
          {spendingByMonth.data && incomeByMonth.data && (
            <GroupedBarChart items={bars} currency={base} label="Income and spending over the last six months" />
          )}
        </div>
      </div>
    </section>
  );
}
