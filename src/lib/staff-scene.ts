import type { LegacyOwnerView } from "./staff-views.ts";

/** Where on the Pak Nam river a page stands, and what the jaguar does there. */
export type StaffSceneArt = {
  at: "chedi" | "bridge" | "tower";
  jaguar: "ride" | "serve" | "cheer" | "point" | "chill" | "stand";
};

const SCENES: Record<LegacyOwnerView, StaffSceneArt> = {
  dash: { at: "tower", jaguar: "chill" },
  pos: { at: "tower", jaguar: "serve" },
  orders: { at: "bridge", jaguar: "ride" },
  ledger: { at: "chedi", jaguar: "stand" },
  vault: { at: "chedi", jaguar: "chill" },
  shift: { at: "tower", jaguar: "point" },
  stock: { at: "bridge", jaguar: "stand" },
  boil: { at: "chedi", jaguar: "serve" },
  menu: { at: "tower", jaguar: "serve" },
  stamp: { at: "chedi", jaguar: "cheer" },
  perks: { at: "bridge", jaguar: "cheer" },
  freebie: { at: "bridge", jaguar: "cheer" },
  quota: { at: "tower", jaguar: "point" },
  staffbuy: { at: "bridge", jaguar: "serve" },
  logs: { at: "tower", jaguar: "chill" },
  bot: { at: "bridge", jaguar: "point" },
  settings: { at: "tower", jaguar: "stand" },
  media: { at: "chedi", jaguar: "point" },
};

export function staffScene(view: LegacyOwnerView): StaffSceneArt {
  return SCENES[view] ?? SCENES.settings;
}
