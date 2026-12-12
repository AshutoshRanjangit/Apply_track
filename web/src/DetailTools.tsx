import { useState, type FormEvent } from "react";
import { localDay, stages, type Fields } from "../../shared/model";
import type { Detail, Extras } from "../../shared/details";
import { api, Issue, title, zone, when, ApiError } from "./lib";
export function stageUrl(id: string, stage: string) {
  return "/applications/" + id + "/edit?stage=" + stage;
}
export function Progress({ r }: { r: Detail }) {
  return (
    <section className="panel detail">
      <h2>Application stage</h2>
      <div className="stagebar">
        {stages.slice(0, 5).map((s) => (
          <a
            key={s}
            className={"button " + (r.status === s ? "primary" : "")}
            aria-current={r.status === s ? "step" : undefined}
            href={stageUrl(r.id, s)}
          >
            {title(s)}
          </a>
        ))}
      </div>
      <label className="mobile-stage">
        Stage
        <select
          aria-label="Stage"
          value={r.status}
          onChange={(e) => location.assign(stageUrl(r.id, e.target.value))}
        >
          {stages
            .filter(
              (s) => !["withdrawn", "rejected"].includes(s) || s === r.status,
            )
            .map((s) => (
              <option key={s} value={s}>
                {title(s)}
              </option>
            ))}
        </select>
      </label>
      <details>
        <summary>Close application</summary>
        <div className="actions">
          {["rejected", "withdrawn"].map((s) => (
            <a key={s} className="button" href={stageUrl(r.id, s)}>
              {title(s)}
            </a>
          ))}
        </div>
      </details>
    </section>
  );
}
type Save = (patch: Partial<Extras & Fields>) => Promise<boolean>;
function Guidance({ r, save }: { r: Detail; save: Save }) {
  const tasks: Record<string, string> = {
    saved: "Review application deadline",
    applied: "Follow up on application",
    assessment: "Submit coding test",
    interview: "Prepare interview questions",
    offer: "Review offer deadline",
  };
  const task = tasks[r.status];
  if (!task) return null;
  const day = new Date(
    (r.status === "applied" ? r.appliedOn : localDay(new Date(), zone)) +
      "T12:00",
  );
  day.setDate(day.getDate() + (r.status === "applied" ? 7 : 1));
  return (
    <details className="panel detail">
      <summary>Suggested next action</summary>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          if (
            r.nextAction &&
            !confirm("Replace the existing task “" + r.nextAction + "”?")
          )
            return;
          await save({
            nextAction: String(f.get("task")),
            nextActionAt: new Date(String(f.get("at"))).toISOString(),
          });
        }}
      >
        <label>
          Suggested task
          <input name="task" defaultValue={task} required maxLength={160} />
        </label>
        <label>
          Suggested deadline ({zone})
          <input
            type="datetime-local"
            name="at"
            required
            defaultValue={localDay(day, zone) + "T18:00"}
          />
        </label>
        <button>Schedule action</button>
      </form>
    </details>
  );
}
export function DetailTools({
  r,
  onSaved,
}: {
  r: Detail;
  onSaved: (r: Detail) => void;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [copied, setCopied] = useState(false);
  const [follow, setFollow] = useState(
    r.followUpText ??
      "Hello, I’m following up on my application for " +
        r.role +
        " at " +
        r.company +
        ". I would appreciate any update on the next steps.",
  );
  async function save(patch: Partial<Extras & Fields>) {
    if (busy) return false;
    setBusy(true);
    setError("");
    try {
      const updated = await api<Detail>(
        "/applications/" + r.id,
        "PATCH",
        patch,
        r.revision,
      );
      onSaved(updated);
      return true;
    } catch (e) {
      const err = e as ApiError;
      setError(Object.values(err.fields ?? {}).join(" ") || err.message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function append(
    e: FormEvent<HTMLFormElement>,
    kind: "contacts" | "documents" | "checklist",
  ) {
    e.preventDefault();
    const form = e.currentTarget,
      fields = new FormData(form),
      value = (k: string) => String(fields.get(k)).trim(),
      id = crypto.randomUUID();
    const patch =
      kind === "contacts"
        ? {
            contacts: [
              ...r.contacts,
              { id, name: value("name"), email: value("email") },
            ],
          }
        : kind === "documents"
          ? {
              documents: [
                ...r.documents,
                { id, label: value("label"), url: value("url") },
              ],
            }
          : {
              checklist: [
                ...r.checklist,
                { id, text: value("task"), done: false },
              ],
            };
    if (await save(patch)) form.reset();
  }
  return (
    <fieldset className="tools" disabled={busy}>
      {error && <Issue error={error} />}
      <Guidance r={r} save={save} />
      <section className="panel detail">
        <h2>Opportunity details</h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            await save({
              compensationText: String(f.get("pay")).trim() || null,
              source: String(f.get("source")).trim() || null,
              interestRating: Number(f.get("rating")) || null,
            });
          }}
        >
          <div className="form-grid">
            <label>
              Compensation
              <input
                name="pay"
                maxLength={100}
                defaultValue={r.compensationText ?? ""}
              />
            </label>
            <label>
              Interest rating
              <select name="rating" defaultValue={r.interestRating ?? ""}>
                <option value="">Unrated</option>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n} / 5
                  </option>
                ))}
              </select>
            </label>
            <label>
              Source
              <input
                name="source"
                maxLength={100}
                defaultValue={r.source ?? ""}
              />
            </label>
          </div>
          <button>Save opportunity details</button>
        </form>
      </section>
      <section className="panel detail">
        <h2>Preparation checklist</h2>
        <p>
          {r.checklist.length
            ? r.checklist.filter((x) => x.done).length +
              " / " +
              r.checklist.length +
              " complete"
            : "Add your first task"}
        </p>
        {r.checklist.map((x) => (
          <div className="item" key={x.id}>
            <label className="check">
              <input
                type="checkbox"
                checked={x.done}
                onChange={() =>
                  save({
                    checklist: r.checklist.map((v) =>
                      v.id === x.id ? { ...v, done: !v.done } : v,
                    ),
                  })
                }
              />
              {x.text}
            </label>
            <button
              aria-label={"Remove " + x.text}
              onClick={() =>
                save({ checklist: r.checklist.filter((v) => v.id !== x.id) })
              }
            >
              Remove
            </button>
          </div>
        ))}
        <form onSubmit={(e) => append(e, "checklist")}>
          <label>
            Preparation task
            <input name="task" maxLength={240} required />
          </label>
          <button>Add task</button>
        </form>
      </section>
      <section className="panel detail">
        <h2>Recruiter contacts</h2>
        {r.contacts.map((x) => (
          <div className="item" key={x.id}>
            <span>
              {x.name} · {x.email}
            </span>
            <button
              aria-label={"Remove " + x.name}
              onClick={() =>
                save({ contacts: r.contacts.filter((v) => x.id !== v.id) })
              }
            >
              Remove
            </button>
          </div>
        ))}
        <form onSubmit={(e) => append(e, "contacts")}>
          <div className="form-grid">
            <label>
              Recruiter name
              <input name="name" required maxLength={120} />
            </label>
            <label>
              Recruiter email
              <input name="email" type="email" required maxLength={254} />
            </label>
          </div>
          <button>Add contact</button>
        </form>
      </section>
      <section className="panel detail">
        <h2>Document links</h2>
        {r.documents.map((x) => (
          <div className="item" key={x.id}>
            <a href={x.url} target="_blank" rel="noopener noreferrer">
              {x.label} ↗
            </a>
            <button
              aria-label={"Remove " + x.label}
              onClick={() =>
                save({ documents: r.documents.filter((v) => x.id !== v.id) })
              }
            >
              Remove
            </button>
          </div>
        ))}
        <form onSubmit={(e) => append(e, "documents")}>
          <div className="form-grid">
            <label>
              Document label
              <input name="label" required maxLength={120} />
            </label>
            <label>
              Document URL
              <input name="url" type="url" required maxLength={2048} />
            </label>
          </div>
          <button>Add document</button>
        </form>
      </section>
      <section className="panel detail">
        <h2>Follow-up message</h2>
        <label>
          Message
          <textarea
            value={follow}
            maxLength={5000}
            onChange={(e) => {
              setFollow(e.target.value);
              setCopied(false);
            }}
          />
        </label>
        <div className="actions">
          <button onClick={() => save({ followUpText: follow.trim() || null })}>
            Save message
          </button>
          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(follow);
                setCopied(true);
              } catch {
                setError(
                  "Select the message and copy it using your device controls.",
                );
              }
            }}
          >
            {copied ? "Copied" : "Copy message"}
          </button>
        </div>
      </section>
      <section className="panel detail">
        <h2>Stage history</h2>
        {r.history.length ? (
          r.history.map((h, i) => (
            <p key={i}>
              {title(h.previous)} → {title(h.current)} · {when(h.at)}
            </p>
          ))
        ) : (
          <p>No stage changes recorded yet.</p>
        )}
      </section>
    </fieldset>
  );
}
