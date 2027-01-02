// The character editor: a live preview beside every feature that can change
import { characterOf } from "../engine/campaign.js";
import { LOOK_OPTIONS, RACE_START, cleanLook } from "../data/looks.js";
import { face, figure, lookOf } from "./figures.js";

const SECTIONS = [
  ["gender", "Gender", "chips"],
  ["race", "Race", "chips"],
  ["skin", "Skin tone", "swatches"],
  ["head", "Head shape", "faces"],
  ["hairStyle", "Hairstyle", "faces"],
  ["hair", "Hair color", "swatches"],
  ["facial", "Facial hair", "faces"],
  ["eyes", "Eyes", "faces"],
  ["nose", "Nose", "faces"],
  ["glasses", "Glasses", "faces"],
  ["hat", "Headwear", "faces"],
  ["coat", "Outfit color", "swatches"],
];
const LONG_HAIR = ["bob", "long", "ponytail", "bun", "pixie"];

// Changing gender or race moves the features that usually go with it. Each can be set back on its own.
function change(now, key, value) {
  const next = { [key]: value };
  if (key === "gender" && value === "man" && LONG_HAIR.includes(now.hairStyle)) next.hairStyle = "side";
  if (key === "gender" && value === "woman") {
    if (!LONG_HAIR.includes(now.hairStyle)) next.hairStyle = "bob";
    next.facial = "none";
  }
  if (key === "race") Object.assign(next, RACE_START[value]);
  if (["skin", "eyes", "nose"].includes(key)) next.race = "";
  return next;
}

export const renderEditor = (careerId, look, color) => `<div class="looks">
  <div class="looks-preview" style="--seat:${color}" id="looks-preview">${preview(careerId, look, color)}</div>
  <div id="looks-options">${options(careerId, look, color)}</div></div>`;

const preview = (careerId, look, color) => face({ ...look, id: careerId }, color, 150) + figure(careerId, look);

function options(careerId, look, color) {
  const now = lookOf(careerId, look);
  return SECTIONS.map(([key, title, kind]) => {
    const buttons = LOOK_OPTIONS[key].map((o) => {
      const on = now[key] === o.id;
      const attrs = `type="button" data-look="${key}" data-value="${o.id}" aria-pressed="${on}"`;
      if (kind === "swatches") return `<button ${attrs} style="--swatch:${o.id}" aria-label="${o.name}" title="${o.name}"></button>`;
      if (kind === "chips") return `<button ${attrs}>${o.name}</button>`;
      // Hats would hide the hairstyle being chosen
      const tryOn = { ...look, ...(key === "hairStyle" ? { hat: "none" } : {}), [key]: o.id, id: careerId };
      return `<button ${attrs}>${face(tryOn, color, 54)}<small>${o.name}</small></button>`;
    });
    return `<fieldset class="looks-${kind}"><legend>${title}</legend><div>${buttons.join("")}</div></fieldset>`;
  }).join("");
}

function surprise() {
  const any = (key) => LOOK_OPTIONS[key][Math.floor(Math.random() * LOOK_OPTIONS[key].length)].id;
  const look = Object.fromEntries(SECTIONS.map(([key]) => [key, any(key)]));
  look.race = "";
  // Most people wear no hat, glasses or beard
  for (const key of ["hat", "glasses", "facial"]) if (Math.random() < 0.55) look[key] = "none";
  if (look.gender === "woman") look.facial = "none";
  return look;
}

export function openEditor({ careerId, look, color, show, onSave }) {
  let draft = { ...look };
  let root;
  const draw = () => {
    root.querySelector("#looks-preview").innerHTML = preview(careerId, draft, color);
    root.querySelector("#looks-options").innerHTML = options(careerId, draft, color);
  };
  show({
    title: `Edit ${characterOf(careerId).name}`,
    wide: true,
    backdropCls: "looks-backdrop",
    body: renderEditor(careerId, draft, color),
    buttons: [
      { label: "Save look", cls: "btn-primary", onClick: () => onSave(cleanLook(draft)) },
      { label: "🎲 Surprise me", cls: "btn-ghost", stay: true, onClick: () => { draft = surprise(); draw(); } },
      { label: "Start over", cls: "btn-ghost", stay: true, onClick: () => { draft = {}; draw(); } },
    ],
    onMount: (el) => {
      root = el;
      el.querySelector("#looks-options").addEventListener("click", (ev) => {
        const btn = ev.target.closest("[data-look]");
        if (!btn) return;
        const { look: key, value } = btn.dataset;
        draft = { ...draft, ...change(lookOf(careerId, draft), key, value) };
        draw();
        root.querySelector(`[data-look="${key}"][data-value="${value}"]`).focus({ preventScroll: true });
      });
    },
  });
}
