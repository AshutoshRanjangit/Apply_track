import { useEffect, useState, useRef } from "react";
import {
  stages,
  modes,
  defaults,
  localDay,
  type Application,
  type Dashboard,
  type Fields,
} from "../../shared/model";
import {
  Add,
  Sample,
  Company,
  Issue,
  Badge,
  api,
  useRead,
  date,
  when,
  title,
  zone,
  ApiError,
} from "./lib";
import type { Detail } from "../../shared/details";
import { DetailTools, Progress } from "./DetailTools";
function Loading() {
  return <p role="status">Loading workspace…</p>;
}
function FirstUse({ refresh }: { refresh: () => void }) {
  const [busy, set] = useState(false),
    [error, err] = useState("");
  return (
    <section className="empty">
      <span className="empty-icon" aria-hidden="true">
        ▤
      </span>
      <h2>Track your first application</h2>
      <p>Add a role you’re considering or one you’ve already applied for.</p>
      <div className="actions">
        <Add />
        <button
          disabled={busy}
          onClick={async () => {
            set(true);
            try {
              await api("/demo", "POST");
              refresh();
            } catch (e) {
              err((e as Error).message);
            } finally {
              set(false);
            }
          }}
        >
          {busy ? "Loading…" : "Load sample applications"}
        </button>
      </div>
      {error && <Issue error={error} />}
    </section>
  );
}
function Table({ items }: { items: Application[] }) {
  return (
    <div className="records">
      <div className="table-head">
        <span>Company / Role</span>
        <span>Stage</span>
        <span>Applied</span>
        <span>Next action</span>
      </div>
      {items.map((r) => (
        <article className="record" key={r.id}>
          <div className="identity">
            <span className="avatar" aria-hidden="true">
              {r.company.slice(0, 2).toUpperCase()}
            </span>
            <div>
              <Company r={r} /> {r.sample && <Sample />}
              <small>{r.role}</small>
            </div>
          </div>
          <div>
            <Badge stage={r.status} />
          </div>
          <span className="applied-date">
            {r.appliedOn ? date(r.appliedOn) : "—"}
          </span>
          <div>
            {r.nextAction || "—"}
            {r.nextActionAt && <small>{when(r.nextActionAt)}</small>}
          </div>
        </article>
      ))}
    </div>
  );
}
export function DashboardPage() {
  const { data: d, error, reload } = useRead<Dashboard>("/dashboard", true);
  return (
    <>
      <header>
        <div>
          <p className="eyebrow">Workspace overview</p>
          <h1>Dashboard</h1>
        </div>
        <Add />
      </header>
      {error ? (
        <Issue error={error} retry={reload} />
      ) : !d ? (
        <Loading />
      ) : (
        <>
          <div className="metrics">
            {Object.entries(d.counts).map(([name, n], i) => (
              <section key={name}>
                <span className="metric-icon" aria-hidden="true">
                  {["↗", "◴", "◷", "✧"][i]}
                </span>
                <span>{title(name)}</span>
                <strong>{n}</strong>
              </section>
            ))}
          </div>
          {!d.recent.length ? (
            <FirstUse refresh={reload} />
          ) : (
            <>
              <h2>Next actions</h2>
              <div className="action-grid">
                {(
                  [
                    ["Overdue", d.overdue],
                    ["Next 7 days", d.upcoming],
                  ] as const
                ).map(([label, list]) => (
                  <section className="panel" key={label}>
                    <h3>
                      <i className={label === "Overdue" ? "dot red" : "dot"} />
                      {label}
                      <small>{list.length}</small>
                    </h3>
                    {!list.length && (
                      <p>
                        No actions{" "}
                        {label === "Overdue" ? "overdue" : "due this week"}.
                      </p>
                    )}
                    {list.map((r) => (
                      <div className="task" key={r.id}>
                        <Company r={r} />
                        {r.sample && <Sample />}
                        <div>{r.nextAction}</div>
                        <small>{when(r.nextActionAt!)}</small>
                      </div>
                    ))}
                  </section>
                ))}
              </div>
              <div className="section-top">
                <h2>Recent applications</h2>
                <a href="/applications">View all →</a>
              </div>
              <Table items={d.recent} />
            </>
          )}
        </>
      )}
    </>
  );
}
export function ListPage() {
  const [query, setQuery] = useState(location.search),
    p = new URLSearchParams(query);
  const { data, error, reload } = useRead<{
    items: Application[];
    total: number;
    page: number;
    pageSize: number;
  }>("/applications" + query);
  function change(key: string, value: string) {
    p.delete("page");
    if (value) p.set(key, value);
    else p.delete(key);
    const url = p.size ? "?" + p : "";
    history.replaceState(null, "", "/applications" + url);
    setQuery(url);
  }
  useEffect(() => {
    if (!data) return;
    const state = history.state;
    if (state?.focusId) {
      document.getElementById(state.focusId)?.focus({ preventScroll: true });
      window.scrollTo(0, state.y || 0);
    }
  }, [data]);
  return (
    <>
      <header>
        <div>
          <p className="eyebrow">Workspace</p>
          <h1>Applications</h1>
        </div>
        <div className="actions">
          <a
            className="button"
            download
            href={"/api/applications/export.csv" + query}
          >
            Export CSV
          </a>
          <Add />
        </div>
      </header>
      <section className="filters">
        <label>
          Search
          <input
            type="search"
            placeholder="Company or role"
            maxLength={120}
            value={p.get("q") || ""}
            onChange={(e) => change("q", e.target.value)}
          />
        </label>
        <label>
          Stage
          <select
            value={p.get("status") || ""}
            onChange={(e) => change("status", e.target.value)}
          >
            <option value="">All stages</option>
            {stages.map((s) => (
              <option key={s} value={s}>
                {title(s)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Sort by
          <select
            value={p.get("sort") || "updated_desc"}
            onChange={(e) => change("sort", e.target.value)}
          >
            <option value="updated_desc">Recently updated</option>
            <option value="applied_desc">Date applied</option>
            <option value="action_asc">Next deadline</option>
          </select>
        </label>
        {query && <a href="/applications">Clear filters</a>}
      </section>
      {error ? (
        <Issue error={error} retry={reload} />
      ) : !data ? (
        <Loading />
      ) : (
        <>
          <p>
            {data.total} {data.total === 1 ? "application" : "applications"}
          </p>
          {data.items.length ? (
            <Table items={data.items} />
          ) : query ? (
            <section className="empty">
              <h2>No matching applications</h2>
              <a href="/applications">Clear filters</a>
            </section>
          ) : (
            <FirstUse refresh={reload} />
          )}{" "}
          {data.total > data.pageSize && (
            <div className="pagination">
              <button
                disabled={data.page <= 1}
                onClick={() => change("page", String(data.page - 1))}
              >
                Previous
              </button>{" "}
              Page {data.page} of {Math.ceil(data.total / data.pageSize)}{" "}
              <button
                disabled={data.page * data.pageSize >= data.total}
                onClick={() => change("page", String(data.page + 1))}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </>
  );
}
function back() {
  if (
    document.referrer &&
    new URL(document.referrer).origin === location.origin &&
    ["/dashboard", "/applications", "/board", "/calendar"].includes(
      new URL(document.referrer).pathname,
    )
  )
    history.back();
  else location.assign("/applications");
}
export function Details({ id }: { id: string }) {
  const {
    data: r,
    setData,
    error,
    reload,
  } = useRead<Detail>("/applications/" + id);
  const [busy, set] = useState(false),
    [failure, err] = useState("");
  async function change(method: string, body?: unknown) {
    if (busy) return;
    set(true);
    err("");
    try {
      await api("/applications/" + id, method, body);
      if (method === "DELETE") location.replace("/applications");
      else reload();
    } catch (e) {
      err((e as Error).message);
    } finally {
      set(false);
    }
  }
  return (
    <>
      <button className="back" onClick={back}>
        ← Back to applications
      </button>
      {error ? (
        <Issue error={error} retry={reload} />
      ) : !r ? (
        <Loading />
      ) : (
        <>
          <header>
            <div>
              <p className="eyebrow">
                {r.company} {r.sample && <Sample />}
              </p>
              <h1>{r.role}</h1>
              <p>
                {[
                  r.location,
                  r.workMode !== "unspecified" ? title(r.workMode) : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <Badge stage={r.status} />
              <p>
                {[
                  r.compensationText,
                  r.interestRating ? r.interestRating + " / 5 interest" : null,
                  r.source,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            <a className="button" href={"/applications/" + id + "/edit"}>
              Edit application
            </a>
          </header>
          <section className="panel detail">
            <h2>Next action</h2>
            <p>{r.nextAction || "No action scheduled."}</p>
            {r.nextActionAt && (
              <>
                <p>
                  {when(r.nextActionAt)} · {zone}
                </p>
                <button
                  disabled={busy}
                  onClick={() =>
                    change("PATCH", { nextAction: null, nextActionAt: null })
                  }
                >
                  Mark done
                </button>
              </>
            )}
          </section>
          <Progress r={r} />
          <section className="panel detail">
            <h2>Application details</h2>
            <h3>Notes</h3>
            <p className="notes">{r.notes || "No notes yet."}</p>
            <p>
              Saved on {date(r.createdAt)}
              {r.appliedOn ? " · Applied on " + date(r.appliedOn) : ""}
            </p>
            {r.jobUrl && (
              <a target="_blank" rel="noopener noreferrer" href={r.jobUrl}>
                View original job ↗
              </a>
            )}
          </section>
          <DetailTools r={r} onSaved={setData} />
          <button
            className="danger"
            disabled={busy}
            onClick={() => {
              if (
                confirm(
                  "Delete " +
                    r.company +
                    " — " +
                    r.role +
                    "? This permanently removes this record.",
                )
              )
                void change("DELETE");
            }}
          >
            Delete application
          </button>
          {failure && <Issue error={failure} />}
        </>
      )}
    </>
  );
}
export function EditorPage({ id }: { id?: string }) {
  return id ? <EditExisting id={id} /> : <Editor />;
}
function EditExisting({ id }: { id: string }) {
  const { data, error, reload } = useRead<Application>("/applications/" + id);
  return error ? (
    <Issue error={error} retry={reload} />
  ) : data ? (
    <Editor initial={data} />
  ) : (
    <Loading />
  );
}
function localTime(instant: string | null) {
  if (!instant) return "";
  const d = new Date(instant);
  return (
    localDay(d, zone) +
    "T" +
    String(d.getHours()).padStart(2, "0") +
    ":" +
    String(d.getMinutes()).padStart(2, "0")
  );
}
function Editor({ initial }: { initial?: Application }) {
  const initialValues: Fields = {
    ...defaults,
    company: "",
    role: "",
    ...initial,
  };
  const [f, set] = useState<Fields>(initialValues),
    [time, setTime] = useState(localTime(initialValues.nextActionAt)),
    [msg, err] = useState(""),
    [errors, setErrors] = useState<Record<string, string>>({}),
    [busy, setBusy] = useState(false),
    saving = useRef(false),
    safe = useRef(false);
  const dirty =
      JSON.stringify(f) !== JSON.stringify(initialValues) ||
      time !== localTime(initialValues.nextActionAt),
    today = localDay(new Date(), zone);
  function stage(status: Fields["status"]) {
    const next = { ...f, status };
    if (status === "saved" && f.appliedOn) {
      if (!confirm("Clear the applied date and move this role to Saved?"))
        return;
      next.appliedOn = null;
    }
    if (status !== "saved" && !next.appliedOn) next.appliedOn = today;
    if (["rejected", "withdrawn"].includes(status) && (f.nextAction || time)) {
      if (
        !confirm(
          "Closing this application clears its pending action. Continue?",
        )
      )
        return;
      next.nextAction = null;
      next.nextActionAt = null;
      setTime("");
    }
    set(next);
  }
  useEffect(() => {
    const suggested = new URLSearchParams(location.search).get(
      "stage",
    ) as Fields["status"];
    if (initial && stages.includes(suggested) && suggested !== initial.status)
      stage(suggested);
  }, []);
  useEffect(() => {
    const fn = (e: BeforeUnloadEvent) => {
      if (dirty && !safe.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", fn);
    return () => window.removeEventListener("beforeunload", fn);
  }, [dirty]);
  const dest = initial ? "/applications/" + initial.id : "/applications";
  function cancel() {
    if (!dirty || confirm("Discard unsaved changes?")) {
      safe.current = true;
      location.assign(dest);
    }
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    err("");
    setErrors({});
    try {
      const record = {
        ...f,
        nextActionAt:
          time === localTime(initialValues.nextActionAt)
            ? initialValues.nextActionAt
            : time
              ? new Date(time).toISOString()
              : null,
      };
      const body = Object.fromEntries(
        (
          Object.keys({
            ...defaults,
            company: "",
            role: "",
          }) as (keyof Fields)[]
        )
          .filter((k) => !initial || record[k] !== initial[k])
          .map((k) => [k, record[k]]),
      );
      const r = await api<Application>(
        initial ? dest : "/applications",
        initial ? "PATCH" : "POST",
        body,
      );
      safe.current = true;
      location.replace("/applications/" + r.id);
    } catch (e) {
      const error = e as ApiError;
      err(
        error instanceof ApiError
          ? error.message
          : "Save could not be confirmed. Check your applications in another tab before retrying.",
      );
      setErrors(error.fields || {});
      saving.current = false;
      setBusy(false);
    }
  }
  function field(k: keyof Fields, value: string) {
    set({ ...f, [k]: value || (["company", "role"].includes(k) ? "" : null) });
  }
  function textField(
    k: keyof Fields,
    label: string,
    max: number,
    type = "text",
    required = false,
  ) {
    return (
      <label>
        {label}
        <input
          name={k}
          value={f[k] || ""}
          type={type}
          max={type === "date" ? today : undefined}
          required={required}
          maxLength={max}
          aria-invalid={!!errors[k]}
          onChange={(e) => field(k, e.target.value)}
        />
        {errors[k] && <small className="invalid">{errors[k]}</small>}
      </label>
    );
  }
  return (
    <>
      <button className="back" onClick={cancel}>
        ← {initial ? "Application details" : "Applications"}
      </button>
      <header>
        <h1>{initial ? "Edit application" : "Add application"}</h1>
      </header>
      <form className="editor panel" onSubmit={save}>
        <h2>Role details</h2>
        <div className="form-grid">
          {textField("company", "Company", 120, "text", true)}
          {textField("role", "Role", 160, "text", true)}
          <label>
            Stage
            <select
              value={f.status}
              onChange={(e) => stage(e.target.value as Fields["status"])}
            >
              {stages.map((s) => (
                <option key={s} value={s}>
                  {title(s)}
                </option>
              ))}
            </select>
          </label>
          {f.status !== "saved" &&
            textField("appliedOn", "Applied on", 10, "date", true)}
        </div>
        <details
          open={!!initial || Object.keys(errors).length > 0 || undefined}
        >
          <summary>Location, job link and notes</summary>
          <div className="form-grid">
            {textField("location", "Location", 160)}
            <label>
              Work mode
              <select
                value={f.workMode}
                onChange={(e) => field("workMode", e.target.value)}
              >
                {modes.map((s) => (
                  <option key={s} value={s}>
                    {title(s)}
                  </option>
                ))}
              </select>
            </label>
            {textField("jobUrl", "Original job URL", 2048, "url")}
          </div>
          <label>
            Notes
            <textarea
              value={f.notes || ""}
              maxLength={5000}
              onChange={(e) => field("notes", e.target.value)}
            />
          </label>
        </details>
        {!["rejected", "withdrawn"].includes(f.status) && (
          <fieldset>
            <legend>Next action</legend>
            <div className="form-grid">
              {textField("nextAction", "Task", 160)}
              <label>
                Deadline ({zone})
                <input
                  type="datetime-local"
                  value={time}
                  aria-invalid={!!errors.nextActionAt}
                  onChange={(e) => setTime(e.target.value)}
                />
                {errors.nextActionAt && <small>{errors.nextActionAt}</small>}
              </label>
            </div>
          </fieldset>
        )}
        {msg && <Issue error={msg} />}
        <div className="actions">
          <button disabled={busy} className="primary">
            {busy ? "Saving…" : "Save application"}
          </button>
          <button type="button" onClick={cancel}>
            Cancel
          </button>
        </div>
      </form>
    </>
  );
}
