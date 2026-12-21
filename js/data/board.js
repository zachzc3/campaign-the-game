// 96-tile perimeter board layout: 4 corners + 92 edge tiles (23 per side)
// Contains: 4 corners + all 78 properties + 5 Leaks + 5 October Surprises + 4 Special Abilities

import { PROPERTIES, PROPERTY_MAP } from "./properties.js";

function propTile(id) {
  const prop = PROPERTY_MAP[id];
  if (!prop) throw new Error(`Unknown property ID: ${id}`);
  return { type: "property", propertyId: id, label: prop.shortName, fullName: prop.name };
}

const leakTile = (n) => ({ type: "leak", label: "LEAK", fullName: `Wikileak #${n}` });
const octTile = (n) => ({ type: "october", label: "OCT", fullName: `October Surprise #${n}` });
const specTile = (n) => ({ type: "special", label: "SPEC", fullName: `Special Ability #${n}` });

// Clockwise starting at index 0 (bottom-right corner: FEC Quarter)
export const BOARD_TILES = [
  // Corner 0 — Start / Income
  { type: "corner", corner: "fec", label: "FEC QTR", fullName: "FEC Quarter (Start — Collect Income)" },

  // Bottom side (indices 1..23): Pacific, Dakota, Northern, Canada, Potomac, Delaware
  propTile("ak_gov"),
  propTile("hi_gov"),
  leakTile(1),
  propTile("nd_gov"),
  propTile("sd_gov"),
  octTile(1),
  propTile("wy_gov"),
  propTile("mt_gov"),
  propTile("id_gov"),
  specTile(1),
  propTile("vt_gov"),
  propTile("nh_gov"),
  propTile("me_gov"),
  leakTile(2),
  propTile("dc_mayor"),
  propTile("md_gov"),
  propTile("baltimore_mayor"),
  propTile("de_gov"),
  propTile("nj_gov"),
  propTile("newark_mayor"),
  octTile(2),
  propTile("nm_gov"),
  propTile("az_gov"),

  // Corner 24 — Jail
  { type: "corner", corner: "jail", label: "JAIL", fullName: "Federal Detention (Indicted)" },

  // Left side (indices 25..47): Border end, Middle, St. Louis, Louisville, Virginia, Northwest, Southwest
  propTile("phoenix_mayor"),
  propTile("ne_gov"),
  propTile("ks_gov"),
  propTile("ok_gov"),
  specTile(2),
  propTile("ia_gov"),
  propTile("mo_gov"),
  propTile("stlouis_mayor"),
  leakTile(3),
  propTile("ky_gov"),
  propTile("in_gov"),
  propTile("indianapolis_mayor"),
  propTile("wv_gov"),
  propTile("va_gov"),
  propTile("richmond_mayor"),
  octTile(3),
  propTile("or_gov"),
  propTile("wa_gov"),
  propTile("seattle_mayor"),
  propTile("nv_gov"),
  propTile("ut_gov"),
  propTile("co_gov"),
  propTile("sc_gov"),

  // Corner 48 — Donor Ball
  { type: "corner", corner: "donor", label: "DONOR", fullName: "Donor Ball (Collect the Pot!)" },

  // Top side (indices 49..71): Carolina end, Deep South, Dairy, Northeast, South
  propTile("nc_gov"),
  propTile("charlotte_mayor"),
  leakTile(4),
  propTile("ar_gov"),
  propTile("ms_gov"),
  propTile("la_gov"),
  propTile("al_gov"),
  octTile(4),
  propTile("mn_gov"),
  propTile("minneapolis_mayor"),
  propTile("wi_gov"),
  propTile("milwaukee_mayor"),
  specTile(3),
  propTile("ri_gov"),
  propTile("ct_gov"),
  propTile("ma_gov"),
  propTile("boston_mayor"),
  propTile("tn_gov"),
  propTile("nashville_mayor"),
  propTile("ga_gov"),
  propTile("atlanta_mayor"),
  propTile("oh_gov"),
  propTile("columbus_mayor"),

  // Corner 72 — Audit
  { type: "corner", corner: "audit", label: "AUDIT", fullName: "FEC Audit (Tax & Compliance Review)" },

  // Right side (indices 73..95): Toledo end, Illinois, Pennsylvania, Florida, New York, Texas, California
  propTile("mi_gov"),
  propTile("detroit_mayor"),
  leakTile(5),
  propTile("il_gov"),
  propTile("chicago_mayor"),
  propTile("springfield_mayor"),
  propTile("pa_gov"),
  propTile("philadelphia_mayor"),
  propTile("pittsburgh_mayor"),
  specTile(4),
  propTile("fl_gov"),
  propTile("miami_mayor"),
  propTile("orlando_mayor"),
  propTile("ny_gov"),
  propTile("nyc_mayor"),
  propTile("buffalo_mayor"),
  octTile(5),
  propTile("tx_gov"),
  propTile("houston_mayor"),
  propTile("dallas_mayor"),
  propTile("ca_gov"),
  propTile("la_mayor"),
  propTile("sf_mayor"),
];

export const BOARD_SIZE = BOARD_TILES.length; // 96
export const CORNER_INDICES = { fec: 0, jail: 24, donor: 48, audit: 72 };
export const BOARD_PER_SIDE = 24; // 24 steps per edge

// Verify all 78 properties appear exactly once
const usedIds = new Set(BOARD_TILES.filter((t) => t.type === "property").map((t) => t.propertyId));
if (usedIds.size !== PROPERTIES.length) {
  throw new Error(`Board has ${usedIds.size} unique properties, expected ${PROPERTIES.length}`);
}
