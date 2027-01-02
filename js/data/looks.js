// Everything the character editor can change. The first entry in each list is the fallback.
const named = (list) => list.map(([id, name]) => ({ id, name }));

export const LOOK_OPTIONS = {
  gender: named([["man", "Man"], ["woman", "Woman"], ["nonbinary", "Nonbinary"]]),
  race: named([["", "Custom"], ["black", "Black"], ["east_asian", "East Asian"], ["latino", "Latino"], ["middle_eastern", "Middle Eastern"], ["native", "Native American"], ["pacific", "Pacific Islander"], ["south_asian", "South Asian"], ["white", "White"]]),
  skin: named([["#f7d7bd", "Porcelain"], ["#f0c09c", "Fair"], ["#e3b184", "Light"], ["#d09a70", "Tan"], ["#c98a5e", "Golden brown"], ["#a9693f", "Brown"], ["#8a5436", "Deep brown"], ["#6d4029", "Dark"], ["#4b2b1d", "Deep"]]),
  head: named([["oval", "Oval"], ["round", "Round"], ["square", "Square"], ["long", "Long"], ["heart", "Heart"]]),
  eyes: named([["round", "Round"], ["almond", "Almond"], ["wide", "Wide"]]),
  nose: named([["slim", "Slim"], ["medium", "Medium"], ["broad", "Broad"]]),
  hairStyle: named([["fade", "Short"], ["quiff", "Swept up"], ["side", "Side part"], ["buzz", "Buzz cut"], ["bald", "Bald"], ["curly", "Curly"], ["afro", "Afro"], ["locs", "Locs"], ["pixie", "Pixie"], ["bob", "Bob"], ["long", "Long"], ["ponytail", "Ponytail"], ["bun", "Bun"]]),
  hair: named([["#1a1412", "Black"], ["#3a2018", "Dark brown"], ["#6b4226", "Brown"], ["#8c5a34", "Chestnut"], ["#b4501f", "Red"], ["#d9a441", "Blonde"], ["#efdca6", "Platinum"], ["#8d9096", "Gray"], ["#eceae4", "White"], ["#3f74c9", "Blue"], ["#c8508c", "Pink"]]),
  facial: named([["none", "None"], ["stubble", "Stubble"], ["mustache", "Mustache"], ["goatee", "Goatee"], ["beard", "Beard"], ["full", "Full beard"]]),
  glasses: named([["none", "None"], ["square", "Square"], ["round", "Round"], ["shades", "Shades"]]),
  hat: named([["none", "None"], ["cap", "Cap"], ["officer", "Officer"], ["stetson", "Stetson"], ["scarf", "Headscarf"]]),
  coat: named([["#22458c", "Blue"], ["#1f2a44", "Navy"], ["#b3263a", "Red"], ["#2f6b4f", "Green"], ["#4d5b37", "Olive"], ["#5a4a78", "Purple"], ["#b58a55", "Tan"], ["#4b5563", "Gray"], ["#22242b", "Black"], ["#ece5d3", "Cream"], ["#c05a86", "Rose"]]),
};

// Picking one fills in a starting point. Every feature can still be changed after.
export const RACE_START = {
  black: { skin: "#6d4029", hair: "#1a1412", eyes: "round", nose: "broad" },
  east_asian: { skin: "#e3b184", hair: "#1a1412", eyes: "almond", nose: "medium" },
  latino: { skin: "#c98a5e", hair: "#3a2018", eyes: "round", nose: "medium" },
  middle_eastern: { skin: "#d09a70", hair: "#1a1412", eyes: "almond", nose: "medium" },
  native: { skin: "#a9693f", hair: "#1a1412", eyes: "almond", nose: "medium" },
  pacific: { skin: "#a9693f", hair: "#1a1412", eyes: "round", nose: "broad" },
  south_asian: { skin: "#8a5436", hair: "#1a1412", eyes: "round", nose: "medium" },
  white: { skin: "#f0c09c", hair: "#6b4226", eyes: "round", nose: "slim" },
};

// Keep only choices the editor offers, so an old or damaged save can't break the drawing
export function cleanLook(look) {
  const ok = Object.entries(LOOK_OPTIONS).filter(([key, list]) => list.some((o) => o.id === look?.[key]));
  return Object.fromEntries(ok.map(([key]) => [key, look[key]]));
}

const KEY = "campaign.looks";
let store;
const all = () => {
  if (store) return store;
  try {
    store = JSON.parse(localStorage.getItem(KEY) || "{}") || {};
  } catch {
    store = {};
  }
  return store;
};
// The edits made to a candidate on this device, or null while they look as drawn
export function savedLook(careerId) {
  const look = cleanLook(all()[careerId]);
  return Object.keys(look).length ? look : null;
}
export function saveLook(careerId, look) {
  const clean = cleanLook(look);
  if (Object.keys(clean).length) all()[careerId] = clean;
  else delete all()[careerId];
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch {}
}
