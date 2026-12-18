import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  NavLink,
  Link,
  Navigate,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  Boxes,
  ClipboardList,
  LogOut,
  Plus,
  TriangleAlert,
} from "lucide-react";
import {
  api,
  Session,
  useAction,
  Load,
  Header,
  Table,
  money,
  Status,
} from "./common";
import { List, Master } from "./records";
import { Editor, Order } from "./orders";
import "./style.css";
function Brand() {
  return (
    <div className="brand">
      <strong>ST</strong> Shree Traders
    </div>
  );
}
function Login({ enter, expired }) {
  const navigate = useNavigate();
  const { busy, run, alert } = useAction();
  return (
    <div className="login">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const body = Object.fromEntries(new FormData(e.target));
          run(async () => {
            const user = await api("login", "POST", body);
            sessionStorage.setItem("session", JSON.stringify(user));
            navigate("/", { replace: true });
            enter(user);
          });
        }}
      >
        <Brand />
        <section>
          <small>Sales & inventory</small>
          <h1>Sign in</h1>
          {expired && <p role="alert">Your session expired. Sign in again.</p>}
          <label>
            Email
            <input name="email" type="email" autoComplete="username" required />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          {alert}
          <button disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
        </section>
      </form>
    </div>
  );
}
function Dashboard() {
  const { role } = React.useContext(Session);
  return (
    <>
      <Header title={role === "Admin" ? "Admin dashboard" : "Sales dashboard"}>
        <Link className="button" to="/orders/new">
          <Plus />
          New order
        </Link>
      </Header>
      <p className="sub">
        Figures cover all Shree Traders orders.{" "}
        {role === "Admin"
          ? "You can delete customers and products and cancel confirmed orders."
          : "You can create and confirm orders. Ask an admin to cancel a confirmed order or delete a customer or product."}
      </p>
      <Load path="dashboard">
        {({ sales, counts, top, low }) => (
          <>
            <section className="overview">
              <div>
                <small>
                  Sales ·{" "}
                  {new Date().toLocaleString("en-IN", {
                    month: "long",
                    year: "numeric",
                    timeZone: "Asia/Kolkata",
                  })}
                </small>
                <b>{money(sales)}</b>
              </div>
              {["Draft", "Confirmed", "Invoiced", "Cancelled"].map((s) => (
                <Link key={s} to={"/orders?status=" + s}>
                  <Status value={s} />
                  <b>{counts[s] || 0}</b>
                </Link>
              ))}
            </section>
            <div className="grid">
              <section>
                <h2>Top products</h2>
                <Table
                  headers={["Product", "Units sold"]}
                  rows={top.map((p) => [p.name, p.quantity])}
                  empty="Confirm an order to see sales here."
                />
              </section>
              <section>
                <h2>
                  <TriangleAlert color="#b66b0c" /> Low stock
                </h2>
                <Table
                  headers={["Product", "In stock", "Reorder at"]}
                  rows={low.map((p) => [
                    <Link to={"/products/" + p._id + "/ledger"}>{p.name}</Link>,
                    p.stock,
                    p.reorder,
                  ])}
                  empty="All products are above reorder level."
                />
              </section>
            </div>
          </>
        )}
      </Load>
    </>
  );
}
const links = [
  ["/", "Dashboard", LayoutDashboard],
  ["/orders", "Sales orders", ClipboardList],
  ["/customers", "Customers", Users],
  ["/products", "Products", Boxes],
];
function App() {
  const [user, set] = useState(() =>
      JSON.parse(sessionStorage.getItem("session")),
    ),
    [expired, mark] = useState(false);
  const { pathname } = useLocation();
  function exit(isExpired) {
    sessionStorage.removeItem("session");
    set(null);
    mark(isExpired);
  }
  useEffect(() => {
    const handler = () => exit(true);
    window.addEventListener("expired", handler);
    return () => window.removeEventListener("expired", handler);
  }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  if (!user || !["Admin", "Sales User"].includes(user.role))
    return <Login enter={set} expired={expired} />;
  return (
    <Session.Provider value={user}>
      <aside>
        <Brand />
        <nav>
          {links.map(([to, label, Icon]) => (
            <NavLink key={to} to={to}>
              <Icon />
              {label}
            </NavLink>
          ))}
        </nav>
        <footer>
          <div>
            {user.role}
            <br />
            <span>{user.email}</span>
          </div>
          <button title="Sign out" onClick={() => exit(false)}>
            <LogOut />
          </button>
        </footer>
      </aside>
      <main>
        <small className="kicker">
          {user.role} &nbsp; / &nbsp; Sales & inventory &nbsp; / &nbsp; Indore
        </small>
        <Routes key={pathname}>
          <Route path="/" element={<Dashboard />} />
          {["customers", "products", "orders"].map((kind) => (
            <Route path={kind} key={kind}>
              <Route index element={<List kind={kind} />} />
              <Route
                path="new"
                element={
                  kind === "orders" ? <Editor /> : <Master kind={kind} />
                }
              />
              <Route
                path=":id/edit"
                element={
                  kind === "orders" ? <Editor /> : <Master kind={kind} />
                }
              />
            </Route>
          ))}
          <Route path="products/:id/ledger" element={<List kind="ledger" />} />
          <Route path="orders/:id" element={<Order />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </Session.Provider>
  );
}
createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
