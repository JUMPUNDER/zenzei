export const RETURN_STEPS = [
  { id: "documents", label: "Documents", shortLabel: "Docs" },
  { id: "basics", label: "Basics", shortLabel: "Basics" },
  { id: "income", label: "Income", shortLabel: "Income" },
  { id: "review", label: "Review", shortLabel: "Review" },
  { id: "summary", label: "Summary", shortLabel: "Summary" },
] as const;

export type ReturnStep = (typeof RETURN_STEPS)[number]["id"];

export function isReturnStep(value: string): value is ReturnStep {
  return RETURN_STEPS.some((step) => step.id === value);
}
