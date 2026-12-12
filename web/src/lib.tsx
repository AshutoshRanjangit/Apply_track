import { useState, useEffect } from "react";
import { createAuthClient } from "better-auth/react";
import type { Application } from "../../shared/model";
export const auth = createAuthClient();
export const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
export const title = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const date = (s: string) =>
  new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(s.length === 10 ? s + "T12:00" : s));
export const when = (s: string) =>
  new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(s));
export class ApiError extends Error {
  constructor(
    message: string,
    public fields: Record<string, string> = {},
  ) {
    super(message);
  }
}
export async function api<T>(
  path: string,
  method = "GET",
  data?: unknown,
  revision?: string,
): Promise<T> {
  const res = await fetch("/api" + path, {
    method,
    headers: {
      "X-Time-Zone": zone,
      ...(revision ? { "If-Match": revision } : {}),
      ...(data ? { "Content-Type": "application/json" } : {}),
    },
    body: data ? JSON.stringify(data) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });
  if (res.status === 401) {
    location.replace("/login?expired=1");
    throw new Error("Session expired.");
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(
      body.error?.message || "Request failed. Try again.",
      body.error?.fields,
    );
  }
  return res.status === 204 ? (undefined as T) : res.json();
}
export function useRead<T>(path: string, live = false) {
  const [data, set] = useState<T>(),
    [error, setError] = useState(""),
    [version, reload] = useState(0);
  useEffect(() => {
    let current = true;
    setError("");
    api<T>(path)
      .then((v) => {
        if (current) set(v);
      })
      .catch((e) => {
        if (current) setError(e.message);
      });
    return () => {
      current = false;
    };
  }, [path, version]);
  useEffect(() => {
    if (!live) return;
    const refresh = () => {
      if (!document.hidden) reload((v) => v + 1);
    };
    const timer = setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [live]);
  return { data, setData: set, error, reload: () => reload((v) => v + 1) };
}
export function Badge({ stage }: { stage: string }) {
  return (
    <span className={"badge " + stage}>
      <i />
      {title(stage)}
    </span>
  );
}
export function Company({ r }: { r: Application }) {
  return (
    <a
      className="company"
      id={"app-" + r.id}
      href={"/applications/" + r.id}
      aria-label={r.company + ", " + r.role}
      onClick={(e) => {
        if (!e.metaKey && !e.ctrlKey)
          history.replaceState(
            { ...history.state, focusId: "app-" + r.id, y: scrollY },
            "",
          );
      }}
    >
      {r.company}
    </a>
  );
}
export function Issue({ error, retry }: { error: string; retry?: () => void }) {
  return (
    <div role="alert" className="issue">
      {error} {retry && <button onClick={retry}>Retry</button>}
    </div>
  );
}
export function Brand() {
  return (
    <span className="brand">
      <span className="mark" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      ApplyTrack
    </span>
  );
}
export function Sample() {
  return <small className="sample">Sample</small>;
}
export function Add() {
  return (
    <a className="button primary" href="/applications/new">
      <b aria-hidden="true">＋</b> Add application
    </a>
  );
}
export function Install() {
  const [prompt, setPrompt] = useState<any>(null),
    [help, setHelp] = useState(false);
  useEffect(() => {
    const fn = (e: Event) => {
      e.preventDefault();
      setPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", fn);
    return () => window.removeEventListener("beforeinstallprompt", fn);
  }, []);
  return (
    <>
      <button
        onClick={async () => {
          if (prompt) {
            await prompt.prompt();
            setPrompt(null);
          } else setHelp(!help);
        }}
      >
        ↓ Install app
      </button>
      {help && (
        <p className="hint">
          On iPhone, open Safari and choose Share → Add to Home Screen. In
          Chrome or Edge, open the browser menu and choose Install app when
          available.
        </p>
      )}
    </>
  );
}
