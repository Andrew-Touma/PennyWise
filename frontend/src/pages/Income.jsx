import { useState } from "react";
import { api, errorText } from "../config/api";
import { money, monthRange, today } from "../config/format";
import useQuery from "../config/useQuery";
import State from "../components/State";
import PlanWizard from "../components/PlanWizard";

export default function Income({ rates, categories, revision, reload })  {
  const [month, setMonth] = useState(today().slice(0, 7));
  const range = monthRange(month);
  const list = useQuery("/incomes", range, revision);
  const [editing, setEditing] = useState(null);
  const [showPlan, setShowPlan] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const total = (list.data || []).reduce((sum, item) => sum + item.convertedAmount, 0);

  async function save(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = {
      source: form.get("source"),
      amount: Math.round(Number(form.get("amount")) * 100),
      currency: form.get("currency"),
      incomeDate: form.get("incomeDate"),
      note: form.get("note") || null,
    };
    setBusy(true);
    setError("");
    try {
      if (editing.id) await api.patch("/incomes/" + editing.id, { ...body, version: editing.version });
      else await api.post("/incomes", body);
      setEditing(null);
      reload();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  async function remove(item) {
    if (!window.confirm("Delete this income?")) return;
    try {
      await api.delete("/incomes/" + item.id);
      reload();
    } catch (e) {
      setError(errorText(e));
    }
  }

  return (
    <>
      <header className="page-head">
        <div>
          <p className="kicker">MONEY IN</p>
          <h1>Income</h1>
        </div>
        <div className="actions">
          <button onClick={() => setShowPlan(!showPlan)}>Plan my budgets</button>
          <button className="primary" onClick={() => setEditing({})}>+ New income</button>
        </div>
      </header>

      <div className="section-head">
        <h2>Income for the month</h2>
        <input
          type="month"
          aria-label="Income month"
          value={month}
          onChange={(e) => e.target.value && setMonth(e.target.value)}
        />
      </div>

      <div className="stats">
        <article className="stat featured">
          <span>Income this month</span>
          <strong>{money(total, rates.base)}</strong>
          <small>In {rates.base}</small>
        </article>
      </div>

      {error && <p role="alert" className="error">{error}</p>}

      {editing && (
        <section className="panel">
          <h2>{editing.id ? "Edit income" : "New income"}</h2>
          <form onSubmit={save} key={editing.id || "new"}>
            <div className="fields">
              <label>
                Source
                <input name="source" maxLength={100} required defaultValue={editing.source || ""} />
              </label>
              <label>
                Amount
                <input
                  name="amount"
                  type="number"
                  min=".01"
                  step=".01"
                  required
                  defaultValue={editing.amount ? editing.amount / 100 : ""}
                />
              </label>
              <label>
                Currency
                <select name="currency" defaultValue={editing.currency || rates.base}>
                  {rates.currencies.map((code) => (
                    <option key={code}>{code}</option>
                  ))}
                </select>
              </label>
              <label>
                Date
                <input
                  name="incomeDate"
                  type="date"
                  required
                  defaultValue={editing.incomeDate?.slice(0, 10) || today()}
                />
              </label>
              <label>
                Note
                <input name="note" maxLength={500} defaultValue={editing.note || ""} />
              </label>
            </div>
            <div className="actions">
              <button className="primary" disabled={busy}>
                {busy ? "Saving…" : "Save income"}
              </button>
              <button type="button" onClick={() => setEditing(null)} disabled={busy}>
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {showPlan && (
                <PlanWizard
          month={month}
          base={rates.base}
          categories={categories}
          reload={reload}
          onClose={() => setShowPlan(false)}
        />
      )}

      <section className="panel">
        <State query={list} />
        {list.data?.map((item) => (
          <div className="entry" key={item.id}>
            <div>
              <strong>{item.source}</strong>
              <small>
                {item.incomeDate.slice(0, 10)}
                {item.note ? " · " + item.note : ""}
              </small>
            </div>
            <b>{money(item.amount, item.currency)}</b>
            <div className="row-actions">
              <button onClick={() => setEditing(item)}>Edit</button>
              <button onClick={() => remove(item)}>Delete</button>
            </div>
          </div>
        ))}
        {list.data && !list.data.length && (
          <p className="empty">No income recorded for this month yet.</p>
        )}
      </section>
    </>
  );
}
