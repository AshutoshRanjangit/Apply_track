import { useState } from "react";
import { stages, type Application, localDay } from "../../shared/model";
import { Add, Issue, useRead, title, when, zone } from "./lib";
import { stageUrl } from "./DetailTools";
type Card = Pick<
  Application,
  "id" | "company" | "role" | "status" | "nextAction" | "nextActionAt"
>;
function RecordLink({ r }: { r: Card }) {
  return (
    <a
      className="company"
      href={"/applications/" + r.id}
      aria-label={r.company + ", " + r.role}
    >
      {r.company}
    </a>
  );
}
export function Board() {
  const { data, error, reload } = useRead<Card[]>("/views/board", true);
  return (
    <>
      <header>
        <h1>Kanban board</h1>
        <Add />
      </header>
      {error ? (
        <Issue error={error} retry={reload} />
      ) : !data ? (
        <p>Loading board…</p>
      ) : (
        <div className="board">
          {stages.map((s) => {
            const cards = data.filter((r) => r.status === s);
            return (
              <section
                className="panel lane"
                key={s}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const r = data.find(
                    (x) => x.id === e.dataTransfer.getData("application/id"),
                  );
                  if (r && r.status !== s) location.assign(stageUrl(r.id, s));
                }}
              >
                <h2>
                  {title(s)} <small>{cards.length}</small>
                </h2>
                {cards.length === 0 && <p>No applications</p>}
                {cards.map((r) => (
                  <article
                    key={r.id}
                    draggable
                    onDragStart={(e) =>
                      e.dataTransfer.setData("application/id", r.id)
                    }
                  >
                    <RecordLink r={r} />
                    <p>{r.role}</p>
                    {r.nextActionAt && (
                      <small>
                        {r.nextAction} · {when(r.nextActionAt)}
                      </small>
                    )}
                    <label>
                      Move to
                      <select
                        aria-label={"Move " + r.role + " to stage"}
                        value={s}
                        onChange={(e) =>
                          location.assign(stageUrl(r.id, e.target.value))
                        }
                      >
                        {stages.map((v) => (
                          <option key={v} value={v}>
                            {title(v)}
                          </option>
                        ))}
                      </select>
                    </label>
                  </article>
                ))}
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
export function Calendar() {
  const [month, set] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const y = month.getFullYear(),
    m = month.getMonth(),
    end = new Date(y, m + 1, 1),
    label = month.toLocaleDateString(undefined, {
      month: "long",
      year: "numeric",
    }),
    today = localDay(new Date(), zone);
  const key = month.toISOString(),
    path =
      "/views/calendar?" +
      new URLSearchParams({ start: key, end: end.toISOString() });
  return (
    <>
      <header>
        <h1>Action calendar</h1>
        <Add />
      </header>
      <div className="section-top">
        <button
          aria-label="Previous month"
          onClick={() => set(new Date(y, m - 1, 1))}
        >
          ←
        </button>
        <h2>{label}</h2>
        <button aria-label="Next month" onClick={() => set(end)}>
          →
        </button>
      </div>
      <Month key={key} path={path} month={month} today={today} />
    </>
  );
}
function Month({
  path,
  month,
  today,
}: {
  path: string;
  month: Date;
  today: string;
}) {
  const { data, error, reload } = useRead<Card[]>(path, true);
  if (error) return <Issue error={error} retry={reload} />;
  if (!data) return <p>Loading actions…</p>;
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  return (
    <>
      {!data.length && <p>No scheduled actions this month.</p>}
      <div className="calendar">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <b className="weekday" key={d}>
            {d}
          </b>
        ))}
        {Array.from({ length: month.getDay() }, (_, i) => (
          <span key={"blank" + i} className="blank" />
        ))}
        {Array.from({ length: days }, (_, i) => {
          const d = new Date(month.getFullYear(), month.getMonth(), i + 1),
            day = localDay(d, zone),
            items = data.filter(
              (r) => localDay(new Date(r.nextActionAt!), zone) === day,
            );
          return (
            <section
              className={"cal-day " + (!items.length ? "no-events" : "")}
              key={day}
            >
              <time
                dateTime={day}
                aria-current={day === today ? "date" : undefined}
              >
                {d.toLocaleDateString(undefined, {
                  weekday: "short",
                  day: "numeric",
                })}
              </time>
              {items.map((r) => (
                <article key={r.id}>
                  <RecordLink r={r} />
                  <small>
                    {r.role} · {r.nextAction}
                  </small>
                  <small>
                    {new Date(r.nextActionAt!).toLocaleTimeString(undefined, {
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </small>
                </article>
              ))}
            </section>
          );
        })}
      </div>
    </>
  );
}
export function Analytics() {
  const { data, error, reload } = useRead<{ status: string; count: number }[]>(
    "/views/analytics",
    true,
  );
  const max = Math.max(1, ...(data ?? []).map((x) => x.count));
  return (
    <>
      <header>
        <h1>Application analytics</h1>
      </header>
      {error ? (
        <Issue error={error} retry={reload} />
      ) : !data ? (
        <p>Loading counts…</p>
      ) : (
        <section className="panel detail">
          <h2>Applications by current stage</h2>
          <p>{data.reduce((n, s) => n + s.count, 0)} applications in total</p>
          <dl className="distribution">
            {data.map((x) => (
              <div key={x.status}>
                <dt>{title(x.status)}</dt>
                <dd>
                  <span
                    aria-hidden="true"
                    style={{ width: (100 * x.count) / max + "%" }}
                  />
                  <strong>{x.count}</strong>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </>
  );
}
export function Theme() {
  const [theme, set] = useState(
    () => document.documentElement.dataset.theme || "system",
  );
  return (
    <label className="theme">
      Appearance
      <select
        aria-label="Appearance"
        value={theme}
        onChange={(e) => {
          const v = e.target.value;
          set(v);
          document.documentElement.dataset.theme = v;
          try {
            localStorage.setItem("applytrack-theme", v);
          } catch {
            /* Storage can be disabled. */
          }
        }}
      >
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </label>
  );
}
