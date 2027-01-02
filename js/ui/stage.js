// The custom setup's rally stage: one character per career, drawn full length
import { cast, pieces, powers } from "../engine/campaign.js";
import { CAREERS, CAREER_MAP } from "../data/careers.js";
import { PERSONALITIES, PERSONALITY_MAP } from "../data/personalities.js";
import { PLAYER_COLORS } from "../engine/state.js";
import { escapeHtml as e } from "./render.js";

export const characterOf = (careerId) => {
  const [name, , piece] = cast.find((c) => c[1] === careerId);
  return { name, piece };
};

const BIOS = {
  senator: "Three terms in the Senate, and every committee chair owes a favor.",
  representative: "Knocks on every door in the district, then goes back and knocks again.",
  tech_mogul: "Launched a company from a dorm room. The next product is a campaign.",
  public_organizer: "Can fill a town square with one phone call and a megaphone.",
  populist: "Skips the podium, climbs on a crate and speaks without notes.",
  military_leader: "Ran supply lines on three continents. A campaign bus is no trouble.",
  governor: "Knows every county fair in the state, and most of the prize bulls.",
  civil_rights: "Marched for the vote, and now asks people to use it.",
};

const INK = "#1b2030";
const LOOKS = {
  senator: { k: 0.97, skin: "#8a5436", hair: "#201714", coat: "#22458c", legs: "#1b356c", shirt: "#f5f1e6", style: "bob", pearls: 1, shoe: "#151a28" },
  representative: { k: 0.9, skin: "#f0c09c", hair: "#d9a441", coat: "#b3263a", legs: "#f0c09c", skirt: "#8f1c2e", shirt: "#ffffff", style: "ponytail", shoe: "#5e1420" },
  tech_mogul: { k: 1, skin: "#e3b184", hair: "#17171c", coat: "#4b5563", legs: "#26334d", shirt: "#111827", style: "quiff", hoodie: 1, glasses: 1, shoe: "#f4f4f5" },
  public_organizer: { k: 0.92, skin: "#c98a5e", hair: "#3a2018", coat: "#3f74a8", legs: "#2a2f3c", shirt: "#f6c344", style: "long", shoe: "#a8442a" },
  populist: { k: 0.96, skin: "#f2c5a2", hair: "#b4501f", coat: "#a8332a", legs: "#34517a", shirt: "#f1e9d6", style: "cap", plaid: 1, shoe: "#6a4326", lift: 16 },
  military_leader: { k: 1.04, skin: "#d09a70", hair: "#5b4a3c", coat: "#4d5b37", legs: "#4d5b37", shirt: "#e9e3c8", tie: "#22261a", style: "officer", medals: 1, shoe: "#16130f" },
  governor: { k: 1.02, skin: "#a9693f", hair: "#3c2a20", coat: "#b58a55", legs: "#7b5a36", shirt: "#fbf6e8", bolo: 1, style: "stetson", beard: 1, shoe: "#4a2d18" },
  civil_rights: { k: 1, skin: "#6d4029", hair: "#1a1412", coat: "#5a4a78", legs: "#3d3356", shirt: "#fbf7ee", tie: "#e0a92e", style: "fade", glasses: 1, shoe: "#1a1620" },
};

const HAIR_BACK = {
  bob: (h) => `<path d="M41 45Q38 20 60 20T79 45Q81 62 74 66H46Q39 62 41 45Z" fill="${h}"/>`,
  long: (h) => `<path d="M42 42Q38 19 60 19T78 42Q80 68 86 92Q72 99 68 78H52Q48 99 34 92Q40 68 42 42Z" fill="${h}"/>`,
  ponytail: (h) => `<path d="M70 28Q92 24 90 50Q90 66 81 74Q84 54 72 44Z" fill="${h}"/><circle cx="74" cy="33" r="3.5" fill="#b3263a"/>`,
};
const HAIR_FRONT = {
  bob: (h) => `<path d="M43 46Q40 21 61 21T77 46Q74 34 62 31Q51 41 43 46Z" fill="${h}"/>`,
  long: (h) => `<path d="M44 44Q42 21 60 21T76 44Q72 31 58 28Q52 38 44 44Z" fill="${h}"/>`,
  ponytail: (h) => `<path d="M44 42Q42 22 60 22T76 42Q66 37 62 29Q55 37 44 42Z" fill="${h}"/>`,
  quiff: (h) => `<path d="M44 40Q40 30 46 25Q50 14 66 17Q80 19 76 40Q74 32 70 30Q58 33 48 30Q45 34 44 40Z" fill="${h}"/>`,
  fade: (h) => `<path d="M44 38Q43 20 60 20T76 38Q73 30 60 29T44 38Z" fill="${h}"/>`,
  cap: (h) => `<path d="M44 46Q42 34 45 32H75Q78 34 76 46L73 36H47Z" fill="${h}"/><path d="M43 34Q43 18 60 18T77 34Z" fill="#1d4ed8" stroke="${INK}" stroke-width=".8"/><path d="M42 34Q60 28 88 36Q84 40 70 38Q55 36 42 36Z" fill="#163a9f" stroke="${INK}" stroke-width=".8"/><path d="M60 21l1.7 3.5 3.8.5-2.8 2.6.7 3.8-3.4-1.8-3.4 1.8.7-3.8-2.8-2.6 3.8-.5Z" fill="#fff"/>`,
  officer: (h) => `<path d="M44 44V34H76V44L73 37H47Z" fill="${h}"/><path d="M39 27Q44 15 60 15T81 27Q78 32 76 32H44Q42 32 39 27Z" fill="#4d5b37" stroke="${INK}" stroke-width=".8"/><path d="M43 31H77L75 37Q60 41 45 37Z" fill="#16180f"/><path d="M43 31H77" stroke="#d9ae3c" stroke-width="2"/><path d="M60 18l1.7 3.5 3.8.5-2.8 2.6.7 3.8-3.4-1.8-3.4 1.8.7-3.8-2.8-2.6 3.8-.5Z" fill="#e3bb4b"/>`,
  stetson: (h) => `<path d="M44 46V34H76V46L73 37H47Z" fill="${h}"/><path d="M45 31Q44 11 54 12Q60 16 66 12Q76 11 75 31Z" fill="#efe0bd" stroke="${INK}" stroke-width=".8"/><path d="M45 27H75V32H45Z" fill="#6b4423"/><path d="M28 29Q44 36 60 35T92 29Q84 41 60 41T28 29Z" fill="#e2cf9f" stroke="${INK}" stroke-width=".8"/>`,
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
const BEHIND = new Set(["civil_rights", "populist"]); // props the body stands in front of

function person(id) {
  const L = LOOKS[id];
  const line = `stroke="${INK}" stroke-width=".9"`;
  const limb = (d, color, w) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w + 1.6}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  let s = "";
  // Legs, then shoes
  s += L.skirt
    ? limb("M53 166L52 230", L.skin, 7) + limb("M67 166L68 230", L.skin, 7) + `<path d="M44 138H76L80 180H40Z" fill="${L.skirt}" ${line}/>`
    : `<path d="M44 136H76L74 233H62L60 158L58 233H46Z" fill="${L.legs}" ${line}/>`;
  s += `<path d="M41 241Q41 232 50 231H58V241ZM79 241Q79 232 70 231H62V241Z" fill="${L.shoe}" ${line}/>`;
  // Neck, shirt and jacket
  s += (HAIR_BACK[L.style]?.(L.hair) || "") + `<path d="M54 56H66V76H54Z" fill="${L.skin}"/><path d="M54 62Q60 69 66 62V66Q60 72 54 66Z" fill="#0002"/>`;
  s += `<path d="M50 74L60 71L70 74V142H50Z" fill="${L.shirt}"/>`;
  if (L.tie) s += `<path d="M57.5 76H62.500L61.5 81L64 108L60 114L56 108L58.5 81Z" fill="${L.tie}"/>`;
  if (L.bolo) s += `<path d="M55 74L60 84L65 74M60 84L57 104M60 84L63 104" fill="none" stroke="#3b2415" stroke-width="1.3"/><circle cx="60" cy="85" r="2.8" fill="#3aa39a" stroke="#d8c48a"/>`;
  s += `<path d="M52 72Q40 74 37 82L41 146H57L55 104Z" fill="${L.coat}" ${line}/><path d="M68 72Q80 74 83 82L79 146H63L65 104Z" fill="${L.coat}" ${line}/>`;
  if (L.hoodie) s += `<path d="M47 76Q60 92 73 76Q70 66 60 70Q50 66 47 76Z" fill="#3b4453" ${line}/><path d="M56 84v13M64 84v13" stroke="#e5e7eb" stroke-width="1.2"/><path d="M44 120H56M64 120H76" stroke="#2c3440" stroke-width="1.5"/>`;
  else s += `<path d="M52 72L48 88L56 106M68 72L72 88L64 106" fill="none" stroke="#0005" stroke-width="1.6"/>`;
  if (L.plaid) s += `<path d="M44 78V145M50 84V145M76 78V145M70 84V145M40 94H55M39 110H56M40 126H57M65 94H81M64 110H81M63 126H80" stroke="#f3d9a055" stroke-width="2"/>`;
  if (L.pearls) s += `<path d="M53 73Q60 82 67 73" fill="none" stroke="#fff" stroke-width="2.4" stroke-dasharray=".1 2.8" stroke-linecap="round"/>`;
  if (L.medals) s += `<path d="M67 92h12v3H67zM67 96h12v3H67z" fill="#d9ae3c"/><path d="M69 92v7M73 92v7M77 92v7" stroke="#b3263a" stroke-width="1.8"/><path d="M37 80l11-4M83 80l-11-4" stroke="#d9ae3c" stroke-width="3"/>`;
  else if (id !== "populist") s += `<circle cx="74" cy="93" r="3.3" fill="#fff" stroke="#b91c1c" stroke-width="1.4"/><circle cx="74" cy="93" r="1.2" fill="#1d4ed8"/>`; // campaign pin
  // Arms
  const arm = (d, x, y) => limb(d, L.coat, 10) + `<circle cx="${x}" cy="${y}" r="5" fill="${L.skin}" ${line}/>`;
  const left = id === "populist" ? arm("M41 84L27 72L24 50", 24, 43) : id === "military_leader" ? arm("M41 84L32 108L33 128", 33, 135) : arm("M41 84L33 108L35 128", 35, 135);
  const right = id === "public_organizer" ? arm("M79 84L90 102L88 92", 88, 88) : id === "civil_rights" ? arm("M79 84L94 104L99 112", 100, 112) : ["representative", "tech_mogul"].includes(id) ? arm("M79 84L89 108L86 124", 85, 130) : arm("M79 84L87 108L87 126", 88, 132);
  // Head
  const head = `<ellipse cx="44" cy="46" rx="3" ry="4.5" fill="${L.skin}"/><ellipse cx="76" cy="46" rx="3" ry="4.5" fill="${L.skin}"/><path d="M45 38Q45 24 60 24T75 38V47Q74 64 60 65Q46 64 45 47Z" fill="${L.skin}"/>` +
    (L.beard ? `<path d="M45 46Q46 66 60 67Q74 66 75 46Q72 54 66 53Q60 50 54 53Q48 54 45 46Z" fill="${L.hair}"/>` : "") +
    `<path d="M50 39.500Q53 37.5 56.5 39.500M63.5 39.500Q67 37.5 70 39.5" fill="none" stroke="${L.hair}" stroke-width="1.7" stroke-linecap="round"/><ellipse cx="53.5" cy="44" rx="1.7" ry="2.1" fill="#16131a"/><ellipse cx="66.5" cy="44" rx="1.7" ry="2.1" fill="#16131a"/><circle cx="54.1" cy="43.3" r=".6" fill="#fff"/><circle cx="67.1" cy="43.3" r=".6" fill="#fff"/><path d="M60 45L58.5 50Q60 51.2 61.5 50.5" fill="none" stroke="#0005" stroke-width="1.1"/>` +
    `<path d="M54 55Q60 60.5 66 55Q60 57 54 55Z" fill="#fff" stroke="#6d2b28" stroke-width="1"/>` +
    (L.glasses ? `<g fill="#fff2" stroke="#1b1b22" stroke-width="1.3"><rect x="48" y="40" width="10.5" height="8.5" rx="3"/><rect x="61.5" y="40" width="10.5" height="8.5" rx="3"/><path d="M58.5 43.500h3"/></g>` : "") +
    HAIR_FRONT[L.style](L.hair);
  const body = `<g transform="translate(0 ${-(L.lift || 0)})">${s}${head}${left}${id === "populist" ? "" : BEHIND.has(id) ? "" : PROPS[id]}${right}</g>`;
  return (BEHIND.has(id) ? PROPS[id] : "") + body;
}

const figure = (id) =>
  `<svg class="rally-svg" viewBox="-4 -8 134 256" aria-hidden="true"><ellipse cx="60" cy="241" rx="36" ry="5" fill="#0006"/><g transform="translate(60 241) scale(${LOOKS[id].k}) translate(-60 -241)">${person(id)}</g></svg>`;

const headshot = (id, color) =>
  `<svg class="rally-headshot" viewBox="26 ${6 - (LOOKS[id].lift || 0)} 68 84" style="--seat:${color}" aria-hidden="true">${person(id)}</svg>`;

function seatStrip(players, active, fixedField) {
  const seats = players.map((p, i) => {
    const color = PLAYER_COLORS[i].hex;
    return `<div class="seat-chip ${i === active ? "on" : ""}" style="--seat:${color}">
      <button type="button" class="seat-pick" data-seat-pick="${i}" aria-pressed="${i === active}">
        <b>${e(p.name || PERSONALITY_MAP[p.personalityId]?.name || "Mystery rival")}</b>
        <small>${p.isAI ? "🤖 AI rival" : "👤 Human"} · ${CAREER_MAP[p.careerId].shortName}</small>
      </button>${
        i && !fixedField ? `<button type="button" class="remove-player" data-remove-player="${i}" aria-label="Remove ${e(p.name || "rival")}" title="Remove">×</button>` : ""
      }</div>`;
  });
  if (players.length < PLAYER_COLORS.length)
    seats.push(`<div class="seat-chip seat-add"><b>＋ Add a player</b><div>
      <button type="button" class="btn btn-sm btn-navy" data-add-player="human">👤 Human</button>
      <button type="button" class="btn btn-sm btn-navy" data-add-player="ai">🤖 AI rival</button></div></div>`);
  while (seats.length < PLAYER_COLORS.length) seats.push(`<div class="seat-chip seat-open">Open seat</div>`);
  return `<div class="seat-strip">${seats.join("")}</div>`;
}

export function renderStage(players, ui, fixedField) {
  const active = Math.min(ui.activeSeat || 0, players.length - 1);
  const me = players[active];
  const color = PLAYER_COLORS[active].hex;
  const career = CAREER_MAP[me.careerId];
  const persona = me.isAI ? PERSONALITY_MAP[me.personalityId] : null;
  const figures = CAREERS.map((c) => {
    const here = players.map((p, i) => i).filter((i) => players[i].careerId === c.id);
    const seat = here.includes(active) ? active : here[0];
    const lit = here.length > 0;
    return `<button type="button" class="rally-fig ${lit ? "lit" : ""} ${seat === active ? "on" : ""} ${ui.justPicked === c.id ? "enter" : ""}" ${lit ? `style="--seat:${PLAYER_COLORS[seat].hex}"` : ""} data-pick-career="${c.id}" aria-pressed="${seat === active}" aria-label="${characterOf(c.id).name}, ${c.name}${lit ? `, taken by seat ${seat + 1}` : ""}">
      ${here.length ? `<span class="rally-tags">${here.map((i) => `<i style="background:${PLAYER_COLORS[i].hex}">${i || players[0].isAI ? `Seat ${i + 1}` : "You"}</i>`).join("")}</span>` : ""}
      ${figure(c.id)}
      <span class="rally-sign"><b>${characterOf(c.id).name}</b><small>${c.shortName}</small></span>
    </button>`;
  }).join("");

  return `
    ${seatStrip(players, active, fixedField)}
    <p class="rally-hint">${
      players.length < 2 ? "Tap a candidate to run as them, then add at least one opponent." : `Choosing for <b style="color:${color}">seat ${active + 1}</b>. Tap a candidate, or tap another seat to change who you're choosing for.`
    }</p>
    <div class="rally">
      <div class="rally-bunting" aria-hidden="true"></div>
      <div class="rally-floor">${figures}</div>
    </div>
    <div class="rally-card" style="--seat:${color}">
      <div class="rally-bio">
        ${headshot(career.id, color)}
        <div>
          <h3>${characterOf(career.id).name}</h3>
          <div class="rally-job">${career.icon} ${career.name}</div>
          <p>${BIOS[career.id]}</p>
          <p><b>Starts with:</b> ${career.summary}</p>
          <p><b>${powers[career.id][0]}:</b> ${powers[career.id][1]} every five rounds</p>
        </div>
      </div>
      <div class="rally-controls">
        <label>Name<input type="text" data-setup-name="${active}" value="${e(me.name)}" placeholder="${persona?.name || "Mystery rival"}" maxlength="22" /></label>
        <div class="rally-pair">
          <label>Played by<select data-setup-type="${active}">
            <option value="human" ${me.isAI ? "" : "selected"}>👤 Human</option>
            <option value="ai" ${me.isAI ? "selected" : ""}>🤖 AI rival</option>
          </select></label>
          <label>AI personality<select data-setup-personality="${active}" ${me.isAI ? "" : "disabled"}>
            ${me.isAI ? "" : `<option>For AI rivals</option>`}
            <option value="random">🎲 Surprise me</option>
            ${PERSONALITIES.map((x) => `<option value="${x.id}" ${persona?.id === x.id ? "selected" : ""}>${x.icon} ${x.title}</option>`).join("")}
          </select></label>
        </div>
        <small class="rally-persona">${me.isAI ? persona?.summary || "You'll find out how this rival plays when the race begins." : "You make every decision for this seat."}</small>
        <div class="piece-label">Board piece · ${pieces[me.piece ?? active][1]}</div>
        <div class="piece-picker" style="--player-color:${color}">${pieces.map(([icon, name], i) => `<button type="button" data-piece="${i}" data-seat="${active}" aria-label="${name}" title="${name}" aria-pressed="${i === (me.piece ?? active)}">${icon}</button>`).join("")}</div>
      </div>
    </div>`;
}
