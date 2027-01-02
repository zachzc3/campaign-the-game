// The custom setup's rally stage: one character per career, drawn full length
import { characterOf, pieces, powers } from "../engine/campaign.js";
import { CAREERS, CAREER_MAP } from "../data/careers.js";
import { PERSONALITIES, PERSONALITY_MAP } from "../data/personalities.js";
import { PLAYER_COLORS } from "../engine/state.js";
import { escapeHtml as e } from "./render.js";
import { face, figure } from "./figures.js";
import { token } from "./tokens.js";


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

function seatStrip(players, active, fixedField) {
  const seats = players.map((p, i) => {
    const color = PLAYER_COLORS[i].hex;
    return `<div class="seat-chip ${i === active ? "on" : ""}" style="--seat:${color}">
      <button type="button" class="seat-pick" data-seat-pick="${i}" aria-pressed="${i === active}">
        <span class="seat-token">${token(p.piece ?? i, color)}</span><b>${e(p.name || characterOf(p.careerId).name)}</b>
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
        ${face(career.id, color, 112)}
        <div>
          <h3>${characterOf(career.id).name}</h3>
          <div class="rally-job">${career.icon} ${career.name}</div>
          <p>${BIOS[career.id]}</p>
          <p><b>Starts with:</b> ${career.summary}</p>
          <p><b>${powers[career.id][0]}:</b> ${powers[career.id][1]} every five rounds</p>
        </div>
      </div>
      <div class="rally-controls">
        <label>Name<input type="text" data-setup-name="${active}" value="${e(me.name)}" placeholder="${characterOf(me.careerId).name}" maxlength="22" /></label>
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
        <div class="piece-label">Board piece · ${pieces[me.piece ?? active]}</div>
        <div class="piece-picker" style="--player-color:${color}">${pieces.map((name, i) => `<button type="button" data-piece="${i}" data-seat="${active}" aria-label="${name}" title="${name}" aria-pressed="${i === (me.piece ?? active)}">${token(i, i === (me.piece ?? active) ? color : undefined)}</button>`).join("")}</div>
      </div>
    </div>`;
}
