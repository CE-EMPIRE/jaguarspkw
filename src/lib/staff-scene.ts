import type { LegacyOwnerView } from "./staff-views.ts";

/**
 * The place a back-office page stands in. Every page has its own object, light and
 * composition, so a page is recognised before its title is read.
 */
export type StaffSceneArt = {
  /** File name after `obj-` in /brand/scene; the thing the page is about. */
  obj?: string;
  /** File name after `place-` in /brand/scene; the room behind it. */
  place?: string;
  /** RGB triple: the light of the whole page. */
  light: string;
  /** break: rises over the band. crop: too big for it. float: hovers and casts a shadow. room: the place alone. */
  lay: "break" | "crop" | "float" | "room";
  /** An object close to the eye, out of focus. */
  front?: string;
};

const SCENES: Record<LegacyOwnerView, StaffSceneArt> = {
  dash: { light: "166 255 0", lay: "room" },
  pos: { obj: "bar", light: "16 160 90", lay: "break" },
  orders: { obj: "rider", place: "bridge", light: "37 99 235", lay: "break" },
  ledger: { obj: "cash", place: "swirl", light: "40 140 70", lay: "float" },
  vault: { place: "vault", light: "196 134 10", lay: "room" },
  shift: { obj: "drawer", place: "river", light: "88 70 210", lay: "float" },
  stock: { obj: "crate", place: "coldroom", light: "14 130 180", lay: "break" },
  boil: { obj: "still", light: "190 84 24", lay: "break" },
  menu: { place: "glass", light: "10 130 84", lay: "room" },
  stamp: { place: "membercard", light: "120 60 220", lay: "room" },
  perks: { obj: "gift", light: "190 36 92", lay: "break" },
  freebie: { obj: "chest", light: "200 70 60", lay: "float" },
  quota: { obj: "shield", light: "70 96 130", lay: "break" },
  staffbuy: { obj: "cooler", light: "14 128 120", lay: "break" },
  logs: { obj: "folder", light: "40 84 170", lay: "float" },
  bot: { obj: "chat", light: "0 128 190", lay: "float" },
  settings: { obj: "gear", light: "92 110 134", lay: "crop" },
  media: { place: "stage", light: "20 120 90", lay: "room" },
};

export function staffScene(view: LegacyOwnerView): StaffSceneArt {
  return SCENES[view] ?? SCENES.settings;
}
