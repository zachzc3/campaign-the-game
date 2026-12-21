// 25 Property Sets & 78 Properties from Rules.docx and Property Sets map
// Pricing & rents anchored to the exact Hawaii Governor card in Rules.docx:
//   Cost: $80M | Rent: $12M / $25M / $50M / $80M / $130M / $200M | Center: $50M | HQ: $100M

export const PROPERTY_SETS = {
  pacific:      { id: "pacific",      name: "Pacific Set",      color: "#c82d35", textColor: "#fff" },
  dakota:       { id: "dakota",       name: "Dakota Set",       color: "#2274a5", textColor: "#fff" },
  northern:     { id: "northern",     name: "Northern Set",     color: "#7ec0dc", textColor: "#14213d" },
  canada:       { id: "canada",       name: "Canada Set",       color: "#ef8354", textColor: "#14213d" },
  potomac:      { id: "potomac",      name: "Potomac Set",      color: "#43a047", textColor: "#fff" },
  border:       { id: "border",       name: "Border Set",       color: "#1e5aa8", textColor: "#fff" },
  middle:       { id: "middle",       name: "Middle Set",       color: "#f4a285", textColor: "#14213d" },
  stlouis:      { id: "stlouis",      name: "St. Louis Set",    color: "#7f8c8d", textColor: "#fff" },
  virginia:     { id: "virginia",     name: "Virginia Set",     color: "#4f5659", textColor: "#fff" },
  delaware:     { id: "delaware",     name: "Delaware Set",     color: "#6b66b3", textColor: "#fff" },
  louisville:   { id: "louisville",   name: "Louisville Set",   color: "#e64a2e", textColor: "#fff" },
  northwest:    { id: "northwest",    name: "Northwest Set",    color: "#7a4419", textColor: "#fff" },
  southwest:    { id: "southwest",    name: "Southwest Set",    color: "#9fd479", textColor: "#14213d" },
  dairy:        { id: "dairy",        name: "Dairy Set",        color: "#2f9e66", textColor: "#fff" },
  northeast:    { id: "northeast",    name: "Northeast Set",    color: "#6ac1b8", textColor: "#14213d" },
  carolina:     { id: "carolina",     name: "Carolina Set",     color: "#800020", textColor: "#fff" },
  south:        { id: "south",        name: "South Set",        color: "#0b4f78", textColor: "#fff" },
  deepsouth:    { id: "deepsouth",    name: "Deep South Set",   color: "#c0a3d1", textColor: "#14213d" },
  illinois:     { id: "illinois",     name: "Illinois Set",     color: "#0f3d75", textColor: "#fff" },
  pennsylvania: { id: "pennsylvania", name: "Pennsylvania Set", color: "#b57d2c", textColor: "#fff" },
  toledo:       { id: "toledo",       name: "Toledo Set",       color: "#f7d97a", textColor: "#14213d" },
  florida:      { id: "florida",      name: "Florida Set",      color: "#8fb3d9", textColor: "#14213d" },
  newyork:      { id: "newyork",      name: "New York Set",     color: "#781d7e", textColor: "#fff" },
  texas:        { id: "texas",        name: "Texas Set",        color: "#0b4228", textColor: "#fff" },
  california:   { id: "california",   name: "California Set",   color: "#f2d616", textColor: "#14213d" },
};

function p(id, name, shortName, state, setId, role, cost, centerCost, hqCost, rents) {
  return {
    id,
    name,
    shortName,
    state,
    setId,
    role, // "governor" | "mayor"
    cost,
    centerCost,
    hqCost,
    rents, // [base, 1 center, 2 centers, 3 centers, 4 centers, HQ]
  };
}

// Ordered in clockwise thematic progression around the board (from cheaper states to mega-states)
export const PROPERTIES = [
  // Pacific Set (2)
  p("ak_gov", "Alaska Governor", "AK Gov", "AK", "pacific", "governor", 60, 50, 100, [10, 20, 40, 70, 110, 175]),
  p("hi_gov", "Hawaii Governor", "HI Gov", "HI", "pacific", "governor", 80, 50, 100, [12, 25, 50, 80, 130, 200]),

  // Dakota Set (2)
  p("nd_gov", "North Dakota Governor", "ND Gov", "ND", "dakota", "governor", 60, 50, 100, [10, 20, 40, 70, 110, 175]),
  p("sd_gov", "South Dakota Governor", "SD Gov", "SD", "dakota", "governor", 60, 50, 100, [10, 20, 40, 70, 110, 175]),

  // Northern Set (3)
  p("wy_gov", "Wyoming Governor", "WY Gov", "WY", "northern", "governor", 65, 50, 100, [10, 22, 44, 72, 115, 180]),
  p("mt_gov", "Montana Governor", "MT Gov", "MT", "northern", "governor", 65, 50, 100, [10, 22, 44, 72, 115, 180]),
  p("id_gov", "Idaho Governor", "ID Gov", "ID", "northern", "governor", 75, 50, 100, [12, 24, 48, 78, 125, 195]),

  // Canada Set (3)
  p("vt_gov", "Vermont Governor", "VT Gov", "VT", "canada", "governor", 70, 50, 100, [11, 22, 45, 75, 120, 185]),
  p("nh_gov", "New Hampshire Governor", "NH Gov", "NH", "canada", "governor", 85, 50, 100, [14, 28, 55, 85, 135, 210]),
  p("me_gov", "Maine Governor", "ME Gov", "ME", "canada", "governor", 80, 50, 100, [12, 25, 50, 80, 130, 200]),

  // Potomac Set (3)
  p("dc_mayor", "Washington D.C. Mayor", "DC Mayor", "DC", "potomac", "mayor", 95, 60, 120, [15, 32, 62, 100, 155, 240]),
  p("md_gov", "Maryland Governor", "MD Gov", "MD", "potomac", "governor", 110, 60, 120, [18, 36, 72, 115, 175, 270]),
  p("baltimore_mayor", "Baltimore Mayor", "Baltimore", "MD", "potomac", "mayor", 90, 60, 120, [14, 30, 60, 95, 145, 225]),

  // Delaware Set (3)
  p("de_gov", "Delaware Governor", "DE Gov", "DE", "delaware", "governor", 75, 60, 120, [12, 25, 50, 80, 130, 200]),
  p("nj_gov", "New Jersey Governor", "NJ Gov", "NJ", "delaware", "governor", 130, 60, 120, [20, 42, 85, 135, 200, 310]),
  p("newark_mayor", "Newark Mayor", "Newark", "NJ", "delaware", "mayor", 95, 60, 120, [15, 32, 64, 102, 155, 240]),

  // Border Set (3)
  p("nm_gov", "New Mexico Governor", "NM Gov", "NM", "border", "governor", 90, 65, 130, [14, 30, 60, 96, 148, 230]),
  p("az_gov", "Arizona Governor", "AZ Gov", "AZ", "border", "governor", 120, 65, 130, [19, 40, 80, 128, 192, 295]),
  p("phoenix_mayor", "Phoenix Mayor", "Phoenix", "AZ", "border", "mayor", 100, 65, 130, [16, 34, 68, 108, 162, 250]),

  // Middle Set (3)
  p("ne_gov", "Nebraska Governor", "NE Gov", "NE", "middle", "governor", 85, 60, 120, [14, 28, 56, 90, 140, 215]),
  p("ks_gov", "Kansas Governor", "KS Gov", "KS", "middle", "governor", 95, 60, 120, [15, 32, 64, 102, 155, 240]),
  p("ok_gov", "Oklahoma Governor", "OK Gov", "OK", "middle", "governor", 100, 60, 120, [16, 34, 68, 108, 162, 250]),

  // St. Louis Set (3)
  p("ia_gov", "Iowa Governor", "IA Gov", "IA", "stlouis", "governor", 100, 65, 130, [16, 34, 68, 108, 162, 250]),
  p("mo_gov", "Missouri Governor", "MO Gov", "MO", "stlouis", "governor", 115, 65, 130, [18, 38, 76, 122, 185, 285]),
  p("stlouis_mayor", "St. Louis Mayor", "St. Louis", "MO", "stlouis", "mayor", 95, 65, 130, [15, 32, 64, 102, 155, 240]),

  // Louisville Set (3 — IN Gov, Indianapolis Mayor, KY Gov per the 78-property map)
  p("ky_gov", "Kentucky Governor", "KY Gov", "KY", "louisville", "governor", 105, 70, 140, [17, 36, 72, 115, 175, 270]),
  p("in_gov", "Indiana Governor", "IN Gov", "IN", "louisville", "governor", 120, 70, 140, [19, 40, 80, 128, 192, 295]),
  p("indianapolis_mayor", "Indianapolis Mayor", "Indy", "IN", "louisville", "mayor", 95, 70, 140, [15, 32, 64, 102, 155, 240]),

  // Virginia Set (3)
  p("wv_gov", "West Virginia Governor", "WV Gov", "WV", "virginia", "governor", 90, 70, 140, [14, 30, 60, 96, 148, 230]),
  p("va_gov", "Virginia Governor", "VA Gov", "VA", "virginia", "governor", 135, 70, 140, [22, 46, 92, 145, 215, 330]),
  p("richmond_mayor", "Richmond Mayor", "Richmond", "VA", "virginia", "mayor", 105, 70, 140, [17, 36, 72, 115, 175, 270]),

  // Northwest Set (3)
  p("or_gov", "Oregon Governor", "OR Gov", "OR", "northwest", "governor", 105, 75, 150, [17, 36, 72, 115, 175, 270]),
  p("wa_gov", "Washington Governor", "WA Gov", "WA", "northwest", "governor", 130, 75, 150, [20, 44, 88, 140, 210, 320]),
  p("seattle_mayor", "Seattle Mayor", "Seattle", "WA", "northwest", "mayor", 115, 75, 150, [18, 38, 76, 122, 185, 285]),

  // Southwest Set (3)
  p("nv_gov", "Nevada Governor", "NV Gov", "NV", "southwest", "governor", 105, 75, 150, [17, 36, 72, 115, 175, 270]),
  p("ut_gov", "Utah Governor", "UT Gov", "UT", "southwest", "governor", 100, 75, 150, [16, 34, 68, 108, 162, 250]),
  p("co_gov", "Colorado Governor", "CO Gov", "CO", "southwest", "governor", 120, 75, 150, [19, 40, 80, 128, 192, 295]),

  // Carolina Set (3)
  p("sc_gov", "South Carolina Governor", "SC Gov", "SC", "carolina", "governor", 115, 80, 160, [18, 38, 76, 122, 185, 285]),
  p("nc_gov", "North Carolina Governor", "NC Gov", "NC", "carolina", "governor", 145, 80, 160, [23, 48, 96, 152, 228, 350]),
  p("charlotte_mayor", "Charlotte Mayor", "Charlotte", "NC", "carolina", "mayor", 115, 80, 160, [18, 38, 76, 122, 185, 285]),

  // Deep South Set (4)
  p("ar_gov", "Arkansas Governor", "AR Gov", "AR", "deepsouth", "governor", 95, 75, 150, [15, 32, 64, 102, 155, 240]),
  p("ms_gov", "Mississippi Governor", "MS Gov", "MS", "deepsouth", "governor", 95, 75, 150, [15, 32, 64, 102, 155, 240]),
  p("la_gov", "Louisiana Governor", "LA Gov", "LA", "deepsouth", "governor", 110, 75, 150, [18, 36, 72, 115, 175, 270]),
  p("al_gov", "Alabama Governor", "AL Gov", "AL", "deepsouth", "governor", 115, 75, 150, [18, 38, 76, 122, 185, 285]),

  // Dairy Set (4)
  p("mn_gov", "Minnesota Governor", "MN Gov", "MN", "dairy", "governor", 125, 80, 160, [20, 42, 84, 134, 200, 305]),
  p("minneapolis_mayor", "Minneapolis Mayor", "Mpls", "MN", "dairy", "mayor", 105, 80, 160, [17, 36, 72, 115, 175, 270]),
  p("wi_gov", "Wisconsin Governor", "WI Gov", "WI", "dairy", "governor", 125, 80, 160, [20, 42, 84, 134, 200, 305]),
  p("milwaukee_mayor", "Milwaukee Mayor", "Milwaukee", "WI", "dairy", "mayor", 100, 80, 160, [16, 34, 68, 108, 162, 250]),

  // Northeast Set (4)
  p("ri_gov", "Rhode Island Governor", "RI Gov", "RI", "northeast", "governor", 85, 80, 160, [14, 28, 56, 90, 140, 215]),
  p("ct_gov", "Connecticut Governor", "CT Gov", "CT", "northeast", "governor", 105, 80, 160, [17, 36, 72, 115, 175, 270]),
  p("ma_gov", "Massachusetts Governor", "MA Gov", "MA", "northeast", "governor", 130, 80, 160, [21, 44, 88, 140, 210, 320]),
  p("boston_mayor", "Boston Mayor", "Boston", "MA", "northeast", "mayor", 120, 80, 160, [19, 40, 80, 128, 192, 295]),

  // South Set (4)
  p("tn_gov", "Tennessee Governor", "TN Gov", "TN", "south", "governor", 125, 85, 170, [20, 42, 84, 134, 200, 305]),
  p("nashville_mayor", "Nashville Mayor", "Nashville", "TN", "south", "mayor", 105, 85, 170, [17, 36, 72, 115, 175, 270]),
  p("ga_gov", "Georgia Governor", "GA Gov", "GA", "south", "governor", 150, 85, 170, [24, 50, 100, 160, 240, 365]),
  p("atlanta_mayor", "Atlanta Mayor", "Atlanta", "GA", "south", "mayor", 125, 85, 170, [20, 42, 84, 134, 200, 305]),

  // Toledo Set (4)
  p("oh_gov", "Ohio Governor", "OH Gov", "OH", "toledo", "governor", 160, 90, 180, [25, 54, 108, 172, 256, 390]),
  p("columbus_mayor", "Columbus Mayor", "Columbus", "OH", "toledo", "mayor", 120, 90, 180, [19, 40, 80, 128, 192, 295]),
  p("mi_gov", "Michigan Governor", "MI Gov", "MI", "toledo", "governor", 150, 90, 180, [24, 50, 100, 160, 240, 365]),
  p("detroit_mayor", "Detroit Mayor", "Detroit", "MI", "toledo", "mayor", 115, 90, 180, [18, 38, 76, 122, 185, 285]),

  // Illinois Set (3)
  p("il_gov", "Illinois Governor", "IL Gov", "IL", "illinois", "governor", 165, 100, 200, [26, 56, 112, 178, 265, 405]),
  p("chicago_mayor", "Chicago Mayor", "Chicago", "IL", "illinois", "mayor", 145, 100, 200, [23, 48, 96, 152, 228, 350]),
  p("springfield_mayor", "Springfield Mayor", "Springfld", "IL", "illinois", "mayor", 110, 100, 200, [18, 36, 72, 115, 175, 270]),

  // Pennsylvania Set (3)
  p("pa_gov", "Pennsylvania Governor", "PA Gov", "PA", "pennsylvania", "governor", 170, 100, 200, [27, 58, 116, 184, 275, 420]),
  p("philadelphia_mayor", "Philadelphia Mayor", "Philly", "PA", "pennsylvania", "mayor", 145, 100, 200, [23, 48, 96, 152, 228, 350]),
  p("pittsburgh_mayor", "Pittsburgh Mayor", "Pittsbgh", "PA", "pennsylvania", "mayor", 120, 100, 200, [19, 40, 80, 128, 192, 295]),

  // Florida Set (3)
  p("fl_gov", "Florida Governor", "FL Gov", "FL", "florida", "governor", 190, 115, 230, [30, 64, 128, 204, 305, 465]),
  p("miami_mayor", "Miami Mayor", "Miami", "FL", "florida", "mayor", 160, 115, 230, [25, 54, 108, 172, 256, 390]),
  p("orlando_mayor", "Orlando Mayor", "Orlando", "FL", "florida", "mayor", 135, 115, 230, [22, 46, 92, 145, 215, 330]),

  // New York Set (3)
  p("ny_gov", "New York Governor", "NY Gov", "NY", "newyork", "governor", 195, 120, 240, [31, 66, 132, 210, 315, 480]),
  p("nyc_mayor", "New York City Mayor", "NYC", "NY", "newyork", "mayor", 180, 120, 240, [28, 60, 120, 192, 288, 440]),
  p("buffalo_mayor", "Buffalo Mayor", "Buffalo", "NY", "newyork", "mayor", 125, 120, 240, [20, 42, 84, 134, 200, 305]),

  // Texas Set (3)
  p("tx_gov", "Texas Governor", "TX Gov", "TX", "texas", "governor", 215, 130, 260, [34, 72, 145, 230, 345, 525]),
  p("houston_mayor", "Houston Mayor", "Houston", "TX", "texas", "mayor", 170, 130, 260, [27, 58, 116, 184, 275, 420]),
  p("dallas_mayor", "Dallas Mayor", "Dallas", "TX", "texas", "mayor", 160, 130, 260, [25, 54, 108, 172, 256, 390]),

  // California Set (3)
  p("ca_gov", "California Governor", "CA Gov", "CA", "california", "governor", 240, 150, 300, [38, 82, 165, 260, 390, 600]),
  p("la_mayor", "Los Angeles Mayor", "LA Mayor", "CA", "california", "mayor", 200, 150, 300, [32, 68, 136, 216, 325, 495]),
  p("sf_mayor", "San Francisco Mayor", "SF Mayor", "CA", "california", "mayor", 190, 150, 300, [30, 64, 128, 204, 305, 465]),
];

export const PROPERTY_MAP = Object.fromEntries(PROPERTIES.map((prop) => [prop.id, prop]));

export function getSetProperties(setId) {
  return PROPERTIES.filter((prop) => prop.setId === setId);
}

export function getStateProperties(stateCode) {
  return PROPERTIES.filter((prop) => prop.state === stateCode);
}
