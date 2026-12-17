import React, { createContext, useEffect, useState } from "react";
export const Session = createContext(null);
export const money = (n) =>
  Number(n).toLocaleString("en-IN", { style: "currency", currency: "INR" });
export const date = (d) =>
  new Date(d).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
export async function api(path, method = "GET", body) {
  const token = JSON.parse(sessionStorage.getItem("session"))?.token;
  const res = await fetch("/api/" + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + token,
    },
    body: JSON.stringify(body),
  });
  if (res.status === 401 && token && path !== "login")
    window.dispatchEvent(new Event("expired"));
  const json = await res.json().catch(() => null);
  if (!res.ok)
    throw Error(
      json?.message || "Request failed. Check your connection and try again.",
    );
  return json;
}
export function useAction() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function run(fn) {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return { busy, run, alert: error && <p role="alert">{error}</p> };
}
export function Load({ path, children, load = api }) {
  const [result, set] = useState({}),
    [attempt, retry] = useState(0);
  useEffect(() => {
    let live = true;
    set({});
    load(path)
      .then((data) => live && set({ data, path }))
      .catch((e) => live && set({ error: e.message, path }));
    return () => {
      live = false;
    };
  }, [path, attempt]);
  if (result.path !== path) return <p role="status">Loading…</p>;
  if (result.error)
    return (
      <p role="alert">
        {result.error} <button onClick={() => retry(attempt + 1)}>Retry</button>
      </p>
    );
  return children(result.data);
}
export function Table({ headers, rows, empty = "No records found." }) {
  return rows.length ? (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td key={j}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <p className="empty">{empty}</p>
  );
}
export function Header({ title, children }) {
  return (
    <header>
      <h1>{title}</h1>
      <div className="row">{children}</div>
    </header>
  );
}
export function Status({ value }) {
  return <span className={"badge " + value}>{value}</span>;
}
