// A picture for every stop on the board

const STATE_ICONS = {
  AK: "🏔️", AL: "🚀", AR: "💎", AZ: "🌵", CA: "🌴", CO: "⛷️", CT: "🎓", DC: "🏛️", DE: "📜", FL: "🐊",
  GA: "🍑", HI: "🌺", IA: "🌽", ID: "🥔", IL: "🎩", IN: "🏎️", KS: "🌻", KY: "🐎", LA: "🎷", MA: "⚾",
  MD: "🦀", ME: "🦞", MI: "🚗", MN: "🛶", MO: "🍖", MS: "🎸", MT: "🐻", NC: "✈️", ND: "🌾", NE: "🐄",
  NH: "🍂", NJ: "🎡", NM: "🎈", NV: "🎰", NY: "🍎", OH: "🏈", OK: "🌪️", OR: "🌲", PA: "🔔", RI: "⛵",
  SC: "🏖️", SD: "🗿", TN: "🎤", TX: "🤠", UT: "🏜️", VA: "🏇", VT: "🍁", WA: "☔", WI: "🧀", WV: "⛏️", WY: "🌋",
};

const CITY_ICONS = {
  chicago_mayor: "🍕",
  springfield_mayor: "🏡",
  philadelphia_mayor: "🥨",
  pittsburgh_mayor: "🏭",
  miami_mayor: "🌊",
  orlando_mayor: "🎢",
  nyc_mayor: "🗽",
  buffalo_mayor: "🍗",
  houston_mayor: "🛰️",
  dallas_mayor: "🏟️",
  la_mayor: "🎬",
  sf_mayor: "🌉",
};

export function getLandmark(prop) {
  return CITY_ICONS[prop.id] || STATE_ICONS[prop.state];
}
