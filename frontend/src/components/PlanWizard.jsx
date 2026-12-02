import { useState } from "react";
import { api, errorText } from "../config/api";
import { money } from "../config/format";

const priorities = [
  ["SAVINGS", "Build savings as fast as possible"],
  ["BALANCED", "Balance savings and spending"],
  ["LIFESTYLE", "Enjoy most of my income now"],
];

const strategies = [
  ["PRIORITY", "Priority plan", "Savings based on what matters most to you"],
  ["RULE_50_30_20", "50 / 30 / 20 rule", "50% needs, 30% wants, 20% savings"],
  ["CUSTOM", "Custom percentages", "You choose the savings and debt shares"],
];

const groupLabel = { NEED: "Needs", WANT: "Wants", ALL: "Spending" };

export default function PlanWizard({ month, base, categories, reload, onClose }) {
  const [step, setStep] = useState(1);
  const [answers, setAnswers] = useState({
    strategy: "PRIORITY",
    priority: "BALANCED",
    customSavingsPercent: 20,
    customDebtPercent: 10,
    hasDebt: false,
    hasEmergencyFund: false,
    incomeType: "FIXED",
    fixedBills: "",
    goalAmount: "",
    goalMonths: "",
    categoryTypes: {},
  });
  const [plan, setPlan] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const set = (patch) => setAnswers((current) => ({ ...current, ...patch }));
  const activeCategories = (categories || []).filter((c) => !c.archived);
  const next = () => setStep((n) => Math.min(4, n + 1));
  const back = () => setStep((n) => Math.max(1, n - 1));

  async function suggest() {
    setBusy(true);
    setError("");
    try {
      const body = {
        month,
        strategy: answers.strategy,
        priority: answers.priority,
        customSavingsPercent: Number(answers.customSavingsPercent),
        customDebtPercent: Number(answers.customDebtPercent),
        hasDebt: answers.hasDebt,
        hasEmergencyFund: answers.hasEmergencyFund,
        incomeType: answers.incomeType,
        fixedBills: Math.round(Number(answers.fixedBills || 0) * 100),
        savingsGoal:
          answers.goalAmount && answers.goalMonths
            ? {
                amount: Math.round(Number(answers.goalAmount) * 100),
                months: Number(answers.goalMonths),
              }
            : null,
        categoryTypes: Object.fromEntries(
          activeCategories.map((c) => [String(c.id), answers.categoryTypes[c.id] || "WANT"]),
        ),
      };
      const { data } = await api.post("/plan/suggest", body);
      setPlan(data.data);
      setStep(4);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  async function apply() {
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post("/plan/apply", {
        month,
        allocations: plan.suggestions.map((s) => ({ categoryId: s.categoryId, amount: s.amount })),
      });
      reload();
      if (data.data.skipped.length) {
        setNotice(
          data.data.skipped.length + " categories already had a budget for this month and were skipped.",
        );
      } else {
        onClose();
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel plan">
      <div className="panel-head">
        <h2>Plan my budgets</h2>
        <button onClick={onClose}>Close</button>
      </div>
      <p className="kicker">STEP {step} OF 4</p>

      {step === 1 && (
        <fieldset>
          <legend>Choose a plan</legend>
          {strategies.map(([value, title, text]) => (
            <label key={value} className="choice">
              <input
                type="radio"
                name="strategy"
                checked={answers.strategy === value}
                onChange={() => set({ strategy: value })}
              />
              <span>
                <strong>{title}</strong>
                <br />
                <small>{text}</small>
              </span>
            </label>
          ))}
          <div className="actions">
            <button className="primary" onClick={next}>Next</button>
          </div>
        </fieldset>
      )}

      {step === 2 && (
        <fieldset>
          {answers.strategy === "PRIORITY" && (
            <>
              <legend>What matters most this month?</legend>
              {priorities.map(([value, text]) => (
                <label key={value} className="choice">
                  <input
                    type="radio"
                    name="priority"
                    checked={answers.priority === value}
                    onChange={() => set({ priority: value })}
                  />
                  {text}
                </label>
              ))}
            </>
          )}

          {answers.strategy === "CUSTOM" && (
            <>
              <legend>Your percentages of income</legend>
              <label>
                Savings (%)
                <input
                  type="number"
                  min="0"
                  max="60"
                  value={answers.customSavingsPercent}
                  onChange={(e) => set({ customSavingsPercent: e.target.value })}
                />
              </label>
              <label>
                Debt repayment (%, used only if you have debt)
                <input
                  type="number"
                  min="0"
                  max="40"
                  value={answers.customDebtPercent}
                  onChange={(e) => set({ customDebtPercent: e.target.value })}
                />
              </label>
            </>
          )}

          {answers.strategy === "RULE_50_30_20" && (
            <>
              <legend>Mark each category as a need or a want</legend>
              {activeCategories.length ? (
                activeCategories.map((c) => (
                  <label key={c.id} className="choice">
                    <input
                      type="checkbox"
                      checked={(answers.categoryTypes[c.id] || "WANT") === "NEED"}
                      onChange={(e) =>
                        set({
                          categoryTypes: {
                            ...answers.categoryTypes,
                            [c.id]: e.target.checked ? "NEED" : "WANT",
                          },
                        })
                      }
                    />
                    {c.name} is a need (unchecked = want)
                  </label>
                ))
              ) : (
                <p className="empty">Create some categories first.</p>
              )}
            </>
          )}

          <div className="actions">
            <button onClick={back}>Back</button>
            <button className="primary" onClick={next}>Next</button>
          </div>
        </fieldset>
      )}

      {step === 3 && (
        <fieldset>
          <legend>A few quick questions</legend>
          <label>
            Is your income fixed or does it vary?
            <select value={answers.incomeType} onChange={(e) => set({ incomeType: e.target.value })}>
              <option value="FIXED">Fixed (salary)</option>
              <option value="VARIABLE">Varies from month to month</option>
            </select>
          </label>
          <label className="choice">
            <input
              type="checkbox"
              checked={answers.hasDebt}
              onChange={(e) => set({ hasDebt: e.target.checked })}
            />
            I am repaying debt
          </label>
          <label className="choice">
            <input
              type="checkbox"
              checked={answers.hasEmergencyFund}
              onChange={(e) => set({ hasEmergencyFund: e.target.checked })}
            />
            I already have an emergency fund
          </label>
          <label>
            Fixed monthly bills (rent, subscriptions), optional
            <input
              type="number"
              min="0"
              step=".01"
              value={answers.fixedBills}
              onChange={(e) => set({ fixedBills: e.target.value })}
            />
          </label>
          <label>
            Savings goal amount, optional
            <input
              type="number"
              min="0"
              step=".01"
              value={answers.goalAmount}
              onChange={(e) => set({ goalAmount: e.target.value })}
            />
          </label>
          <label>
            Reach it in how many months?
            <input
              type="number"
              min="1"
              max="120"
              value={answers.goalMonths}
              onChange={(e) => set({ goalMonths: e.target.value })}
            />
          </label>

          {error && <p role="alert" className="error">{error}</p>}
          <div className="actions">
            <button onClick={back}>Back</button>
            <button className="primary" disabled={busy} onClick={suggest}>
              {busy ? "Working…" : "Show my plan"}
            </button>
          </div>
        </fieldset>
      )}

      {step === 4 && plan && (
        <>
          <div className="stats">
            <article className="stat">
              <span>Income</span>
              <strong>{money(plan.income, base)}</strong>
            </article>
            <article className="stat">
              <span>Bills</span>
              <strong>{money(plan.buckets.bills, base)}</strong>
            </article>
            <article className="stat">
              <span>Savings and debt</span>
              <strong>{money(plan.buckets.savings + plan.buckets.debt, base)}</strong>
            </article>
            <article className="stat featured">
              <span>To spend</span>
              <strong>{money(plan.buckets.spendable, base)}</strong>
            </article>
          </div>

          {plan.notes.map((text) => (
            <p key={text} className="empty">{text}</p>
          ))}

          {plan.suggestions.map((s) => (
            <div className="breakdown" key={`${s.group}-${s.categoryId}`}>
              <div>
                <span>
                  {s.name}
                  {plan.strategy === "RULE_50_30_20" && <small> · {groupLabel[s.group]}</small>}
                </span>
                <b>{money(s.amount, base)}</b>
              </div>
              <progress value={s.sharePercent} max="100" aria-label={s.name} />
              <small>{s.sharePercent}% of your past spending</small>
            </div>
          ))}

          {error && <p role="alert" className="error">{error}</p>}
          {notice && <p role="status" className="success">{notice}</p>}

          <div className="actions">
            <button onClick={() => setStep(3)}>Change answers</button>
            <button className="primary" disabled={busy || !plan.suggestions.length} onClick={apply}>
              {busy ? "Applying…" : "Apply budgets"}
            </button>
          </div>
        </>
      )}
    </section>
  );
}