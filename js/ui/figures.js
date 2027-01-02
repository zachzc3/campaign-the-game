// The eight candidates, drawn full length for the stage and cropped to a face everywhere else
import { cleanLook } from "../data/looks.js";

const INK = "#1b2030";
const LOOKS = {
  senator: { gender: "woman", race: "black", k: 0.97, skin: "#8a5436", hair: "#201714", coat: "#22458c", legs: "#1b356c", shirt: "#f5f1e6", hairStyle: "bob", pearls: 1, shoe: "#151a28" },
  representative: { gender: "woman", race: "white", k: 0.9, skin: "#f0c09c", hair: "#d9a441", coat: "#b3263a", legs: "#f0c09c", skirt: "#8f1c2e", shirt: "#ffffff", hairStyle: "ponytail", shoe: "#5e1420" },
  tech_mogul: { gender: "man", race: "east_asian", k: 1, skin: "#e3b184", hair: "#17171c", coat: "#4b5563", legs: "#26334d", shirt: "#111827", hairStyle: "quiff", hoodie: 1, glasses: "square", shoe: "#f4f4f5" },
  public_organizer: { gender: "woman", race: "latino", k: 0.92, skin: "#c98a5e", hair: "#3a2018", coat: "#3f74a8", legs: "#2a2f3c", shirt: "#f6c344", hairStyle: "long", shoe: "#a8442a" },
  populist: { gender: "man", race: "white", k: 0.96, skin: "#f2c5a2", hair: "#b4501f", coat: "#a8332a", legs: "#34517a", shirt: "#f1e9d6", hairStyle: "fade", hat: "cap", plaid: 1, shoe: "#6a4326", lift: 16 },
  military_leader: { gender: "man", race: "white", k: 1.04, skin: "#d09a70", hair: "#5b4a3c", coat: "#4d5b37", legs: "#4d5b37", shirt: "#e9e3c8", tie: "#22261a", hairStyle: "fade", hat: "officer", medals: 1, shoe: "#16130f" },
  governor: { gender: "man", race: "", k: 1.02, skin: "#a9693f", hair: "#3c2a20", coat: "#b58a55", legs: "#7b5a36", shirt: "#fbf6e8", bolo: 1, hairStyle: "fade", hat: "stetson", facial: "beard", shoe: "#4a2d18" },
  civil_rights: { gender: "man", race: "black", k: 1, skin: "#6d4029", hair: "#1a1412", coat: "#5a4a78", legs: "#3d3356", shirt: "#fbf7ee", tie: "#e0a92e", hairStyle: "fade", glasses: "square", shoe: "#1a1620" },
};
const PLAIN = { head: "oval", eyes: "round", nose: "slim", facial: "none", glasses: "none", hat: "none" };
export function lookOf(id, edits) {
  const base = { ...PLAIN, ...LOOKS[id] };
  const L = { ...base, ...cleanLook(edits) };
  if (base.legs === base.coat) L.legs = L.coat; // uniforms match top to bottom
  return L;
}

// Jaw lines, from the right ear round to the left: where the cheek starts to curve, the curve, and the chin
const HEADS = {
  oval: { y: 47, jaw: "Q74 64 60 65Q46 64 45 47", chin: 65 },
  round: { y: 46, jaw: "C78 58 70 64.5 60 64.5S42 58 45 46", chin: 64.5 },
  square: { y: 49, jaw: "L74 57Q72 65 65 66H55Q48 65 46 57L45 49", chin: 66 },
  long: { y: 49, jaw: "Q74 69 60 70Q46 69 45 49", chin: 70 },
  heart: { y: 44, jaw: "Q74 57 64 65Q60 68 56 65Q46 57 45 44", chin: 66.5 },
};

const HAIR_BACK = {
  bob: (h) => `<path d="M41 45Q38 20 60 20T79 45Q81 62 74 66H46Q39 62 41 45Z" fill="${h}"/>`,
  long: (h) => `<path d="M42 42Q38 19 60 19T78 42Q80 68 86 92Q72 99 68 78H52Q48 99 34 92Q40 68 42 42Z" fill="${h}"/>`,
  ponytail: (h) => `<path d="M70 28Q92 24 90 50Q90 66 81 74Q84 54 72 44Z" fill="${h}"/><circle cx="74" cy="33" r="3.5" fill="#b3263a"/>`,
  afro: (h) => `<circle cx="60" cy="37" r="25" fill="${h}"/>`,
  curly: (h) => `<path d="M42 48Q36 30 46 23T74 23Q84 30 78 48Z" fill="${h}"/>`,
  locs: (h) => `<path d="M45 32Q37 55 39 86M50 30Q42 58 46 90M75 32Q83 55 81 86M70 30Q78 58 74 90" fill="none" stroke="${h}" stroke-width="6" stroke-linecap="round"/><path d="M42 52l4 1M41 62l5 1M41 72l5 1M78 52l-4 1M79 62l-5 1M79 72l-5 1" stroke="#fff3" stroke-width="1.2"/>`,
  bun: (h) => `<circle cx="60" cy="18" r="7.5" fill="${h}"/><path d="M54 22Q60 25 66 22" fill="none" stroke="#0004" stroke-width="1.4"/>`,
};
const HAIR_FRONT = {
  bob: (h) => `<path d="M43 46Q40 21 61 21T77 46Q74 34 62 31Q51 41 43 46Z" fill="${h}"/>`,
  long: (h) => `<path d="M44 44Q42 21 60 21T76 44Q72 31 58 28Q52 38 44 44Z" fill="${h}"/>`,
  ponytail: (h) => `<path d="M44 42Q42 22 60 22T76 42Q66 37 62 29Q55 37 44 42Z" fill="${h}"/>`,
  quiff: (h) => `<path d="M44 40Q40 30 46 25Q50 14 66 17Q80 19 76 40Q74 32 70 30Q58 33 48 30Q45 34 44 40Z" fill="${h}"/>`,
  side: (h) => `<path d="M44 42Q40 19 62 19Q80 19 76 42Q75 34 72 31Q60 35 50 27Q46 33 44 42Z" fill="${h}"/>`,
  buzz: (h) => `<path d="M45 37Q45 22.5 60 22.5T75 37Q72 30 60 30T45 37Z" fill="${h}" opacity=".8"/>`,
  curly: (h) => `<g fill="${h}"><circle cx="46" cy="33" r="5"/><circle cx="50" cy="26" r="6"/><circle cx="57" cy="23" r="6.5"/><circle cx="65" cy="23" r="6.5"/><circle cx="71" cy="27" r="6"/><circle cx="74.5" cy="33" r="5"/></g>`,
  afro: (h) => `<path d="M43 44Q42 23 60 23T77 44Q74 32 60 31T43 44Z" fill="${h}"/>`,
  locs: (h) => `<path d="M43 44Q41 20 60 20T77 44Q75 33 61 27Q46 33 43 44Z" fill="${h}"/><path d="M60 21v6M52 23l3 6M68 23l-3 6" stroke="#fff3" stroke-width="1.2"/>`,
  pixie: (h) => `<path d="M43 47Q39 19 61 19T77 47Q76 37 72 33Q61 37 53 28Q51 39 43 47Z" fill="${h}"/>`,
  bun: (h) => `<path d="M44 42Q42 21 60 21T76 42Q72 30 60 28T44 42Z" fill="${h}"/>`,
  fade: (h) => `<path d="M44 38Q43 20 60 20T76 38Q73 30 60 29T44 38Z" fill="${h}"/>`,
};

// Brims and crowns. Hair under a hat is trimmed to what shows at the temples.
const UNDER_HAT = (h) => `<path d="M44 46V34H76V46L73 37H47Z" fill="${h}"/>`;
const HATS = {
  cap: () => `<path d="M43 34Q43 18 60 18T77 34Z" fill="#1d4ed8" stroke="${INK}" stroke-width=".8"/><path d="M42 34Q60 28 88 36Q84 40 70 38Q55 36 42 36Z" fill="#163a9f" stroke="${INK}" stroke-width=".8"/><path d="M60 21l1.7 3.5 3.8.5-2.8 2.6.7 3.8-3.4-1.8-3.4 1.8.7-3.8-2.8-2.6 3.8-.5Z" fill="#fff"/>`,
  officer: (coat) => `<path d="M39 27Q44 15 60 15T81 27Q78 32 76 32H44Q42 32 39 27Z" fill="${coat}" stroke="${INK}" stroke-width=".8"/><path d="M43 31H77L75 37Q60 41 45 37Z" fill="#16180f"/><path d="M43 31H77" stroke="#d9ae3c" stroke-width="2"/><path d="M60 18l1.7 3.5 3.8.5-2.8 2.6.7 3.8-3.4-1.8-3.4 1.8.7-3.8-2.8-2.6 3.8-.5Z" fill="#e3bb4b"/>`,
  stetson: () => `<path d="M45 31Q44 11 54 12Q60 16 66 12Q76 11 75 31Z" fill="#efe0bd" stroke="${INK}" stroke-width=".8"/><path d="M45 27H75V32H45Z" fill="#6b4423"/><path d="M28 29Q44 36 60 35T92 29Q84 41 60 41T28 29Z" fill="#e2cf9f" stroke="${INK}" stroke-width=".8"/>`,
  scarf: (coat) => `<path fill-rule="evenodd" d="M60 16Q84 16 82 46Q82 62 87 78Q60 92 33 78Q38 62 38 46Q36 16 60 16ZM60 27Q46 27 46 44Q46 62 60 66Q74 62 74 44Q74 27 60 27Z" fill="${coat}" stroke="${INK}" stroke-width=".8"/><path d="M42 70Q60 82 80 66M40 62Q42 70 50 74" fill="none" stroke="#0003" stroke-width="1.4"/>`,
};

// What each one brings on stage. Left hands sit near x 33, right hands near x 87.
const PROPS = {
  senator: `<g><rect x="80" y="134" width="27" height="20" rx="2.5" fill="#6e3f22" stroke="${INK}"/><path d="M88 134v-5h11v5" fill="none" stroke="${INK}" stroke-width="2"/><rect x="91" y="141" width="5" height="4" fill="#e3bb4b"/></g>`,
  representative: `<g transform="rotate(8 92 128)"><rect x="82" y="112" width="21" height="28" rx="2" fill="#8b6239" stroke="${INK}"/><rect x="84.5" y="117" width="16" height="21" fill="#fffdf5"/><rect x="88" y="109.5" width="9" height="5" rx="1" fill="#aeb6c2" stroke="${INK}" stroke-width=".7"/><path d="M87 122h11M87 127h11M87 132h7" stroke="#8a93a5" stroke-width="1.4"/></g>`,
  tech_mogul: `<g><path d="M80 119h27l-2 19H82Z" fill="#cfd6df" stroke="${INK}"/><circle cx="93.5" cy="128" r="3" fill="#1d4ed8"/><path d="M79 138h29v3H79Z" fill="#9aa4b2" stroke="${INK}" stroke-width=".7"/></g>`,
  public_organizer: `<g transform="rotate(-14 96 72)"><path d="M88 68L112 56V90L88 79Z" fill="#f4f1e8" stroke="${INK}"/><rect x="80" y="67" width="9" height="13" rx="2" fill="#d2382f" stroke="${INK}"/><path d="M112 54v38" stroke="#d2382f" stroke-width="4" stroke-linecap="round"/><path d="M86 80l2 9" stroke="${INK}" stroke-width="3.5"/></g>`,
  populist: `<g><path d="M26 222H94V241H26Z" fill="#a8753f" stroke="${INK}"/><path d="M26 231H94M44 222v19M76 222v19" stroke="#6b4423" stroke-width="1.3"/><text x="60" y="229.5" text-anchor="middle" font-size="7" font-weight="800" fill="#4a2d18">SOAP</text></g>`,
  military_leader: `<g><path d="M14 241l2-26h20l2 26Z" fill="#657246" stroke="${INK}"/><path d="M19 215q7-11 14 0" fill="none" stroke="#39422a" stroke-width="3"/><path d="M26 222l1.8 3.7 4 .5-3 2.8.8 4-3.6-2-3.6 2 .8-4-3-2.8 4-.5Z" fill="#efe9d0"/></g>`,
  governor: `<g><path d="M90 212L108 201L126 212Z" fill="#f7f2e2" stroke="${INK}"/><rect x="93" y="213" width="30" height="27" fill="#ece3c8" stroke="${INK}"/><path d="M98 214v25M105 214v25M111 214v25M118 214v25" stroke="#fff" stroke-width="3.4"/><path d="M90 240h36" stroke="#b9ad8c" stroke-width="3"/><path d="M108 201v-10l8 3-8 3" fill="#b91c1c" stroke="${INK}" stroke-width="1"/></g>`,
  civil_rights: `<g transform="translate(9 -6)"><path d="M91 60V186" stroke="#9a7044" stroke-width="4"/><rect x="72" y="34" width="44" height="30" rx="2" transform="rotate(4 94 49)" fill="#fffaf0" stroke="${INK}"/><text x="94" y="54" transform="rotate(4 94 49)" text-anchor="middle" font-size="14" font-weight="900" fill="#1d3f8f">VOTE</text></g>`,
};
// Props that stay on the floor while their owner moves. Everything else is carried.
const ON_FLOOR = new Set(["populist", "military_leader", "governor"]);

function person(id, full = true, edits = null) {
  const L = lookOf(id, edits);
  const H = HEADS[L.head];
  const skirt = L.gender !== "man" && L.skirt;
  const line = `stroke="${INK}" stroke-width=".9"`;
  const limb = (d, color, w) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w + 1.6}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  let s = "";
  // Legs, then shoes
  s += skirt
    ? limb("M53 166L52 230", L.skin, 7) + limb("M67 166L68 230", L.skin, 7) + `<path d="M44 138H76L80 180H40Z" fill="${skirt}" ${line}/>`
    : `<path d="M44 136H76L74 233H62L60 158L58 233H46Z" fill="${L.skirt || L.legs}" ${line}/>`;
  s += `<path d="M41 241Q41 232 50 231H58V241ZM79 241Q79 232 70 231H62V241Z" fill="${L.shoe}" ${line}/>`;
  // Neck, shirt and jacket
  s += (L.hat === "scarf" ? "" : HAIR_BACK[L.hairStyle]?.(L.hair) || "") + `<path d="M54 56H66V76H54Z" fill="${L.skin}"/><path d="M54 62Q60 69 66 62V66Q60 72 54 66Z" fill="#0002"/>`;
  s += `<path d="M50 74L60 71L70 74V142H50Z" fill="${L.shirt}"/>`;
  if (L.tie) s += `<path d="M57.5 76H62.500L61.5 81L64 108L60 114L56 108L58.5 81Z" fill="${L.tie}"/>`;
  if (L.bolo) s += `<path d="M55 74L60 84L65 74M60 84L57 104M60 84L63 104" fill="none" stroke="#3b2415" stroke-width="1.3"/><circle cx="60" cy="85" r="2.8" fill="#3aa39a" stroke="#d8c48a"/>`;
  s += `<path d="M52 72Q40 74 37 82L41 146H57L55 104Z" fill="${L.coat}" ${line}/><path d="M68 72Q80 74 83 82L79 146H63L65 104Z" fill="${L.coat}" ${line}/>`;
  if (L.hoodie) s += `<path d="M47 76Q60 92 73 76Q70 66 60 70Q50 66 47 76Z" fill="#3b4453" ${line}/><path d="M56 84v13M64 84v13" stroke="#e5e7eb" stroke-width="1.2"/><path d="M44 120H56M64 120H76" stroke="#2c3440" stroke-width="1.5"/>`;
  else s += `<path d="M52 72L48 88L56 106M68 72L72 88L64 106" fill="none" stroke="#0005" stroke-width="1.6"/>`;
  if (L.plaid) s += `<path d="M44 78V145M50 84V145M76 78V145M70 84V145M40 94H55M39 110H56M40 126H57M65 94H81M64 110H81M63 126H80" stroke="#f3d9a055" stroke-width="2"/>`;
  if (L.pearls && L.gender !== "man") s += `<path d="M53 73Q60 82 67 73" fill="none" stroke="#fff" stroke-width="2.4" stroke-dasharray=".1 2.8" stroke-linecap="round"/>`;
  if (L.medals) s += `<path d="M67 92h12v3H67zM67 96h12v3H67z" fill="#d9ae3c"/><path d="M69 92v7M73 92v7M77 92v7" stroke="#b3263a" stroke-width="1.8"/><path d="M37 80l11-4M83 80l-11-4" stroke="#d9ae3c" stroke-width="3"/>`;
  else if (id !== "populist") s += `<circle cx="74" cy="93" r="3.3" fill="#fff" stroke="#b91c1c" stroke-width="1.4"/><circle cx="74" cy="93" r="1.2" fill="#1d4ed8"/>`; // campaign pin
  // Arms
  // Upper arm and forearm are separate groups so the rally poses can bend them. The dot hides the seam at the elbow.
  const arm = (d, x, y) => {
    const [shoulder, elbow, hand] = d.slice(1).split("L");
    const [ex, ey] = elbow.split(" ");
    return `${limb(`M${shoulder}L${elbow}`, L.coat, 10)}<g class="fig-fore" style="transform-origin:${ex}px ${ey}px">${limb(`M${elbow}L${hand}`, L.coat, 10)}<circle cx="${ex}" cy="${ey}" r="5" fill="${L.coat}"/><circle cx="${x}" cy="${y}" r="5" fill="${L.skin}" ${line}/></g>`;
  };
  const left = id === "populist" ? arm("M41 84L27 72L24 50", 24, 43) : id === "military_leader" ? arm("M41 84L32 108L33 128", 33, 135) : arm("M41 84L33 108L35 128", 35, 135);
  const right = id === "public_organizer" ? arm("M79 84L90 102L88 92", 88, 88) : id === "civil_rights" ? arm("M79 84L94 104L99 112", 100, 112) : ["representative", "tech_mogul"].includes(id) ? arm("M79 84L89 108L86 124", 85, 130) : arm("M79 84L87 108L87 126", 88, 132);
  // Head
  const jaw = `M75 ${H.y}${H.jaw}`;
  const beard = `<path d="${jaw}Q48 54 54 53Q60 50 66 53Q72 54 75 ${H.y}Z" fill="${L.hair}"`;
  const mustache = `<path d="M52 55Q54 50.5 60 52.5Q66 50.5 68 55Q64 53.8 60 54.300Q56 53.8 52 55Z" fill="${L.hair}"/>`;
  const FACIAL = {
    stubble: beard + ` opacity=".3"/>`,
    mustache,
    goatee: mustache + `<path d="M54 58.5Q60 62 66 58.5Q66.5 ${H.chin} 60 ${H.chin + 1.5}Q53.5 ${H.chin} 54 58.5Z" fill="${L.hair}"/>`,
    beard: beard + ` stroke="${L.hair}" stroke-width="1.6" stroke-linejoin="round"/>`,
    full: beard + ` stroke="${L.hair}" stroke-width="4.5" stroke-linejoin="round"/><path d="M50 ${H.chin - 2}Q60 ${H.chin + 13} 70 ${H.chin - 2}Z" fill="${L.hair}"/>`,
  };
  const eye = (x) =>
    (L.eyes === "wide" ? `<ellipse cx="${x}" cy="44" rx="3.6" ry="3" fill="#fff"/>` : "") +
    `<ellipse cx="${x}" cy="44" rx="1.7" ry="${L.eyes === "almond" ? 1.8 : 2.1}" fill="#16131a"/><circle cx="${x + 0.6}" cy="43.3" r=".6" fill="#fff"/>` +
    (L.eyes === "almond" ? `<path d="M${x - 3.2} 44Q${x} 40.6 ${x + 3.2} 43.6" fill="none" stroke="#16131a" stroke-width=".9" stroke-linecap="round"/>` : "");
  const lashes = L.gender === "woman" ? `<path d="M51.5 42.6l-2.2-1.3M68.5 42.6l2.2-1.3" stroke="#16131a" stroke-width="1.1" stroke-linecap="round"/>` : "";
  const nose = { slim: "M60 45L58.5 50Q60 51.2 61.5 50.5", medium: "M60 45L57.8 50Q60 52 62.4 50.3", broad: "M59.5 46L57 49.6Q57.2 51.6 60 51.4Q62.8 51.6 63 49.6" }[L.nose];
  const GLASSES = {
    square: `<g fill="#fff2" stroke="#1b1b22" stroke-width="1.3"><rect x="48" y="40" width="10.5" height="8.5" rx="3"/><rect x="61.5" y="40" width="10.5" height="8.5" rx="3"/><path d="M58.5 43.500h3"/></g>`,
    round: `<g fill="#fff2" stroke="#8a6a2c" stroke-width="1.2"><circle cx="53.5" cy="44" r="5"/><circle cx="66.5" cy="44" r="5"/><path d="M58.5 43.500Q60 42.5 61.5 43.5"/></g>`,
    shades: `<path d="M47.5 40.5H59L58 47Q53 50.5 49 47ZM61 40.5H72.5L71 47Q67 50.5 62 47ZM58 41.500h4" fill="#15171d" stroke="#15171d" stroke-width="1.2" stroke-linejoin="round"/><path d="M50.5 42.5l3 0M64 42.5l3 0" stroke="#fff8" stroke-width="1"/>`,
  };
  const head =
    `<ellipse cx="44" cy="46" rx="3" ry="4.5" fill="${L.skin}"/><ellipse cx="76" cy="46" rx="3" ry="4.5" fill="${L.skin}"/><path d="M45 38Q45 24 60 24T75 38V${H.y}${H.jaw}Z" fill="${L.skin}"/>` +
    (FACIAL[L.facial] || "") +
    `<path d="M50 39.5Q53 37.5 56.5 39.5M63.5 39.5Q67 37.5 70 39.5" fill="none" stroke="${L.hair}" stroke-width="${L.gender === "woman" ? 1.5 : 1.8}" stroke-linecap="round"/>${eye(53.5)}${eye(66.5)}${lashes}<path d="${nose}" fill="none" stroke="#0005" stroke-width="1.1"/>` +
    `<path d="M54 55Q60 60.5 66 55Q60 57 54 55Z" fill="#fff" stroke="${L.gender === "woman" ? "#a8323c" : "#6d2b28"}" stroke-width="${L.gender === "woman" ? 1.4 : 1}"/>` +
    (GLASSES[L.glasses] || "") +
    (L.hat === "none" ? HAIR_FRONT[L.hairStyle]?.(L.hair) || "" : (L.hat === "scarf" || L.hairStyle === "bald" ? "" : UNDER_HAT(L.hair)) + `<g class="fig-hat">${HATS[L.hat](L.coat)}</g>`);
  if (!full) return s + head;
  const floor = ON_FLOOR.has(id) ? PROPS[id] : "";
  const sign = id === "civil_rights" ? `<g class="fig-right">${PROPS[id]}</g>` : ""; // held behind the body
  const carried = floor || sign ? "" : PROPS[id];
  const shout = id === "public_organizer" ? `<path class="fig-shout" d="M118 58Q124 66 121 76M124 52Q132 66 128 82" fill="none" stroke="#ffd873" stroke-width="3" stroke-linecap="round"/>` : "";
  const body = `<g transform="translate(0 ${-(L.lift || 0)})"><g class="fig-body">${sign}${s}<g class="fig-head">${head}</g><g class="fig-left">${left}</g><g class="fig-right">${carried}${right}${shout}</g></g></g>`;
  return id === "populist" ? floor + body : body + floor;
}

export const figure = (id, edits) =>
  `<svg class="rally-svg fig-${id}" viewBox="-4 -8 134 256" aria-hidden="true"><ellipse cx="60" cy="241" rx="36" ry="5" fill="#0006"/><g transform="translate(60 241) scale(${LOOKS[id].k}) translate(-60 -241)">${person(id, true, edits)}</g></svg>`;

// Elections saved before the candidates had their own faces
export const OLD_FACES = { brawler: "populist", showstopper: "senator", dealmaker: "tech_mogul", hometown: "representative", builder: "civil_rights", bigshot: "governor" };

// A player's candidate, along with any edits made to how they look
export const faceOf = (p) => {
  const id = p.brand?.face || p.careerId;
  return p.look ? { ...p.look, id } : id;
};
export function face(who, color, size = 78) {
  const id = who?.id || who;
  const known = LOOKS[id] ? id : OLD_FACES[id] || "senator";
  return `<svg class="face" width="${size}" height="${size}" viewBox="30 10 60 60" style="background:${color}" aria-hidden="true">${person(known, false, who?.id ? who : null)}</svg>`;
}
