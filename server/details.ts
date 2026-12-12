import { rows, type DB } from "./db.ts";
import type { Extras } from "../shared/details.ts";
const names = {
  compensationText: "compensation_text",
  interestRating: "interest_rating",
  source: "source",
  checklist: "checklist",
  contacts: "contacts",
  documents: "documents",
  followUpText: "follow_up_text",
} satisfies Record<keyof Extras, string>;
export const detailProjection =
  ",updated_at::text as revision," +
  Object.entries(names)
    .map(([k, v]) => v + ' as "' + k + '"')
    .join(",");
export async function setExtraFields(
  db: DB,
  user: string,
  id: string,
  patch: Partial<Extras>,
) {
  const keys = Object.keys(patch) as (keyof Extras)[];
  if (!keys.length) return;
  await rows(
    db,
    "update applications set " +
      keys.map((k, i) => names[k] + "=$" + (i + 3)).join(",") +
      " where user_id=$1 and id=$2",
    [
      user,
      id,
      ...keys.map((k) =>
        Array.isArray(patch[k]) ? JSON.stringify(patch[k]) : patch[k],
      ),
    ],
  );
}
export const assessmentExtras: Partial<Extras> = {
  compensationText: "₹40,000/month",
  interestRating: 4,
  source: "Company careers page",
  checklist: ["Review SQL joins", "Practice coding questions"].map((text) => ({
    id: crypto.randomUUID(),
    text,
    done: false,
  })),
};
