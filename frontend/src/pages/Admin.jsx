import { useState } from "react";
import { api, errorText } from "../config/api";
import { money } from "../config/format";
import useQuery from "../config/useQuery";
import State from "../components/State";

const sections = [
  ["users.manage", "Users", "users"],
  ["audit.view", "Audit log", "audit-logs"],
  ["config.manage", "Settings", "config"],
  ["metrics.view", "Metrics", "metrics"],
  ["support.manage", "Support", "support"],
  ["ADMIN", "Category templates", "templates"],
];
export const adminSections = (user) =>
  sections.filter(
    ([right]) =>
      user.rights.includes(right) ||
      (right === "ADMIN" && user.roles.includes(right)),
  );
function Reason() {
  return (
    <label>
      Reason
      <input name="reason" minLength={5} maxLength={500} required />
    </label>
  );
}
function Support({ run }) {
  const [result, setResult] = useState(null);
  function submit(event, access) {
    event.preventDefault();
    const { requestId, ...body } = Object.fromEntries(
      new FormData(event.currentTarget),
    );
    setResult(null);
    run(async () =>
      setResult(
        (
          await api.post(
            access
              ? "/support/requests/" + requestId + "/access"
              : "/support/requests",
            body,
          )
        ).data.data,
      ),
    );
  }
  return (
    <>
      <div className="split">
        <form onSubmit={(e) => submit(e, false)}>
          <h2>Request access</h2>
          <label>
            Client ID
            <input name="clientId" type="number" min="1" required />
          </label>
          <label>
            Expense ID
            <input name="expenseId" type="number" min="1" required />
          </label>
          <Reason />
          <button>Send request</button>
        </form>
        <form onSubmit={(e) => submit(e, true)}>
          <h2>View approved expense</h2>
          <label>
            Request ID
            <input name="requestId" type="number" min="1" required />
          </label>
          <Reason />
          <button>View expense</button>
        </form>
      </div>
      {result && (
        <p className="success">
          {result.currency
            ? (result.description || "Expense #" + result.id) +
              " · " +
              money(result.amount, result.currency) +
              " · " +
              result.expenseDate
            : "Request #" + result.id + " · " + result.status}
        </p>
      )}
    </>
  );
}
function AdminList({ section, run, revision, base }) {
  const [page, setPage] = useState(1);
  const [chosen, setChosen] = useState(null);
  const paged = ["users", "audit-logs"].includes(section);
  const query = useQuery("/admin/" + section, paged ? { page } : {}, revision);
  function submit(e) {
    e.preventDefault();
    const { action, reason, status, roleName, value, name, items } =
      Object.fromEntries(new FormData(e.currentTarget));
    run(async () => {
      if (section === "users") {
        const path = "/admin/users/" + chosen.id + "/";
        if (action === "status")
          await api.patch(path + "status", { status, reason });
        else
          await api.post(
            path + (action === "grant" ? "roles" : "roles/remove"),
            { roleName, reason },
          );
      } else if (section === "config")
        await api.put("/admin/config/" + chosen.config_key, {
          value,
          version: chosen.version,
          reason,
        });
      else if (action === "delete") {
        if (!window.confirm("Delete this category template?")) return;
        await api.delete("/admin/templates/" + chosen.id, { data: { reason } });
      } else {
        const body = { name, reason };
        if (items.trim())
          body.items = items
            .split("\n")
            .map((v) => v.trim())
            .filter(Boolean)
            .map((name) => ({ name }));
        if (chosen.id) await api.patch("/admin/templates/" + chosen.id, body);
        else await api.post("/admin/templates", body);
      }
      setChosen(null);
    });
  }
  return (
    <>
      <State query={query} />
      {section === "config" && (
        <button onClick={() => run(() => api.post("/rates/sync"))}>
          Sync exchange rates
        </button>
      )}
      {section === "templates" && (
        <button onClick={() => setChosen({})}>New template</button>
      )}
      {chosen && (
        <form
          key={chosen.id || chosen.config_key || "new"}
          className="editor"
          onSubmit={submit}
        >
          <h2>{chosen.email || chosen.config_key || "Category template"}</h2>
          {section === "users" && (
            <>
              <label>
                Action
                <select name="action">
                  <option value="status">Change status</option>
                  <option value="grant">Grant role</option>
                  <option value="remove">Remove role</option>
                </select>
              </label>
              <label>
                Account status
                <select name="status" defaultValue={chosen.status}>
                  {["ACTIVE", "SUSPENDED", "DEACTIVATED"].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <label>
                Role name (for role changes)
                <input name="roleName" maxLength={50} />
              </label>
            </>
          )}
          {section === "config" && (
            <label>
              Setting value
              <input
                name="value"
                defaultValue={chosen.config_value}
                maxLength={1000}
              />
            </label>
          )}
          {section === "templates" && (
            <>
              <label>
                Action
                <select name="action">
                  <option value="save">Save template</option>
                  {chosen.id && <option value="delete">Delete template</option>}
                </select>
              </label>
              <label>
                Name
                <input
                  name="name"
                  defaultValue={chosen.name}
                  minLength={2}
                  maxLength={100}
                  required
                />
              </label>
              <label>
                Category names (one per line)
                <textarea
                  name="items"
                  required={!chosen.id}
                  placeholder={
                    chosen.id
                      ? "Leave blank to keep existing categories"
                      : "Groceries"
                  }
                />
              </label>
            </>
          )}
          <Reason />
          <div className="actions">
            <button>Apply change</button>
            <button type="button" onClick={() => setChosen(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}
      {section === "metrics" &&
        query.data &&
        Object.entries({
          "New users in 30 days": query.data.newUsersLast30Days,
          "Expenses in 30 days": query.data.expensesLast30Days,
          "Spending in 30 days": money(
            query.data.volumeLast30DaysBaseMinor,
            base,
          ),
          "Active budgets": query.data.activeBudgets,
          "Active schedules": query.data.activeSchedules,
          ...query.data.usersByStatus,
        }).map(([key, value]) => (
          <div className="entry" key={key}>
            <span>{key}</span>
            <b>{value}</b>
          </div>
        ))}
      {Array.isArray(query.data) &&
        query.data.map((row) => (
          <div className="entry" key={row.id || row.config_key}>
            <div>
              <strong>
                {row.email || row.action || row.config_key || row.name}
              </strong>
              <small>
                {section === "users"
                  ? [row.status, ...row.roles].join(" · ")
                  : section === "audit-logs"
                    ? [row.created_at, row.reason, row.outcome]
                        .filter(Boolean)
                        .join(" · ")
                    : section === "config"
                      ? row.config_value
                      : "Template #" +
                        row.id +
                        " / " +
                        row.itemCount +
                        " categories"}
              </small>
            </div>
            {section !== "audit-logs" && (
              <button onClick={() => setChosen(row)}>Manage</button>
            )}
          </div>
        ))}
      {Array.isArray(query.data) && !query.data.length && (
        <p className="empty">No records.</p>
      )}
      {paged && query.meta?.totalPages > 1 && (
        <div className="pager">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          Page {page}
          <button
            disabled={page >= query.meta.totalPages}
            onClick={() => setPage(page + 1)}
          >
            Next
          </button>
        </div>
      )}
    </>
  );
}
export default function Admin({ user, rates }) {
  const tabs = adminSections(user);
  const [section, setSection] = useState(tabs[0][2]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [revision, setRevision] = useState(0);
  async function run(task) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await task();
      setRevision((v) => v + 1);
      setMessage("Request completed.");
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
          <p className="kicker">OPERATIONS</p>
          <h1>Administration</h1>
        </div>
      </header>
      <section className="panel">
        <div className="actions">
          {tabs.map(([, title, path]) => (
            <button
              className={path === section ? "primary" : ""}
              key={path}
              onClick={() => {
                setSection(path);
                setError("");
                setMessage("");
              }}
            >
              {title}
            </button>
          ))}
        </div>
      </section>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="success">
          {message}
        </p>
      )}
      <fieldset disabled={busy} className="panel admin-content">
        {section === "support" ? (
          <Support run={run} />
        ) : (
          <AdminList
            key={section}
            section={section}
            run={run}
            revision={revision}
            base={rates.base}
          />
        )}
      </fieldset>
    </>
  );
}
