import { z } from "zod";
import type { Application, Fields } from "./model.ts";
const text = (n: number) => z.string().trim().min(1).max(n);
function collection<T extends z.ZodType<{ id: string }>>(item: T) {
  return z
    .array(item)
    .max(50)
    .refine(
      (items) => new Set(items.map((i) => i.id)).size === items.length,
      "Duplicate item ID.",
    );
}
export const extras = z.strictObject({
  compensationText: text(100).nullable(),
  interestRating: z.number().int().min(1).max(5).nullable(),
  source: text(100).nullable(),
  checklist: collection(
    z.strictObject({ id: z.uuid(), text: text(240), done: z.boolean() }),
  ),
  contacts: collection(
    z.strictObject({
      id: z.uuid(),
      name: text(120),
      email: z.email().max(254),
    }),
  ),
  documents: collection(
    z.strictObject({
      id: z.uuid(),
      label: text(120),
      url: z.url({ protocol: /^https?$/ }).max(2048),
    }),
  ),
  followUpText: text(5000).nullable(),
});
export type Extras = z.infer<typeof extras>;
export type Detail = Application &
  Extras & {
    revision: string;
    history: {
      previous: Fields["status"];
      current: Fields["status"];
      at: string;
    }[];
  };
