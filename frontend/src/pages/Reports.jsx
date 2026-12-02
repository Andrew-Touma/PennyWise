import { useState } from "react";
import { money, monthRange, today } from "../config/format";
import { download, errorText } from "../config/api";
import useQuery from "../config/useQuery";
import State from "../components/State";
import { BarChart, DonutChart, monthShort } from "../components/Charts";

export default function Reports() {
  const [filters, setFilters] = useState({
    ...monthRange(today().slice(0, 7)),
    groupBy: "category",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const report = useQuery("/reports/summary", filters);
  async function exportFile(format) {
    setBusy(true);
    setError("");
    try {
      await download(
        "/reports/export/" + format,
        "PennyWise-" + filters.from + "-" + filters.to + "." + format,
        { from: filters.from, to: filters.to },
      );
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <header className="page-head">
        <div>
          <p className="kicker">ANALYSIS</p>
          <h1>Reports</h1>
        </div>
      </header>
      <section className="panel">
        <form
          className="toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            const values = Object.fromEntries(new FormData(e.currentTarget));
            if (values.from > values.to) {
              setError("Choose an end date on or after the start date.");
              return;
            }
            setError("");
            setFilters(values);
          }}
        >
          <label>
            From
            <input
              name="from"
              type="date"
              defaultValue={filters.from}
              required
            />
          </label>
          <label>
            Through
            <input type="date" name="to" defaultValue={filters.to} required />
          </label>
          <label>
            Group by
            <select name="groupBy">
              <option value="category">Category</option>
              <option value="month">Month</option>
            </select>
          </label>
          <button className="primary">Apply</button>
        </form>
      </section>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <State query={report} />
      {report.data && (
        <section className="panel">
          <div className="panel-head">
            <div>
              <p className="kicker">TOTAL SPENDING</p>
              <h2 className="report-total">
                {money(report.data.grandTotal, report.data.baseCurrency)}
              </h2>
            </div>
            <div className="actions">
              {["csv", "pdf"].map((f) => (
                <button key={f} disabled={busy} onClick={() => exportFile(f)}>
                  Export {f.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
          <div className="chart-grid">
            {filters.groupBy === "month" ? (
              <BarChart
                items={report.data.rows.map((row) => ({
                  label: row.month,
                  short: monthShort(row.month),
                  value: row.total,
                }))}
                currency={report.data.baseCurrency}
                label="Spending by month"
              />
            ) : (
              <DonutChart
                items={report.data.rows.map((row) => ({
                  label: row.category || "Uncategorized",
                  value: row.total,
                }))}
                currency={report.data.baseCurrency}
                label="Spending by category"
              />
            )}
          </div>
          {report.data.rows.map((row) => (
            <div className="entry" key={row.categoryId || row.month}>
              <div>
                <strong>{row.category || row.month}</strong>
                <small>{row.count} expenses</small>
              </div>
              <b>{money(row.total, report.data.baseCurrency)}</b>
            </div>
          ))}
          {!report.data.rows.length && (
            <p className="empty">No expenses in this period.</p>
          )}
        </section>
      )}
    </>
  );
}
