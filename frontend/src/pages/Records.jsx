import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api, download, errorText } from "../config/api";
import { money, today } from "../config/format";
import useQuery from "../config/useQuery";
import RecordForm, { names } from "../components/RecordForm";
import State from "../components/State";
import ExpenseCharts from "../components/ExpenseCharts";

/** Opens the new-expense form with the budget's category and a date inside its period. */
function budgetExpenseLink(budget) {
  const start = budget.periodStart.slice(0, 10);
  const end = budget.periodEnd.slice(0, 10);
  const now = today();
  const params = new URLSearchParams({
    new: "1",
    expenseDate: now >= start && now <= end ? now : start,
  });
  if (budget.categoryId) params.set("categoryId", budget.categoryId);
  return "/expenses?" + params.toString();
}

export default function Records({
  kind,
  categories,
  rates,
  user,
  revision,
  reload,
}) {
  const [params, setParams] = useSearchParams();
    const navigate = useNavigate();
  const [editing, setEditing] = useState(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [deleted, setDeleted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const expenses = kind === "expenses",
    budgets = kind === "budgets",
    schedules = kind === "schedules";
  const query = useQuery(
    "/" + kind + (deleted ? "/deleted" : ""),
    expenses && !deleted
      ? { page, limit: 12, ...(search ? { search } : {}) }
      : kind === "categories" && !deleted
        ? { includeArchived: true }
        : {},
    revision,
  );
    const prefill = params.has("new")
    ? {
        categoryId: Number(params.get("categoryId")) || undefined,
        expenseDate: params.get("expenseDate") || undefined,
      }
    : null;
  const form = editing || prefill;

  function close() {
    setEditing(null);
    setParams({});
  }
  async function act(task, message) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await task();
      setNotice(message);
      reload();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  function rowActions(r) {
    const path = "/" + kind + "/" + r.id;
    if (deleted)
      return (
        <button
          disabled={busy}
          onClick={() => act(() => api.post(path + "/restore"), "Restored.")}
        >
          Restore
        </button>
      );
    return (
      <div className="row-actions">
        {r.receiptId && (
          <button
            disabled={busy}
            onClick={() =>
              act(
                () =>
                  download(
                    "/receipts/" + r.receiptId,
                    "receipt-" + r.receiptId,
                  ),
                "Receipt downloaded.",
              )
            }
          >
            Receipt
          </button>
        )}
                {budgets && (
          <button disabled={busy} onClick={() => navigate(budgetExpenseLink(r))}>
            Use
          </button>
        )}

        {schedules && (
          <button
            disabled={busy}
            onClick={() =>
              act(
                () => api.post(path + (r.isActive ? "/pause" : "/resume")),
                "Schedule updated.",
              )
            }
          >
            {r.isActive ? "Pause" : "Resume"}
          </button>
        )}
        <button
          disabled={busy}
          onClick={() => {
            setEditing(r);
            window.scrollTo(0, 0);
          }}
        >
          Edit
        </button>
        <button
          disabled={busy}
          onClick={() => {
            if (window.confirm("Delete this " + names[kind] + "?"))
              act(() => api.delete(path), "Deleted.");
          }}
        >
          Delete
        </button>
      </div>
    );
  }
  const category = (id) =>
    categories.find((c) => c.id === id)?.name ||
    (id ? "Category #" + id : "All categories");
  const title = schedules
    ? "Recurring expenses"
    : kind[0].toUpperCase() + kind.slice(1);
  return (
    <>
      <header className="page-head">
        <div>
          <p className="kicker">WORKSPACE</p>
          <h1>{title}</h1>
        </div>
        <button
          className="primary"
          onClick={() => {
            setEditing({});
            setNotice("");
          }}
        >
          + New {names[kind]}
        </button>
      </header>
      {kind === "categories" && (
        <details className="panel">
          <summary>Apply a category template</summary>
          <form
            className="toolbar"
            onSubmit={(event) => {
              event.preventDefault();
              const id = new FormData(event.currentTarget).get("templateId");
              act(
                () => api.post("/categories/templates/" + id + "/apply"),
                "Template applied.",
              );
            }}
          >
            <label>
              Template ID from your administrator
              <input type="number" name="templateId" min="1" required />
            </label>
            <button disabled={busy}>Apply template</button>
          </form>
        </details>
      )}
      {expenses && !deleted && (
        <ExpenseCharts month={today().slice(0, 7)} base={rates.base} revision={revision} />
      )}
      {form && (
        <RecordForm
          key={form.id || "new"}
          kind={kind}
          record={form}
          categories={categories}
          user={user}
          rates={rates}
          onCancel={close}
          onSaved={(alerts) => {
            close();
            setDeleted(false);
            setPage(1);
            setNotice(
              [
                "Saved.",
                ...alerts.map(
                  (alert) =>
                    "Budget #" +
                    alert.budgetId +
                    " is " +
                    alert.percentUsed +
                    "% used.",
                ),
              ].join(" "),
            );
            reload();
          }}
        />
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="success">
          {notice}
        </p>
      )}
      <section className="panel">
        <div className="panel-head">
          <h2>{deleted ? "Recently deleted" : title}</h2>
          {(expenses || kind === "categories") && (
            <button
              onClick={() => {
                setDeleted(!deleted);
                setPage(1);
              }}
            >
              {deleted ? "View active" : "View deleted"}
            </button>
          )}
        </div>
        {expenses && !deleted && (
          <form
            className="toolbar"
            onSubmit={(e) => {
              e.preventDefault();
              setSearch(new FormData(e.currentTarget).get("search").trim());
              setPage(1);
            }}
          >
            <input
              aria-label="Search expenses"
              name="search"
              maxLength={100}
              placeholder="Search descriptions"
            />
            <button>Search</button>
          </form>
        )}
        <State query={query} />
        {query.data && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>
                    {kind === "categories"
                      ? "Name"
                      : budgets
                        ? "Budget scope"
                        : "Description"}
                  </th>
                  <th>
                    {budgets
                      ? "Period"
                      : expenses
                        ? "Date"
                        : schedules
                          ? "Next due"
                          : "Parent"}
                  </th>
                  <th>{kind === "categories" ? "Color" : "Amount"}</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {query.data.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <strong>
                        {r.name || r.description || category(r.categoryId)}
                      </strong>
                      {r.archived && <small>Archived</small>}
                      {(schedules || expenses) && (
                        <small>
                          {category(r.categoryId)}
                          {schedules
                            ? " · " +
                            (r.isActive
                              ? r.frequency.toLowerCase()
                              : "paused")
                            : ""}
                        </small>
                      )}
                      {budgets && (
                        <small>
                          {r.percentUsed}% used · {r.status.toLowerCase()}
                        </small>
                      )}
                    </td>
                    <td>
                      {budgets
                        ? r.periodStart.slice(0, 10) +
                        " – " +
                        r.periodEnd.slice(0, 10)
                        : expenses
                          ? r.expenseDate.slice(0, 10)
                          : schedules
                            ? r.nextOccurrence?.slice(0, 10)
                            : r.parentId
                              ? category(r.parentId)
                              : "—"}
                    </td>
                    <td>
                      {kind === "categories"
                        ? r.color || "—"
                        : money(r.amount, r.currency || rates.base)}
                    </td>
                    <td>{rowActions(r)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!query.data.length && (
              <p className="empty">
                {deleted
                  ? "No deleted records."
                  : search
                    ? "No matching expenses."
                    : "No " + kind + " yet."}
              </p>
            )}
          </div>
        )}
        {expenses && !deleted && (page > 1 || query.meta?.totalPages > 1) && (
          <div className="pager">
            <button disabled={page <= 1} onClick={() => setPage(page - 1)}>
              Previous
            </button>
            Page {page}
            <button
              disabled={page >= (query.meta?.totalPages || 1)}
              onClick={() => setPage(page + 1)}
            >
              Next
            </button>
          </div>
        )}
      </section>
    </>
  );
}
