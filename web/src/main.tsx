import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { auth, Brand, Issue, Install } from "./lib";
import { DashboardPage, ListPage, Details, EditorPage } from "./pages";
import "./style.css";
import "./features.css";
import { Board, Calendar, Analytics, Theme } from "./Views";
function AuthPage({ signup }: { signup: boolean }) {
  const [show, toggle] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const f = new FormData(e.currentTarget),
      email = String(f.get("email")).trim(),
      password = String(f.get("password"));
    setBusy(true);
    setError("");
    try {
      const result = signup
        ? await auth.signUp.email({
            name: email.split("@")[0],
            email,
            password,
          })
        : await auth.signIn.email({ email, password });
      if (result.error)
        throw new Error(result.error.message || "Unable to sign in.");
      location.replace("/dashboard");
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <main className="auth">
      <aside className="auth-intro">
        <Brand />
        <div className="intro-copy">
          <h1>
            Your application
            <br />
            <em>workspace.</em>
          </h1>
          <p>Keep your roles, deadlines and next steps together.</p>
          <div className="illustration" aria-hidden="true">
            <div className="sheet one" />
            <div className="sheet two" />
            <div className="folder">
              <span className="folder-mark">↗</span>
            </div>
          </div>
        </div>
        <small>ApplyTrack / Personal job tracker</small>
      </aside>
      <section className="auth-form">
        <div>
          <h2>{signup ? "Create an account" : "Welcome back"}</h2>
          <p>
            {signup
              ? "Start tracking your applications."
              : "Sign in to your application workspace."}
          </p>
          {location.search.includes("expired") && (
            <p role="status">Your session expired. Please sign in again.</p>
          )}
          <form onSubmit={submit}>
            <label>
              Email address
              <input
                type="email"
                name="email"
                autoComplete="email"
                required
                placeholder="you@example.com"
              />
            </label>
            <label>
              Password
              <span className="password">
                <input
                  aria-label="Password"
                  name="password"
                  type={show ? "text" : "password"}
                  autoComplete={signup ? "new-password" : "current-password"}
                  minLength={signup ? 8 : 1}
                  required
                  placeholder={
                    signup ? "At least 8 characters" : "Enter your password"
                  }
                />
                <button type="button" onClick={() => toggle(!show)}>
                  {show ? "Hide" : "Show"}
                </button>
              </span>
            </label>
            {error && <Issue error={error} />}
            <button className="primary" disabled={busy}>
              {busy ? "Please wait…" : signup ? "Create account" : "Sign in"}{" "}
              <span aria-hidden="true">→</span>
            </button>
          </form>
          <p>
            {signup ? "Already have an account?" : "New to ApplyTrack?"}{" "}
            <a href={signup ? "/login" : "/signup"}>
              {signup ? "Sign in" : "Create an account"}
            </a>
          </p>
        </div>
      </section>
    </main>
  );
}
function App() {
  const { data: session, isPending, error, refetch } = auth.useSession(),
    path = location.pathname;
  const [online, setOnline] = useState(navigator.onLine),
    [logoutError, setLogoutError] = useState("");
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload();
    };
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    window.addEventListener("pageshow", restore);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
      window.removeEventListener("pageshow", restore);
    };
  }, []);
  const isAuth = ["/signup", "/login"].includes(path);
  useEffect(() => {
    if (isPending || error) return;
    if (!session && !isAuth) location.replace("/login");
    else if (session && (isAuth || path === "/"))
      location.replace("/dashboard");
  }, [session, isPending, error, path, isAuth]);
  if (error)
    return (
      <Issue
        error="Unable to check your session. Check your connection."
        retry={refetch}
      />
    );
  if (isPending) return <main className="loading">Opening ApplyTrack…</main>;
  if (!session) return isAuth ? <AuthPage signup={path === "/signup"} /> : null;
  const dash = path === "/dashboard",
    id = path.split("/")[2],
    list = path === "/applications";
  return (
    <div className="shell" key={session.user.id}>
      <aside className="sidebar">
        <Brand />
        <nav>
          <a className={dash ? "selected" : ""} href="/dashboard">
            <span aria-hidden="true">▦</span> Dashboard
          </a>
          <a
            className={path.startsWith("/applications") ? "selected" : ""}
            href="/applications"
          >
            <span aria-hidden="true">▤</span> Applications
          </a>
          {(
            [
              ["/board", "Board"],
              ["/calendar", "Calendar"],
              ["/analytics", "Analytics"],
            ] as const
          ).map(([url, label]) => (
            <a key={url} href={url} className={path === url ? "selected" : ""}>
              {label}
            </a>
          ))}
          <a href="/applications/new">
            <span aria-hidden="true">＋</span> Add application
          </a>
        </nav>
        <div className="account">
          <Theme />
          <Install />
          <span className="email">{session.user.email}</span>
          <button
            onClick={async () => {
              try {
                const r = await auth.signOut();
                if (r.error) throw Error();
                location.replace("/login");
              } catch {
                setLogoutError("Sign-out failed. Try again.");
              }
            }}
          >
            Sign out ↗
          </button>
          {logoutError && <Issue error={logoutError} />}
        </div>
      </aside>
      <main className="workspace">
        {!online && (
          <Issue error="You’re offline. Reconnect to view or save applications." />
        )}
        {dash ? (
          <DashboardPage />
        ) : path === "/board" ? (
          <Board />
        ) : path === "/calendar" ? (
          <Calendar />
        ) : path === "/analytics" ? (
          <Analytics />
        ) : list ? (
          <ListPage />
        ) : path === "/applications/new" ? (
          <EditorPage />
        ) : /^\/applications\/[^/]+\/edit$/.test(path) ? (
          <EditorPage id={id} />
        ) : /^\/applications\/[^/]+$/.test(path) ? (
          <Details id={id} />
        ) : (
          <a href="/dashboard">Go to dashboard</a>
        )}
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker.register("/sw.js").catch(() => {});
