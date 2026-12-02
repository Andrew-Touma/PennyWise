import { useEffect, useState } from "react";
import {
  Link,
  Navigate,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { api, errorText, refresh, setToken } from "./config/api";
import useQuery from "./config/useQuery";
import Brand from "./components/Brand";
import State from "./components/State";
import Auth, { authTitles } from "./pages/Auth";
import Overview from "./pages/Overview";
import Records from "./pages/Records";
import Reports from "./pages/Reports";
import Admin, { adminSections } from "./pages/Admin";
import Account from "./pages/Account";
import Income from "./pages/Income";

const navigation = [
  ["/", "Overview", "▦"],
  ["/expenses", "Expenses", "≡"],
  ["/income", "Income", "＄"],
  ["/budgets", "Budgets", "◴"],
  ["/categories", "Categories", "▤"],
  ["/schedules", "Recurring", "↻"],
  ["/reports", "Reports", "▥"],
  ["/account", "Account", "◎"],
];
function Workspace({ user, onLogout, returnTo }) {
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  const reload = () => setRevision((value) => value + 1);
  const categories = useQuery(
    "/categories",
    { includeArchived: true },
    revision,
  );
  const rates = useQuery("/rates/supported");
  const shared = {
    user,
    categories: categories.data,
    rates: rates.data,
    revision,
    reload,
  };
  return (
    <div className="workspace">
      <aside className="sidebar">
        <Link to="/" aria-label="PennyWise overview">
          <Brand />
        </Link>
        <p className="kicker">WORKSPACE</p>
        <nav>
          {[
            ...navigation,
            ...(adminSections(user).length
              ? [["/admin", "Administration", "⚙"]]
              : []),
          ].map(([path, label, icon]) => (
            <NavLink key={path} to={path} end>
              <span aria-hidden="true">{icon}</span>
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="profile">
          <b>{user.email}</b>
          <button
            onClick={() => onLogout().catch((e) => setError(errorText(e)))}
          >
            Sign out
          </button>
        </div>
      </aside>
      <main className="content">
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <State query={rates} />
        <State query={categories} />
        {(rates.error || categories.error) && (
          <button onClick={() => window.location.reload()}>
            Retry connection
          </button>
        )}
        {rates.data && categories.data && (
          <Routes>
            <Route path="/" element={<Overview {...shared} />} />
            {["expenses", "budgets", "categories", "schedules"].map((kind) => (
              <Route
                key={kind}
                path={"/" + kind}
                element={<Records key={kind} kind={kind} {...shared} />}
              />
            ))}
            {adminSections(user).length > 0 && (
              <Route
                path="/admin"
                element={<Admin user={user} rates={rates.data} />}
              />
            )}
            <Route path="/income" element={<Income {...shared} />} />

            <Route path="/reports" element={<Reports />} />
            <Route
              path="/account"
              element={
                <Account user={user} rates={rates.data} onLogout={onLogout} />
              }
            />
            {Object.keys(authTitles).map((mode) => (
              <Route
                key={mode}
                path={"/" + mode}
                element={<Navigate replace to={returnTo} />}
              />
            ))}
            <Route
              path="*"
              element={
                <section className="panel">
                  <h1>Page not found</h1>
                  <Link to="/">Return to overview</Link>
                </section>
              }
            />
          </Routes>
        )}
      </main>
    </div>
  );
}
export default function App() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const returnTo = location.state?.from || "/";
  useEffect(() => {
    let active = true;
    const end = () => {
      setToken("");
      setUser(null);
    };
    window.addEventListener("session-ended", end);
    refresh()
      .then(() => api.get("/auth/me"))
      .then(({ data }) => {
        if (active) setUser(data.data.user);
      })
      .catch(() => { })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
      window.removeEventListener("session-ended", end);
    };
  }, []);
  async function logout(all = false, alreadyDone = false) {
    if (!alreadyDone) await api.post(all ? "/auth/logout-all" : "/auth/logout");
    setToken("");
    setUser(null);
    navigate("/login", { replace: true });
  }
  if (!ready)
    return (
      <main className="loading">
        <Brand />
        <p>Opening your workspace…</p>
      </main>
    );
  const mode = location.pathname.slice(1);
  if (
    ["verify-email", "reset-password"].includes(mode) ||
    (!user && Object.hasOwn(authTitles, mode))
  ) {
    return (
      <Auth
        mode={mode}
        key={mode + location.search}
        onLogin={(account) => {
          setUser(account);
          navigate(returnTo, { replace: true });
        }}
      />
    );
  }
  if (!user)
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname + location.search }}
      />
    );
  return <Workspace user={user} onLogout={logout} returnTo={returnTo} />;
}
