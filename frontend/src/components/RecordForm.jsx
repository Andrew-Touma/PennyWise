import { useState } from "react";
import { Link } from "react-router-dom";
import { api, errorText } from "../config/api";
import { today } from "../config/format";
import FlowDiagram from "./FlowDiagram";

export const names = {
  expenses: "expense",
  budgets: "budget",
  schedules: "schedule",
  categories: "category",
};
export default function RecordForm({
  kind,
  record = {},
  categories,
  rates,
  user,
  onSaved,
  onCancel,
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [requestKey] = useState(() => crypto.randomUUID());
  const edit = Boolean(record.id);
  const expense = kind === "expenses",
    schedule = kind === "schedules",
    budget = kind === "budgets";
  function dateInput(label, name, required = true) {
    return (
      <label>
        {label}
        <input
          type="date"
          name={name}
          required={required}
          defaultValue={record[name]?.slice(0, 10) || (required ? today() : "")}
        />
      </label>
    );
  }
  const [scanNote, setScanNote] = useState("");
  async function scan(event) {
    const form = event.currentTarget.form;
    const file = form.elements.file.files[0];
    if (!file) {
      setError("Choose a receipt image first.");
      return;
    }
    setBusy(true);
    setError("");
    setScanNote("");
    try {
      const upload = new FormData();
      upload.append("file", file);
      const receiptId = (await api.post("/receipts", upload)).data.data.id;

      const scanBody = {
        currency: form.elements.currency?.value || undefined,
        categoryId: Number(form.elements.categoryId?.value) || undefined,
        paymentMethod: form.elements.paymentMethod?.value || undefined,
        description: form.elements.description?.value || undefined,
      };
      const { data } = await api.post(
        "/receipts/" + receiptId + "/scan",
        scanBody,
        { timeout: 180000 },
      );
      const scan = data.data;

      // The expense was saved: close the form and refresh the list
      if (scan.expense) {
        onSaved([]);
        return;
      }

      // Nothing was saved: fill in what was found so the user can save by hand
      if (scan.amount)
        form.elements.amount.value = (Number(scan.amount) / 100).toFixed(2);
      if (scan.expenseDate)
        form.elements.expenseDate.value = scan.expenseDate.slice(0, 10);
      if (scan.merchant && !form.elements.description?.value)
        form.elements.description.value = scan.merchant;
      setScanNote(
        scan.expenseSkipped === "OCR_FAILED"
          ? "The scan could not read the receipt. Enter the details manually."
          : "No total was found. Check the amount and save.",
      );
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function submit(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const body = Object.fromEntries(form);
    setBusy(true);
    setError("");
    try {
      if ("amount" in body) body.amount = Math.round(Number(body.amount) * 100);
      for (const key of ["categoryId", "parentId"])
        if (key in body) body[key] = Number(body[key]) || null;
      if (schedule && !body.endDate) body.endDate = null;
      if (expense) {
        delete body.file;
        if (form.get("file")?.size) {
          const upload = new FormData();
          upload.append("file", form.get("file"));
          body.receiptId = (await api.post("/receipts", upload)).data.data.id;
        }
      }
      if (edit && kind === "categories") body.archived = form.has("archived");
      if (edit && (expense || kind === "categories"))
        body.version = record.version;
      const result = edit
        ? await api.patch("/" + kind + "/" + record.id, body)
        : await api.post(
          "/" + kind,
          body,
          expense ? { headers: { "Idempotency-Key": requestKey } } : {},
        );
      onSaved(result.data.data?.budgetAlerts || []);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  const options = categories
    .filter(
      (c) => !c.archived && c.id !== (kind === "categories" ? record.id : null),
    )
    .map((c) => (
      <option key={c.id} value={c.id}>
        {c.name}
      </option>
    ));
  return (
    <section className="panel">
      <h2>
        {edit ? "Edit" : "New"} {names[kind]}
      </h2>
      <form onSubmit={submit}>
        {expense && !edit && <FlowDiagram />}
        <div className="fields">
          {kind === "categories" ? (
            <>
              <label>
                Name
                <input
                  name="name"
                  maxLength={100}
                  required
                  defaultValue={record.name}
                />
              </label>
              <label>
                Parent category
                <select name="parentId" defaultValue={record.parentId || ""}>
                  <option value="">None</option>
                  {options}
                </select>
              </label>
              {edit && (
                <label>
                  Archived
                  <input
                    type="checkbox"
                    name="archived"
                    defaultChecked={record.archived}
                  />
                </label>
              )}
              <label>
                Color
                <input
                  type="color"
                  name="color"
                  defaultValue={record.color || "#4d7766"}
                />
              </label>
            </>
          ) : (
            <>
              <label>
                Amount{budget ? " (" + rates.base + ")" : ""}
                <input
                  type="number"
                  name="amount"
                  required
                  min=".01"
                  max="100000000"
                  step=".01"
                  placeholder="0.00"
                  defaultValue={edit ? record.amount / 100 : ""}
                />
              </label>
              {!(budget && edit) && (
                <label>
                  Category
                  <select
                    name="categoryId"
                    required={!budget}
                    defaultValue={record.categoryId || ""}
                  >
                    <option value="">
                      {budget ? "All categories" : "Select a category"}
                    </option>
                    {options}
                  </select>
                </label>
              )}
              {(expense || (schedule && !edit)) && (
                <label>
                  Currency
                  <select
                    name="currency"
                    defaultValue={
                      record.currency ||
                      (rates.currencies.includes(user.defaultCurrency)
                        ? user.defaultCurrency
                        : rates.base)
                    }
                  >
                    {rates.currencies.map((code) => (
                      <option key={code}>{code}</option>
                    ))}
                  </select>
                </label>
              )}
              {expense && dateInput("Expense date", "expenseDate")}
              {budget && (
                <>
                  {dateInput("Period start", "periodStart")}
                  {dateInput("Period end", "periodEnd")}
                </>
              )}
              {schedule && (
                <>
                  {!edit && (
                    <>
                      <label>
                        Frequency
                        <select name="frequency">
                          {["MONTHLY", "WEEKLY", "DAILY", "YEARLY"].map((f) => (
                            <option key={f}>{f}</option>
                          ))}
                        </select>
                      </label>
                      {dateInput("Start date", "startDate")}
                    </>
                  )}
                  {dateInput("End date (optional)", "endDate", false)}
                </>
              )}
              {!budget && (
                <>
                  <label>
                    Payment method
                    <input
                      name="paymentMethod"
                      maxLength={50}
                      defaultValue={record.paymentMethod || ""}
                    />
                  </label>
                  <label>
                    Description
                    <input
                      name="description"
                      maxLength={500}
                      defaultValue={record.description || ""}
                    />
                  </label>
                </>
              )}
              {expense && (
                <label>
                  Receipt image (optional)
                  <input
                    name="file"
                    type="file"
                    accept="image/png,image/webp,image/jpeg"
                  />
                </label>
              )}
              {expense && !edit && (
                <div>
                  <button type="button" disabled={busy} onClick={scan}>
                    Scan receipt and save expense
                  </button>
                </div>
              )}
            </>
          )}
        </div>
        {scanNote && (
          <p role="status" className="success">
            {scanNote}
          </p>
        )}
        {(expense || schedule) && !options.length && (
          <p>
            Create a <Link to="/categories">category</Link> before saving.
          </p>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="actions">
          <button className="primary" disabled={busy}>
            {busy ? "Saving…" : "Save " + names[kind]}
          </button>
          <button type="button" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
        </div>
      </form>
    </section>
  );
}
