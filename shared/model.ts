import { z } from "zod";
export const stages = [
  "saved",
  "applied",
  "assessment",
  "interview",
  "offer",
  "rejected",
  "withdrawn",
] as const;
export const modes = ["unspecified", "remote", "hybrid", "onsite"] as const;
const optionalText = (n: number) => z.string().trim().min(1).max(n).nullable();
export const editable = z.strictObject({
  company: z.string().trim().min(1).max(120),
  role: z.string().trim().min(1).max(160),
  status: z.enum(stages),
  appliedOn: z.iso.date().nullable(),
  workMode: z.enum(modes),
  location: optionalText(160),
  notes: optionalText(5000),
  jobUrl: z
    .url({ protocol: /^https?$/ })
    .max(2048)
    .nullable(),
  nextAction: optionalText(160),
  nextActionAt: z.iso.datetime({ offset: true }).nullable(),
});
export const defaults = {
  status: "saved",
  workMode: "unspecified",
  appliedOn: null,
  jobUrl: null,
  nextAction: null,
  nextActionAt: null,
  location: null,
  notes: null,
} as const;
export type Fields = z.infer<typeof editable>;
export type Application = Fields & {
  id: string;
  createdAt: string;
  updatedAt: string;
  sample: boolean;
};
export type Dashboard = {
  counts: {
    submitted: number;
    active: number;
    interviews: number;
    offers: number;
  };
  overdue: Application[];
  upcoming: Application[];
  recent: Application[];
  serverTime: string;
};
export function localDay(date: Date, zone: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}
export function validateRecord(value: unknown, day: string) {
  return editable
    .superRefine((r, c) => {
      const issue = (field: keyof Fields, message: string) =>
        c.addIssue({ code: "custom", path: [field], message });
      if (r.status === "saved" && r.appliedOn)
        issue("appliedOn", "Clear the applied date for a saved role.");
      if (r.status !== "saved" && !r.appliedOn)
        issue("appliedOn", "Enter the date you applied.");
      if (r.appliedOn && r.appliedOn > day)
        issue("appliedOn", "Choose today or an earlier date.");
      if (Boolean(r.nextAction) !== Boolean(r.nextActionAt))
        issue(
          r.nextAction ? "nextActionAt" : "nextAction",
          "Enter both the task and its deadline.",
        );
      if (["rejected", "withdrawn"].includes(r.status) && r.nextAction)
        issue(
          "nextAction",
          "Closed applications cannot have a pending action.",
        );
    })
    .parse(value);
}
