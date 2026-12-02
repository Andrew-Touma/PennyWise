import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Brand from "../components/Brand";
import { api, errorText, setToken } from "../config/api";
import PasswordInput from "../components/PasswordInput";

export const authTitles = {
  login: "Welcome back",
  register: "Create an account",
  "verify-email": "Verify your email",
  "resend-verification": "Resend verification",
  "forgot-password": "Forgot password?",
  "reset-password": "Choose a new password",
};
const actions = {
  login: "Sign in",
  register: "Create account",
  "verify-email": "Verify email",
  "resend-verification": "Send verification link",
  "forgot-password": "Send reset link",
  "reset-password": "Reset password",
};
function Cover() {
  return (
    <aside className="cover">
      <Brand />
      <div className="cover-body">
        <p className="kicker">PERSONAL FINANCE</p>
        <h1>
          Your spending,
          <br />
          <em>in focus.</em>
        </h1>
        <p>Expenses, budgets, and reports in one place.</p>
        <div className="art" aria-hidden="true">
          <div className="orbit" />
          <div className="receipt back" />
          <div className="receipt">
            <div className="receipt-top">
              PennyWise <span>✳</span>
            </div>
            <small>MONTHLY STATEMENT</small>
            <div className="mini-chart">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => (
                <i key={i} />
              ))}
            </div>
            <div className="receipt-foot">
              EXPENSE SUMMARY <b>✓</b>
            </div>
          </div>
        </div>
      </div>
      <div className="cover-foot">
        PennyWise &nbsp;/&nbsp; Personal expense workspace
      </div>
    </aside>
  );
}
export default function Auth({ mode, onLogin }) {
  const [params] = useSearchParams();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const needsToken = ["verify-email", "reset-password"].includes(mode);
  const needsPassword = ["login", "register", "reset-password"].includes(mode);
  async function submit(event) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const { data } = await api.post("/auth/" + mode, body);
      if (mode === "login") {
        setToken(data.data.accessToken);
        onLogin(data.data.user);
      } else setMessage(data.data.message);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth">
      <Cover />
      <section className="auth-pane">
        <div className="auth-card">
          <p className="kicker">ACCOUNT ACCESS</p>
          <h2>{authTitles[mode]}</h2>
          <p className="muted">
            {mode === "login"
              ? "Sign in to your expense workspace."
              : mode === "register"
                ? "Start tracking your expenses with PennyWise."
                : needsToken
                  ? "Use the token from your email link."
                  : "Enter the email address for your account."}
          </p>
          <form onSubmit={submit}>
            {needsToken ? (
              <label>
                Email token
                <input
                  name="token"
                  required
                  pattern="[0-9a-fA-F]{64}"
                  defaultValue={params.get("token") || ""}
                />
              </label>
            ) : (
              <label>
                Email address
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  required
                />
              </label>
            )}
            {mode === "register" && (
              <label>
                Default currency
                <input
                  name="defaultCurrency"
                  defaultValue="USD"
                  pattern="[A-Za-z]{3}"
                  maxLength={3}
                  required
                />
              </label>
            )}
            {needsPassword && (
              <div className="field">
                <label htmlFor="password">Password</label>
                <PasswordInput
                  id="password"
                  name="password"
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  required
                  maxLength={72}
                  minLength={mode === "login" ? 1 : 10}
                  pattern={
                    mode === "login"
                      ? undefined
                      : "(?=.*[A-Za-z])(?=.*[0-9]).{10,72}"
                  }
                />
                {mode !== "login" && (
                  <small>
                    10–72 characters, including a letter and a number.
                  </small>
                )}
              </div>
            )}
            {mode === "login" && (
              <Link className="forgot" to="/forgot-password">
                Forgot password?
              </Link>
            )}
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
            <button className="primary wide" disabled={busy}>
              {busy ? "Please wait…" : actions[mode]}
            </button>
          </form>
          <div className="auth-links">
            {mode === "login" ? (
              <>
                New to PennyWise? <Link to="/register">Create an account</Link>
              </>
            ) : (
              <Link to="/login">Back to sign in</Link>
            )}
          </div>
          {["login", "register"].includes(mode) && (
            <Link className="secondary-link" to="/resend-verification">
              Resend verification email
            </Link>
          )}
        </div>
      </section>
    </main>
  );
}
