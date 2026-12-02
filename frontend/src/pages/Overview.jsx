import { useState } from "react";
import { Link } from "react-router-dom";
import useQuery from "../config/useQuery";
import { money, monthRange, today } from "../config/format";
import State from "../components/State";
import ExpenseCharts from "../components/ExpenseCharts";

export default function Overview({ categories, rates, revision }) {
  const [month, setMonth] = useState(today().slice(0, 7));
  const range = monthRange(month);
  const report = useQuery("/reports/summary", range, revision);
  const budgets = useQuery("/budgets/summary", { month }, revision);
  const recent = useQuery("/expenses", { ...range, limit: 5 }, revision);
  const income = useQuery("/incomes/summary", range, revision);

  const count = report.data?.rows.reduce(
    (sum, row) => sum + Number(row.count),
    0,
  );
  const category = (id) =>
    categories.find((c) => c.id === id)?.name ||
    (id ? "Category #" + id : "All categories");
  return (
    <>
      <header className="page-head">
        <div>
          <p className="kicker">PERSONAL WORKSPACE</p>
          <h1>Overview</h1>
        </div>
        <Link className="primary" to="/expenses?new=1">
          + New expense
        </Link>
      </header>
      <div className="section-head">
        <h2>Monthly snapshot</h2>
        <input
          type="month"
          aria-label="Overview month"
          value={month}
          onChange={(e) => {
            if (e.target.value) setMonth(e.target.value);
          }}
        />
      </div>
      <div className="stats">
        <article className="stat featured">
          <span>Total spending</span>
          <strong>
            {report.data ? money(report.data.grandTotal, rates.base) : "—"}
          </strong>
          <small>Across all categories</small>
        </article>
        <article className="stat">
          <span>Expenses recorded</span>
          <strong>{count ?? "—"}</strong>
          <small>During this month</small>
        </article>
        <article className="stat">
          <span>Budgets this month</span>
          <strong>{budgets.data?.budgets.length ?? "—"}</strong>
          <small>Overlapping this period</small>
        </article>
                <article className="stat">
          <span>Income this month</span>
          <strong>{income.data ? money(income.data.total, rates.base) : "—"}</strong>
          <small>From your income section</small>
        </article>
        <article className="stat">
          <span>Left after spending</span>
          <strong>
            {income.data && report.data
              ? money(income.data.total - report.data.grandTotal, rates.base)
              : "—"}
          </strong>
          <small>Income minus spending</small>
        </article>

      </div>
      <ExpenseCharts month={month} base={rates.base} revision={revision} />
      <div className="split">
        <section className="panel">
          <div className="panel-head">
            <h2>Spending by category</h2>
            <Link to="/reports">Reports</Link>
          </div>
          <State query={report} />
          {report.data?.rows.map((row) => (
            <div className="breakdown" key={row.categoryId}>
              <div>
                <span>{row.category}</span>
                <b>{money(row.total, rates.base)}</b>
              </div>
              <progress
                aria-label={row.category}
                value={row.total}
                max={report.data.grandTotal || 1}
              />
            </div>
          ))}
          {report.data && !count && (
            <p className="empty">
              Your category breakdown appears after your first expense.
            </p>
          )}
        </section>
        <section className="panel">
          <div className="panel-head">
            <h2>Budget progress</h2>
            <Link to="/budgets">Budgets</Link>
          </div>
          <State query={budgets} />
          {budgets.data?.budgets.map((b) => (
            <div className="breakdown" key={b.id}>
              <div>
                <span>{category(b.categoryId)}</span>
                <b>{b.percentUsed}%</b>
              </div>
              <progress
                aria-label={category(b.categoryId)}
                value={Math.min(100, b.percentUsed)}
                max="100"
              />
              <small>
                {money(b.spent, rates.base)} of {money(b.amount, rates.base)}
              </small>
            </div>
          ))}
          {budgets.data && !budgets.data.budgets.length && (
            <p className="empty">
              No budgets cover this month.{" "}
              <Link to="/budgets?new=1">Create a budget</Link>
            </p>
          )}
        </section>
      </div>
      <section className="panel">
        <div className="panel-head">
          <h2>Recent expenses</h2>
          <Link to="/expenses">View all</Link>
        </div>
        <State query={recent} />
        {recent.data?.map((r) => (
          <div className="entry" key={r.id}>
            <div>
              <strong>{r.description || category(r.categoryId)}</strong>
              <small>
                {r.expenseDate.slice(0, 10)} · {category(r.categoryId)}
              </small>
            </div>
            <b>{money(r.amount, r.currency)}</b>
          </div>
        ))}
        {recent.data?.length === 0 && (
          <p className="empty">No expenses recorded for this month.</p>
        )}
      </section>
    </>
  );
}
