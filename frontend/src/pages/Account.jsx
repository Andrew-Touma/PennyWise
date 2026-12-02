import { useState } from "react";
import { api, errorText } from "../config/api";
import { today } from "../config/format";
import useQuery from "../config/useQuery";
import State from "../components/State";
import PasswordInput from "../components/PasswordInput";

export default function Account({ user, rates, onLogout }) {
  const [revision, setRevision] = useState(0);
  const requests = useQuery("/support/requests", {}, revision);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [rate, setRate] = useState(null);
  async function run(task) {
    setBusy(true);
    setError("");
    try {
      await task();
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
          <p className="kicker">PREFERENCES</p>
          <h1>Account</h1>
        </div>
      </header>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <section className="panel">
        <h2>{user.email}</h2>
        <p>Default currency · {user.defaultCurrency}</p>
        <button disabled={busy} onClick={() => run(() => onLogout(true))}>
          Sign out on all devices
        </button>
      </section>
      <div className="split">
        <section className="panel">
          <h2>Change password</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const body = Object.fromEntries(new FormData(e.currentTarget));
              run(async () => {
                await api.post("/auth/change-password", body);
                await onLogout(false, true);
              });
            }}
          >
            <div className="field">
              <label htmlFor="currentPassword">Current password</label>
              <PasswordInput
                id="currentPassword"
                name="currentPassword"
                autoComplete="current-password"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="newPassword">New password</label>
              <PasswordInput
                id="newPassword"
                name="newPassword"
                autoComplete="new-password"
                required
                pattern="(?=.*[A-Za-z])(?=.*[0-9]).{10,72}"
              />
              <small>10–72 characters, including a letter and a number.</small>
            </div>
            <button disabled={busy}>Update password</button>
          </form>
        </section>
        <section className="panel">
          <h2>Exchange rate</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const params = Object.fromEntries(new FormData(e.currentTarget));
              setRate(null);
              run(async () =>
                setRate((await api.get("/rates", { params })).data.data),
              );
            }}
          >
            <label>
              Currency
              <select name="currency">
                {rates.currencies.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <label>
              Date
              <input type="date" name="date" defaultValue={today()} required />
            </label>
            <button disabled={busy}>Look up rate</button>
          </form>
          {rate && (
            <p className="success">
              1 {rate.base} = {Number(rate.rate)} {rate.currency} · {rate.date}
            </p>
          )}
        </section>
      </div>
      <section className="panel">
        <h2>Support access requests</h2>
        <State query={requests} />
        {requests.data?.length === 0 && (
          <p className="empty">No access requests.</p>
        )}
        {requests.data?.map((r) => (
          <div className="entry" key={r.id}>
            <div>
              <strong>Expense #{r.expense_id}</strong>
              <small>
                Administrator #{r.admin_id} · {r.status}
              </small>
            </div>
            {r.status === "PENDING" && (
              <div className="actions">
                {["approve", "deny"].map((action) => (
                  <button
                    disabled={busy}
                    key={action}
                    onClick={() =>
                      run(async () => {
                        await api.post(
                          "/support/requests/" + r.id + "/" + action,
                          action === "approve" ? { hours: 24 } : {},
                        );
                        setRevision((n) => n + 1);
                      })
                    }
                  >
                    {action === "approve" ? "Allow for 24 hours" : "Deny"}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </section>
    </>
  );
}
