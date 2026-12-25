/**
 * Staff celebration events share the `jg-action-fx` bus with the customer badge.
 * Only known `{ kind }` payloads may open the staff stage. Image-burst payloads
 * shaped like `{ preset }` must be ignored so a tap effect cannot fake a save.
 */

export const STAFF_ACTION_FX_KINDS = [
  "addToCart",
  "vipStamp",
  "slipOcr",
  "freeReward",
  "posCheckout",
  "shiftClose",
  "lowStock",
  "telegram",
  "expense",
  "vault",
  "boil",
  "orderSent",
  "saved",
] as const;

export type StaffActionFxKind = (typeof STAFF_ACTION_FX_KINDS)[number];

const KIND_SET = new Set<string>(STAFF_ACTION_FX_KINDS);

export function staffActionFxFromDetail(
  detail: unknown,
): { kind: StaffActionFxKind; label?: string } | null {
  if (!detail || typeof detail !== "object") return null;
  const kind = (detail as { kind?: unknown }).kind;
  if (typeof kind !== "string" || !KIND_SET.has(kind)) return null;
  const label = (detail as { label?: unknown }).label;
  return {
    kind: kind as StaffActionFxKind,
    label: typeof label === "string" && label.trim() ? label : undefined,
  };
}
