// 80-tile board: a shared stretch plus two forks, so one lap covers 49 to 58 tiles
// Contains: 4 corners + all 63 properties + 4 Leaks + 5 October Surprises + 4 Special Abilities

import { PROPERTIES, PROPERTY_MAP } from "./properties.js";

function propTile(id) {
  const prop = PROPERTY_MAP[id];
  if (!prop) throw new Error(`Unknown property ID: ${id}`);
  return { type: "property", propertyId: id, label: prop.shortName, fullName: prop.name };
}

const leakTile = (n) => ({ type: "leak", label: "LEAK", fullName: `Wikileak #${n}` });
const octTile = (n) => ({ type: "october", label: "OCT", fullName: `October Surprise #${n}` });
const specTile = (n) => ({ type: "special", label: "SPEC", fullName: `Special Ability #${n}` });

// In travel order starting at FEC Quarter. Routes sit one after another in this list, and
// FORKS below says where each one begins and where it rejoins the shared stretch.
export const BOARD_TILES = [
  // Corner: Start / Income (0)
  { type: "corner", corner: "fec", label: "FEC QTR", fullName: "FEC Quarter (Start — Collect Income)" },

  // Shared stretch, bottom edge: Illinois, Pennsylvania, Florida (1..12)
  propTile("il_gov"),
  propTile("chicago_mayor"),
  propTile("springfield_mayor"),
  leakTile(1),
  propTile("pa_gov"),
  propTile("philadelphia_mayor"),
  propTile("pittsburgh_mayor"),
  octTile(1),
  propTile("fl_gov"),
  propTile("miami_mayor"),
  propTile("orlando_mayor"),
  specTile(1),

  // Corner: Jail (first fork) (13)
  { type: "corner", corner: "jail", label: "JAIL", fullName: "Federal Detention (Indicted)" },

  // Midwest route (14..26)
  propTile("nd_gov"),
  propTile("sd_gov"),
  propTile("ne_gov"),
  propTile("ks_gov"),
  leakTile(2),
  propTile("ia_gov"),
  propTile("mo_gov"),
  propTile("in_gov"),
  specTile(2),
  propTile("wi_gov"),
  propTile("mn_gov"),
  propTile("mi_gov"),
  propTile("oh_gov"),

  // Sun Belt route (27..43)
  propTile("ok_gov"),
  propTile("ar_gov"),
  propTile("la_gov"),
  propTile("ms_gov"),
  propTile("al_gov"),
  octTile(2),
  propTile("tn_gov"),
  propTile("ky_gov"),
  propTile("wv_gov"),
  propTile("va_gov"),
  propTile("dc_mayor"),
  propTile("md_gov"),
  propTile("de_gov"),
  specTile(3),
  propTile("nc_gov"),
  propTile("sc_gov"),
  propTile("ga_gov"),

  // Corner: Donor Ball (44)
  { type: "corner", corner: "donor", label: "DONOR", fullName: "Donor Ball (Collect the Pot!)" },

  // Shared stretch, top edge: New York, Texas, California (45..55)
  propTile("ny_gov"),
  propTile("nyc_mayor"),
  propTile("buffalo_mayor"),
  leakTile(3),
  propTile("tx_gov"),
  propTile("houston_mayor"),
  propTile("dallas_mayor"),
  octTile(3),
  propTile("ca_gov"),
  propTile("la_mayor"),
  propTile("sf_mayor"),

  // Corner: Audit (second fork) (56)
  { type: "corner", corner: "audit", label: "AUDIT", fullName: "FEC Audit (Tax & Compliance Review)" },

  // Northeast route (57..65)
  propTile("me_gov"),
  propTile("nh_gov"),
  propTile("vt_gov"),
  octTile(4),
  propTile("ma_gov"),
  propTile("ct_gov"),
  propTile("ri_gov"),
  leakTile(4),
  propTile("nj_gov"),

  // West route (66..79)
  propTile("ak_gov"),
  propTile("hi_gov"),
  propTile("wa_gov"),
  propTile("or_gov"),
  octTile(5),
  propTile("id_gov"),
  propTile("mt_gov"),
  propTile("wy_gov"),
  specTile(4),
  propTile("nv_gov"),
  propTile("ut_gov"),
  propTile("co_gov"),
  propTile("az_gov"),
  propTile("nm_gov"),
];

export const CORNER_INDICES = { fec: 0, jail: 13, donor: 44, audit: 56 };

// Two forks per lap. Each route passes through one home region.
export const FORKS = [
  {
    id: "heartland",
    at: CORNER_INDICES.jail,
    exit: CORNER_INDICES.donor,
    routes: [
      { id: "midwest", name: "Midwest", region: "midwest", start: 14, length: 13 },
      { id: "sunbelt", name: "Sun Belt", region: "south", start: 27, length: 17 },
    ],
  },
  {
    id: "coastal",
    at: CORNER_INDICES.audit,
    exit: CORNER_INDICES.fec,
    routes: [
      { id: "northeast", name: "Northeast", region: "northeast", start: 57, length: 9 },
      { id: "west", name: "West", region: "west", start: 66, length: 14 },
    ],
  },
];

// Verify all 63 properties appear exactly once
const usedIds = new Set(BOARD_TILES.filter((t) => t.type === "property").map((t) => t.propertyId));
if (usedIds.size !== PROPERTIES.length) {
  throw new Error(`Board has ${usedIds.size} unique properties, expected ${PROPERTIES.length}`);
}
