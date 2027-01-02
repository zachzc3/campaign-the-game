import {stopState} from '../data/table.js'
import {gold,tableBoard,hand} from './table.js'
import {ladder,votes} from '../data/table.js'
import {formats,races} from '../engine/advanced.js'
import {piece} from './studio.js'
import {bar,setup} from './advanced.js'
import {portrait} from "../edition.js";
// Rendering helpers for Setup, Perimeter Board, Sidebar, Deed Cards, Tracker, and Modals

import { BOARD_TILES, CORNER_INDICES, FORKS } from "../data/board.js";
import { PROPERTIES, PROPERTY_MAP, PROPERTY_SETS, getSetProperties, getStateProperties } from "../data/properties.js";
import { REGIONS } from "../data/regions.js";
import { STATES } from "../data/states.js";
import { cast, pieces, powers, forecast } from "../engine/campaign.js";
import { CAREERS, MATE_HOME_BONUS, MATE_MAP, NETWORKING_UPGRADE_COST } from "../data/careers.js";
import { GOAL_APPROVAL, GOAL_MAP, GOAL_SWAP_COST } from "../data/goals.js";
import { NEWS_MAP } from "../data/news.js";
import { CONVENTION_ROUND, getDebateBonus, getMate, roundsToConvention } from "../engine/convention.js";
import { getStoryIn } from "../engine/modifiers.js";
import { getHeadline } from "../engine/news.js";
import { canSwapGoal, getGoal, getGoalProgress } from "../engine/goals.js";
import { PERSONALITIES, PERSONALITY_MAP } from "../data/personalities.js";
import { getLine, getPersonality, getTopGrudge } from "../engine/personality.js";
import {
  PLAYER_COLORS,
  calculatePlayerEV,
  formatMoney,
  getApprovalTier,
  getBuildCost,
  getCompletedSets,
  getCurrentPlayer,
  getFrontrunnerId,
  getMortgageValue,
  REGION_BONUS,
  getFeeFor,
  getRegionBonus,
  getLapIncome,
  getNetworkingIncome,
  getRegionStandings,
  getPlayerById,
  getPlayerProperties,
  getPropertyRent,
  getPurchasePrice,
  getRoundsLeft,
  getStandings,
  getStateControl,
  getUnmortgageCost,
  isOpenTo,
  ownsFullSet,
  possessive,
  previewStateControl,
  verb,
} from "../engine/state.js";
import { canBuildOnProperty, getMilitaryBaseSellValue } from "../engine/rules.js";
import { landingOnRoute, stopsUntilHome, upcomingTiles } from "../engine/routes.js";
import {
  DEBATE_LAST_APPROVAL,
  DEBATE_STEP,
  DEBATE_WIN_APPROVAL,
  getMaxDebateBid,
  roundsToDebate,
} from "../engine/debate.js";
import { getOpeningTip, isUnlocked, unlockRound } from "../engine/opening.js";
import { nextDropoutRound } from "../engine/dropout.js";
import {
  CONTEST_APPROVAL_COST,
  canContest,
  getContestBlock,
  getContestBonuses,
  getContestCost,
  getContestOdds,
  getContestTargets,
  suggestContest,
  previewContest,
} from "../engine/contest.js";
import { renderUSMapSVG } from "./usmap.js";
import { isMuted } from "./audio.js";

// Four corners, two shared edges, and a pair of route lanes down each side
function renderBoardTiles(tiles) {
  const { fec, jail, donor, audit } = CORNER_INDICES;
  const [heartland, coastal] = FORKS;
  const lane = (route, slot, arrow) => `
    <div class="board-strip lane ${slot} region-${route.region}" data-route-strip="${route.id}">
      <div class="lane-name"><span>${arrow}</span> ${route.name}</div>
      ${tiles.slice(route.start, route.start + route.length).join("")}
    </div>`;
  const [midwest, sunbelt] = heartland.routes;
  const [northeast, west] = coastal.routes;
  return `
    <div class="board-corner at-fec">${tiles[fec]}</div>
    <div class="board-strip edge-bottom">${tiles.slice(fec + 1, jail).join("")}</div>
    <div class="board-corner at-jail">${tiles[jail]}</div>
    ${lane(midwest, "left-inner", "↑")}
    ${lane(sunbelt, "left-outer", "↑")}
    <div class="board-corner at-donor">${tiles[donor]}</div>
    <div class="board-strip edge-top">${tiles.slice(donor + 1, audit).join("")}</div>
    <div class="board-corner at-audit">${tiles[audit]}</div>
    ${lane(northeast, "right-inner", "↓")}
    ${lane(west, "right-outer", "↓")}
  `;
}

const CORNER_ART = {
  fec: ["💰", "Payday", () => "FEC Quarter"],
  jail: ["🚔", "Jail", () => "Then pick a route"],
  donor: ["🎉", "Donor Ball", (state) => `Win ${formatMoney(state.donorBallPot)}`],
  audit: ["🔎", "FEC Audit", () => "Then pick a route"],
};

function renderCorner(state, corner) {
  const [icon, name, note] = CORNER_ART[corner];
  return `<div class="corner-icon">${icon}</div><div><div class="corner-name">${name}</div><div class="corner-note">${note(state)}</div></div>`;
}

// Who leads each region, and what leading is worth
function renderRegionBar(state) {
  const bonus = state.options.regionBonus;
  const cards = getRegionStandings(state)
    .map((r) => {
      const leader = r.leaderId ? getPlayerById(state, r.leaderId) : null;
      const shares = state.players
        .map((p) => `<span style="width:${((r.totals[p.id] / r.totalEV) * 100).toFixed(1)}%;background:${p.color}"></span>`)
        .join("");
      return `
        <button class="region-card region-${r.id}" data-region="${r.id}">
          <span class="region-name">${r.name}</span>
          <span class="region-shares">${shares}</span>
          <span class="region-leader">${leader ? `<b style="color:${leader.color}">${leader.careerIcon} ${escapeHtml(leader.name)}</b>${bonus ? ` +${formatMoney(getRegionBonus(state, r.id))}` : ""}` : "No leader"}</span>
        </button>`;
    })
    .join("");
  return `<div class="region-bar">${cards}</div>`;
}

// The story in effect, or the one coming next round. Tapping it explains it.
function renderNewsTicker(state) {
  if (state.phase === "ended") return "";
  const { active, next } = state.news || {};
  const strip = (item, label, cls) => {
    const story = NEWS_MAP[item.id];
    return `
      <button class="news-ticker ${cls}" data-news="${cls}">
        <span class="news-inner">
          <span class="news-label">${label}</span>
          <span><b>${story.icon} ${getHeadline(item)}.</b> ${story.rule}</span>
        </span>
      </button>`;
  };
  const left = active ? active.until - state.round + 1 : 0;
  return (active ? strip(active, left === 1 ? "Last round" : `${left} rounds left`, "live") : "") + (next ? strip(next, "Next round", "soon") : "");
}

export function renderNewsBody(state, item) {
  const story = NEWS_MAP[item.id];
  const chips = item.states
    .map((code) => {
      const control = getStateControl(state, code);
      const owner = control && control !== "mixed" ? getPlayerById(state, control) : null;
      return `<span class="region-state" ${owner ? `style="background:${owner.color};color:#fff"` : ""}>${code} ${STATES[code].ev}</span>`;
    })
    .join("");
  return `
    <div class="front-page">
      <div class="paper-name">The Campaign Courier</div>
      <div class="paper-icon">${story.icon}</div>
      <div class="paper-headline">${getHeadline(item)}</div>
      <div class="paper-rule">${story.rule}</div>
      <div class="paper-when">${item.until ? `Through round ${item.until}` : "Starts next round"}</div>
    </div>
    <div class="region-states">${chips}</div>`;
}

const mateFacts = (mate, homeState) => `
  <span class="mate-good">👍 ${mate.perk}</span>
  <span class="mate-good">🏠 In ${STATES[homeState].name}: you never pay fees, and get +${MATE_HOME_BONUS} on contest rolls.</span>
  <span class="mate-bad">👎 ${mate.drawback}</span>`;

const holderText = (state, player, stateCode) => {
  const control = getStateControl(state, stateCode);
  if (!control) return "Nobody holds it yet";
  return control === player.id ? "You hold it" : `${escapeHtml(getPlayerById(state, control).name)} holds it`;
};

export function renderMateChoices(state, player) {
  const { choices, order } = state.convention;
  const after = order.length - 1;
  const cards = choices
    .map(({ id, homeState, takenBy }) => {
      const mate = MATE_MAP[id];
      const taker = takenBy ? getPlayerById(state, takenBy) : null;
      return `
        <button class="mate-card" data-mate="${id}" ${taker ? "disabled" : ""}>
          <span class="mate-name">${mate.icon} ${mate.name}</span>
          <span class="mate-from">${mate.role} from ${STATES[homeState].name} (${STATES[homeState].ev} EV). ${holderText(state, player, homeState)}.</span>
          ${taker ? `<span class="mate-taken" style="color:${taker.color}">Joined ${escapeHtml(taker.name)}</span>` : mateFacts(mate, homeState)}
        </button>`;
    })
    .join("");
  return `<p style="margin-top:0">Whoever is furthest behind picks first. ${after ? `${after} ${after === 1 ? "candidate picks" : "candidates pick"} after you.` : "You pick last."}</p><div class="mate-choices">${cards}</div>`;
}

export function renderTickets(state) {
  return state.players
    .filter((p) => p.ticket)
    .map((p) => {
      const mate = MATE_MAP[p.ticket.id];
      return `
        <div class="ticket" style="--p-color:${p.color}">
          <div class="ticket-names">${p.careerIcon} ${escapeHtml(p.name)} and ${mate.icon} ${mate.name}</div>
          ${mateFacts(mate, p.ticket.homeState).replace(/you never pay/, "never pays").replace(/ and get /, " and gets ")}
        </div>`;
    })
    .join("");
}

export function renderRegionBody(state, regionId) {
  const region = getRegionStandings(state).find((r) => r.id === regionId);
  const rows = [...state.players]
    .sort((a, b) => region.totals[b.id] - region.totals[a.id])
    .map((p) => `<div class="region-row"><b style="color:${p.color}">${p.careerIcon} ${escapeHtml(p.name)}</b><span>${region.totals[p.id]} EV</span></div>`)
    .join("");
  const states = REGIONS[regionId].states
    .map((code) => {
      const control = getStateControl(state, code);
      const owner = control && control !== "mixed" ? getPlayerById(state, control) : null;
      return `<span class="region-state" ${owner ? `style="background:${owner.color};color:#fff"` : ""}>${code} ${STATES[code].ev}</span>`;
    })
    .join("");
  const rule = state.options.regionBonus
    ? `<p style="font-size:13.5px">Whoever holds the most Electoral Votes here collects an extra <strong>${formatMoney(getRegionBonus(state, regionId))}</strong> each time they pass FEC Quarter. A tie pays nobody.</p>`
    : "";
  return `<div>${rows}</div>${rule}<div class="region-states">${states}</div>`;
}

export function renderDebateBidBody(state, player) {
  const max = getMaxDebateBid(player);
  const rivals = state.players
    .filter((p) => p.id !== player.id && !p.out)
    .map((p) => `<div class="region-row"><b style="color:${p.color}">${p.careerIcon} ${escapeHtml(p.name)}</b><span>${formatMoney(p.cash)} cash, ${p.approval >= 0 ? "+" : ""}${p.approval} approval</span></div>`)
    .join("");
  return `
    <p class="debate-topic">Tonight's topic: <strong>${state.pendingDebate.topic}</strong></p>
    ${getDebateBonus(player) ? `<p class="debate-mate">🤝 With ${getMate(player).name} on your ticket, your bid counts for ${formatMoney(Math.abs(getDebateBonus(player)))} ${getDebateBonus(player) > 0 ? "more" : "less"} (if you bid at all).</p>` : ""}
    <p style="font-size:14px">Bid cash on debate prep in secret. The top bid wins <strong>+${DEBATE_WIN_APPROVAL} Approval</strong>, and last place loses ${-DEBATE_LAST_APPROVAL}. Everyone's bid is spent, win or lose, and goes to the Donor Ball.</p>
    ${rivals}
    <div class="debate-bid">
      <label for="debate-bid">Your bid</label>
      <output id="debate-bid-amount" for="debate-bid">${formatMoney(0)}</output>
      <input type="range" id="debate-bid" min="0" max="${max}" step="${DEBATE_STEP}" value="0" ${max ? "" : "disabled"} />
      <div class="debate-range"><span>${formatMoney(0)}</span><span>${formatMoney(max)} max</span></div>
      <div style="font-size:12.5px">You have ${formatMoney(player.cash)} and ${player.approval >= 0 ? "+" : ""}${player.approval} approval (${getApprovalTier(player.approval).name}).</div>
    </div>`;
}

// Podiums rise one at a time, lowest bid first, so the winner lands last
export function renderDebateResult(state, result) {
  const top = Math.max(1, ...result.entries.map((e) => e.score));
  const podiums = result.entries
    .map((entry, rank) => {
      const p = getPlayerById(state, entry.playerId);
      const change = entry.approvalChange;
      const delay = (result.entries.length - 1 - rank) * 0.7;
      return `
        <div class="podium ${entry.playerId === result.winnerId ? "winner" : ""}" style="--p-color:${p.color};--delay:${delay}s;--height:${40 + Math.round((entry.score / top) * 90)}px">
          <div class="podium-who">${p.careerIcon}<br><b>${escapeHtml(p.name)}</b></div>
          <div class="podium-bid"><strong>${formatMoney(entry.bid)}</strong>${entry.score !== entry.bid ? `<small>counts as ${formatMoney(entry.score)}</small>` : ""}</div>
          <div class="podium-block">${entry.playerId === result.winnerId ? "🏆" : ""}</div>
          <div class="podium-change">${change ? `${change > 0 ? "+" : ""}${change} Approval` : "No change"}</div>
        </div>`;
    })
    .join("");
  const winner = result.winnerId ? getPlayerById(state, result.winnerId) : null;
  const line = winner ? `<b style="color:${winner.color}">${escapeHtml(winner.name)}</b> ${verb(winner, "wins", "win")} the night.` : "Nobody prepared enough, so nobody won.";
  return `<p class="debate-topic">${result.topic}</p><div class="podiums">${podiums}</div><p class="debate-line" style="--delay:${result.entries.length * 0.7}s">${line}</p>`;
}

function describeLanding(state, player, index) {
  const tile = BOARD_TILES[index];
  if (tile.type !== "property") return "";
  const prop = PROPERTY_MAP[tile.propertyId];
  const st = stopState(prop);
  const set = PROPERTY_SETS[prop.setId];
  const setProps = getSetProperties(prop.setId);
  const ownedInSet = setProps.filter((p) => state.ownership[p.id].ownerId === player.id).length;
  const slot = state.ownership[tile.propertyId];
  let status = "";
  if (slot.ownerId === player.id) {
    status = "Yours";
  } else if (slot.ownerId) {
    const owner = getPlayerById(state, slot.ownerId);
    if (slot.mortgaged) status = `${escapeHtml(owner.name)}'s, mortgaged (no charge)`;
    else {
      const fee = getFeeFor(state, player, tile.propertyId);
      status = fee ? `Pay ${escapeHtml(owner.name)} ${formatMoney(fee)}` : `${escapeHtml(owner.name)}'s, but no fee for you`;
    }
  } else if (!isOpenTo(state, player, tile.propertyId)) {
    status = "Not open to you yet";
  } else {
    const price = formatMoney(getPurchasePrice(state, player, tile.propertyId));
    const winsState = previewStateControl(state, prop.id, player.id) === player.id;
    status = `Open for ${price}${winsState ? ` · <strong>wins ${st.ev} EV!</strong>` : ""}`;
  }
  const meta = `<span class="route-meta-tag">${st.ev} EV (${st.propsRequired} prop${st.propsRequired > 1 ? "s" : ""}) · ${set.name.replace(" Set", "")} ${ownedInSet}/${setProps.length}</span>`;
  return `${status}<br>${meta}`;
}

export function renderRouteBody(state, player, fork, steps) {
  const cards = fork.routes
    .map((route) => {
      const props = BOARD_TILES.slice(route.start, route.start + route.length).filter((t) => t.type === "property");
      const owners = props.map((t) => state.ownership[t.propertyId].ownerId);
      const open = owners.filter((id) => !id).length;
      const mine = owners.filter((id) => id === player.id).length;
      const landing = landingOnRoute(player, steps, fork, route.id);
      const detail = describeLanding(state, player, landing);
      return `
        <button class="route-card" data-route="${route.id}" data-landing="${landing}">
          <span class="route-name">${route.name}</span>
          <span class="route-landing">You land on <strong>${escapeHtml(BOARD_TILES[landing].fullName)}</strong>${detail ? `<br>${detail}` : ""}</span>
          <span class="route-facts">${route.length} spaces long<br>${open} open, ${mine} yours, ${props.length - open - mine} held by rivals</span>
        </button>`;
    })
    .join("");
  return `<p style="margin-top:0">You rolled <strong>${steps}</strong>. Which way? <span style="color:var(--muted);font-size:12px">(Hover a route to preview it on the board)</span></p><div class="route-choices">${cards}</div>`;
}

export function renderSetupScreen(setupPlayers, setupOptions, savedMeta = null, uiState = {}) {
  const count = setupPlayers.length;
  const fixedField = setupOptions.advanced && setupOptions.format === "king"; // that format always has four
  const activePreset = uiState.activePreset || "";
  const advancedOpen = Boolean(uiState.advancedOpen);
  const playerCards = setupPlayers
    .map((p, idx) => {
      const color = PLAYER_COLORS[idx];
      const career = CAREERS.find((c) => c.id === p.careerId) || CAREERS[0];
      return `
        <div class="setup-player" style="--player-color: ${color.hex}">
          <div class="setup-player-head">
            <span>Candidate ${idx + 1}</span>
            <span class="setup-player-tag"><span style="color:${color.hex}">● ${color.name}</span>${
              idx && !fixedField ? `<button type="button" class="remove-player" data-remove-player="${idx}" aria-label="Remove candidate ${idx + 1}" title="Remove">×</button>` : ""
            }</span>
          </div>
          ${p.isAI ? "" : `<select data-character="${idx}" aria-label="Choose a character">
            <option value="">Custom candidate</option>
            ${cast.map(([name,careerId,piece],i) => `<option value="${i}" ${p.name===name && p.careerId===careerId ? "selected":""}>${pieces[piece][0]} ${name} · ${CAREERS.find(c=>c.id===careerId).name}</option>`).join("")}
          </select>`}
          <input type="text" data-setup-name="${idx}" value="${escapeHtml(p.name)}" placeholder="${p.isAI ? PERSONALITY_MAP[p.personalityId]?.name || "Mystery rival" : "Candidate Name"}" maxlength="22" />
          <div class="setup-player-row">
            <select data-setup-type="${idx}" aria-label="Player type">
              <option value="human" ${!p.isAI ? "selected" : ""}>👤 Human</option>
              <option value="ai" ${p.isAI ? "selected" : ""}>🤖 AI Rival</option>
            </select>
            ${
              p.isAI
                ? `<select data-setup-personality="${idx}" aria-label="Personality">
              <option value="random">🎲 Surprise me</option>
              ${PERSONALITIES.map((x) => `<option value="${x.id}" ${x.id === p.personalityId ? "selected" : ""}>${x.icon} ${x.title}</option>`).join("")}
            </select>`
                : ""
            }
          </div>
          <div class="piece-label">Board piece · ${pieces[p.piece ?? idx][1]}</div>
          <div class="piece-picker">${pieces.map(([icon,name],i) => `<button type="button" data-piece="${i}" data-seat="${idx}" aria-label="${name}" title="${name}" aria-pressed="${i === (p.piece ?? idx)}">${icon}</button>`).join("")}</div>
          <div class="piece-label">Candidate career</div>
          <select data-setup-career="${idx}" aria-label="Candidate career">
            ${CAREERS.map(
              (c) => `<option value="${c.id}" ${c.id === p.careerId ? "selected" : ""}>${c.icon} ${c.name}</option>`
            ).join("")}
          </select>
          <div class="career-preview">${career.summary}</div>
          <div class="career-preview"><b>${powers[career.id][0]}</b> · ${powers[career.id][1]} every five rounds</div>
          ${p.isAI ? `<div class="career-preview">${PERSONALITY_MAP[p.personalityId]?.summary || "You'll meet this rival when the race begins."}</div>` : ""}
        </div>
      `;
    })
    .join("");

  const resumeHTML = savedMeta
    ? `
      <div class="resume-banner">
        <span>💾 <strong>Saved campaign found</strong> — Round ${savedMeta.round} (${savedMeta.players} players, target ${savedMeta.targetEV} EV)</span>
        <div style="display:flex;gap:8px">
          <button class="btn btn-sm btn-emerald" id="btn-resume-save">Resume Game →</button>
          <button class="btn btn-sm btn-ghost" id="btn-clear-save">Discard</button>
        </div>
      </div>
    `
    : "";

  const careerCatalog = CAREERS.map(
    (c) => `
      <div class="career-mini">
        <strong>${c.icon} ${c.name}</strong>
        ${c.summary}
      </div>
    `
  ).join("");

  return `
    <div class="setup-shell">
      <div class="hero">
        <span class="hero-badge">Custom Campaign</span>
        <h1>Campaign: The Game</h1>
        <p>Court endorsements across all 50 states and Washington D.C. ${setupOptions.tabletop===false?"Collect 63 endorsements across 25 sets":"Win states across 63 endorsements and 14 property sets"}, dodge Leaks &amp; October Surprises, and be the first candidate to <strong>270 Electoral Votes</strong>—or lead the count on Election Day.</p>
      </div>

      <div class="setup-card">
        <div class="boards5"><label>Board<select id="board5"><option value="table">Tabletop · 80 spaces</option><option value="legacy" ${setupOptions.tabletop===false?'selected':''}>Legacy · 80 spaces</option></select></label>
        ${setupOptions.tabletop===false?'Original forked routes and 63 offices':`<label><input type="checkbox" id="gold5" ${setupOptions.gold===false?'':'checked'}> Gold Campaign Die</label><small>Nationwide from turn one · 4 airports · 17 coalitions</small>`}</div>
        ${setup(setupOptions)}
        <div class="edition"><button class="btn" id="homeMenu">← Menu</button>
        <label ${setupOptions.advanced?'style="display:none"':""}>Electoral map <select id="year">${[2008,2016,2024].map(y=>`<option ${(setupOptions.year||2016)===y?'selected':''}>${y}</option>`).join('')}</select></label>
        <label>Challenge seed <input id="seed" maxlength="32" placeholder="Optional" value="${escapeHtml(setupOptions.seed||'')}"></label><small id="duration">Use the same seed and settings to replay a deal.</small></div>
        ${resumeHTML}

        <div class="setup-controls">
          <div>
            <strong>Candidates &amp; Match Preset</strong>
            <div style="font-size:12px;color:var(--muted)">Play solo vs. AI bots or local pass-and-play</div>
          </div>
          <div class="setup-control-pills">
            <div class="count-pills setup-presets">
              <button class="pill-btn ${activePreset === "classic" ? "active" : ""}" data-preset="classic" title="Standard 270 EV race with all core mechanics">🏛️ Classic 270</button>
              <button class="pill-btn ${activePreset === "blitz" ? "active" : ""}" data-preset="blitz" title="45-round race to 270 with 3 starter endorsements and Fast speed">⚡ Blitz</button>
              <button class="pill-btn ${activePreset === "chaos" ? "active" : ""}" data-preset="chaos" title="Cutthroat AI, 30-round clock, Auctions, News, Contests & Scrutiny">🔥 Chaos Mode</button>
            </div>
          </div>
        </div>

        <div class="setup-options-grid setup-options-core">
          <div class="opt-group">
            <label for="opt-mode">Game Mode</label>
            <select id="opt-mode">
              <option value="standard" ${setupOptions.mode === "standard" ? "selected" : ""}>Standard (270 EV, full race)</option>
              <option value="blitz" ${setupOptions.mode === "blitz" ? "selected" : ""}>Blitz (270 EV + 3 starter props)</option>
            </select>
          </div>
          <div class="opt-group">
            <label for="opt-ai-diff">AI Difficulty</label>
            <select id="opt-ai-diff">
              <option value="casual" ${setupOptions.aiDifficulty === "casual" ? "selected" : ""}>Casual</option>
              <option value="competitive" ${setupOptions.aiDifficulty === "competitive" ? "selected" : ""}>Competitive</option>
              <option value="cutthroat" ${setupOptions.aiDifficulty === "cutthroat" ? "selected" : ""}>Cutthroat</option>
            </select>
          </div>
          <div class="opt-group">
            <label for="opt-speed">Turn Speed</label>
            <select id="opt-speed">
              <option value="normal" ${setupOptions.speed === "normal" ? "selected" : ""}>Normal (animated)</option>
              <option value="fast" ${setupOptions.speed === "fast" ? "selected" : ""}>Fast</option>
            </select>
          </div>
          <div class="opt-group">
            <label for="opt-hints">Guided Hints</label>
            <select id="opt-hints">
              <option value="on" ${setupOptions.guidedHints !== false ? "selected" : ""}>On (contextual tips)</option>
              <option value="off" ${setupOptions.guidedHints === false ? "selected" : ""}>Off</option>
            </select>
          </div>
        </div>

        <details class="setup-advanced" id="setup-advanced" ${advancedOpen ? "open" : ""}>
          <summary>⚙️ Custom Match Rules (Election Day, Swing States, Contests, Debates, News &amp; more)</summary>
          <div class="setup-options-grid">
            <div class="opt-group">
              <label for="opt-election">Election Day</label>
              <select id="opt-election">
                ${[30, 45, 60, 90]
                  .map((n) => `<option value="${n}" ${setupOptions.electionRound === n ? "selected" : ""}>After ${n} rounds</option>`)
                  .join("")}
                <option value="0" ${!setupOptions.electionRound ? "selected" : ""}>Off (no time limit)</option>
              </select>
            </div>
            <div class="opt-group">
              <label for="opt-swing">Swing States</label>
              <select id="opt-swing">
                <option value="on" ${setupOptions.swingStates ? "selected" : ""}>On (most endorsements wins)</option>
                <option value="off" ${!setupOptions.swingStates ? "selected" : ""}>Off (must own them all)</option>
              </select>
            </div>
            <div class="opt-group">
              <label for="opt-home">Home States</label>
              <select id="opt-home">
                <option value="on" ${setupOptions.homeStart ? "selected" : ""}>On (draw a home state)</option>
                <option value="off" ${!setupOptions.homeStart ? "selected" : ""}>Off (start at FEC Quarter)</option>
              </select>
            </div>
            <div class="opt-group">
              <label for="opt-contests">Contests</label>
              <select id="opt-contests">
                <option value="on" ${setupOptions.contests ? "selected" : ""}>On (fight for endorsements)</option>
                <option value="off" ${!setupOptions.contests ? "selected" : ""}>Off</option>
              </select>
            </div>
            <div class="opt-group">
              <label for="opt-debates">Debates</label>
              <select id="opt-debates">
                <option value="on" ${setupOptions.debates ? "selected" : ""}>On (every 10 rounds)</option>
                <option value="off" ${!setupOptions.debates ? "selected" : ""}>Off</option>
              </select>
            </div>
            <div class="opt-group">
              <label for="opt-regions">Region Bonus</label>
              <select id="opt-regions">
                <option value="on" ${setupOptions.regionBonus ? "selected" : ""}>On (+${formatMoney(REGION_BONUS)} a lap)</option>
                <option value="off" ${!setupOptions.regionBonus ? "selected" : ""}>Off</option>
              </select>
            </div>
            <div class="opt-group">
              <label for="opt-goals">Secret Goals</label>
              <select id="opt-goals">
                <option value="on" ${setupOptions.secretGoals ? "selected" : ""}>On (hidden side missions)</option>
                <option value="off" ${!setupOptions.secretGoals ? "selected" : ""}>Off</option>
              </select>
            </div>
            <div class="opt-group">
              <label for="opt-mates">Running Mates</label>
              <select id="opt-mates">
                <option value="on" ${setupOptions.runningMates ? "selected" : ""}>On (convention in round ${CONVENTION_ROUND})</option>
                <option value="off" ${!setupOptions.runningMates ? "selected" : ""}>Off</option>
              </select>
            </div>
            <div class="opt-group">
              <label for="opt-news">Breaking News</label>
              <select id="opt-news">
                <option value="on" ${setupOptions.mapNews ? "selected" : ""}>On (headlines change the map)</option>
                <option value="off" ${!setupOptions.mapNews ? "selected" : ""}>Off</option>
              </select>
            </div>
            <div class="opt-group">
              <label for="opt-auctions">Auctions on Pass</label>
              <select id="opt-auctions">
                <option value="on" ${setupOptions.auctions ? "selected" : ""}>Enabled (bid on passed tiles)</option>
                <option value="off" ${!setupOptions.auctions ? "selected" : ""}>Disabled</option>
              </select>
            </div>
            <div class="opt-group">
              <label for="opt-scrutiny">Frontrunner Scrutiny</label>
              <select id="opt-scrutiny">
                <option value="on" ${setupOptions.frontrunnerScrutiny !== false ? "selected" : ""}>On (+1 contest bonus vs. runaway leader)</option>
                <option value="off" ${setupOptions.frontrunnerScrutiny === false ? "selected" : ""}>Off</option>
              </select>
            </div>
          </div>
        </details>

        <div class="players-grid">${playerCards}${
          count < PLAYER_COLORS.length
            ? `<div class="add-player">
                <strong>＋ Add a player</strong>
                <div class="add-player-choices">
                  <button type="button" class="btn btn-navy" data-add-player="human">👤 Human</button>
                  <button type="button" class="btn btn-navy" data-add-player="ai">🤖 AI rival</button>
                </div>
                <small>${count === 1 ? "Add at least one opponent to start." : `${count} of ${PLAYER_COLORS.length} seats filled`}</small>
              </div>`
            : ""
        }</div>

        <div class="start-bar">
          <button class="btn btn-primary btn-lg" id="btn-start-game" ${count < 2 ? 'disabled title="Add at least one opponent first"' : ""}>Launch Campaign →</button>
          <div class="start-bar-secondary">
            <button class="btn btn-ghost" id="btn-open-decks">Customize Decks (${setupOptions.disabledCards.length ? `${setupOptions.disabledCards.length} off` : "All on"})</button>
            <button class="btn btn-ghost" id="btn-open-rules">Read Rulebook</button>
          </div>
        </div>
      </div>

      <details class="career-catalog-wrap">
        <summary>📖 Compare All 8 Candidate Archetypes</summary>
        <div class="career-catalog">${careerCatalog}</div>
      </details>
    </div>
  `;
}

// Live Race-to-270 horizontal progress strip shown right under the header
function renderRaceStrip(state) {
  const standings = getStandings(state);
  const pills = standings
    .map(({ p, ev }) => {
      const pct = Math.min(100, Math.round((ev / state.targetEV) * 100));
      return `
        <div class="race-pill" style="--p-color:${p.color}">
          <span class="race-pill-head">
            <span class="race-dot"></span>
            <span class="race-name">${escapeHtml(p.name)}</span>
            <strong>${ev}</strong>
          </span>
          <span class="race-track"><span style="width:${pct}%"></span></span>
        </div>`;
    })
    .join("");
  return `
    <div class="race-strip" aria-label="Electoral Vote Race to ${state.targetEV}">
      <span class="race-target-tag">🏁 Race to ${state.targetEV} EV</span>
      <div class="race-pills">${pills}</div>
      <button type="button" id="motion">${state.options.speed==='instant'?'Animate':'Skip moves'}</button>
      <div class="national" aria-label="Electoral votes out of ${state.options.year===1960?537:538}">${standings.map(({p,ev})=>`<i style="background:${p.color};width:${ev/(state.options.year===1960?537:538)*100}%"></i>`).join('')}<b style="left:${state.targetEV/(state.options.year===1960?537:538)*100}%" title="${state.targetEV} to win"></b></div>
    </div>`;
}

// Contextual one-time campaign tip (non-blocking, dismissible)
function getActiveGuidedHint(state, current) {
  if (state.options?.guidedHints === false || state.phase !== "rolling") return null;
  const shown = state.hintsShown || {};
  const humans = state.players.filter((p) => !p.isAI);
  const viewer = !current.isAI ? current : humans.length === 1 ? humans[0] : null;
  if (!viewer) return null;

  const lesson = [
    state.options.compact ? "Roll and move clockwise around the board. Select a state to inspect its endorsement." :
    "Roll normally or use Campaign Actions to preview stops and charter a detour. Select a state on the map to inspect endorsements.",
    state.options.compact ? "Check the EV preview before buying. One endorsement wins every state on its stop." :
    "Check the EV preview before buying. A multi-endorsement state pays no votes while any office is open.",
    "Open Campaign HQ for your career power or a donor decision. Approval affects contests and can change prices."
  ][state.round - 1];
  if (lesson && !shown["lesson"+state.round]) return {id:"lesson"+state.round, text:"💡 "+lesson};
  const frontrunnerId = getFrontrunnerId(state);
  if (frontrunnerId && !shown.frontrunner) {
    const leader = getPlayerById(state, frontrunnerId);
    return {
      id: "frontrunner",
      text: `🔦 Frontrunner Scrutiny active: ${leader.name} crossed ${Math.round(state.targetEV * 0.7)} EV with a wide lead—challengers now get +1 on Contest rolls against ${leader.name === "You" ? "you" : leader.name}.`,
    };
  }
  const ownedSets = [...new Set(getPlayerProperties(state, viewer.id).map((p) => p.setId))].filter((sid) =>
    ownsFullSet(state, viewer.id, sid)
  );
  if (ownedSets.length > 0 && !shown.first_set) {
    return {
      id: "first_set",
      text: "💡 You completed a color set! Land on that set or any corner square (FEC Quarter, Jail, Donor Ball, Audit) to build Campaign Centers.",
    };
  }
  if (!viewer.firstLap && state.options.homeStart && state.options.contests && !shown.contests_unlocked) {
    return {
      id: "contests_unlocked",
      text: "💡 Home Loop complete! Nationwide buying and ⚔️ Contests are now unlocked.",
    };
  }
  if (viewer.firstLap && state.options.homeStart && !shown.lap1) {
    return {
      id: "lap1",
      text: `💡 Home Loop: buy endorsements in the ${REGIONS[viewer.homeRegion].name} ${state.options.mode === "blitz" ? "until round 4 at the latest" : "until you circle back to " + STATES[viewer.homeState].name} to unlock the entire map.`,
    };
  }
  return null;
}

// Late in a stalled game, point at the one contest most likely to break it open.
// Closing the tip hides it for five rounds.
function getContestTip(state, current) {
  if (state.options?.guidedHints === false || current.isAI) return null;
  const closed = state.hintsShown?.contest;
  if (closed && state.round - closed < 5) return null;
  const pick = suggestContest(state, current);
  if (!pick) return null;
  const name = stopState(PROPERTY_MAP[pick.propertyId]).name;
  const owner = getPlayerById(state, pick.ownerId).name;
  return {
    propertyId: pick.propertyId,
    text: `⚔️ ${pick.wins ? `Contest ${name} to reach ${state.targetEV}.` : `Few stops are left. Contest ${owner} for ${name} to gain ${pick.gain} EV.`} ${Math.round(pick.odds * 100)}% chance, costs ${formatMoney(pick.cost)} and ${CONTEST_APPROVAL_COST} approval.`,
  };
}

function getBuildActionInfo(state, player) {
  if (player.isAI || state.phase === "ended") {
    return { enabled: false, label: "🏗️ Build Centers", sub: "", tooltip: "Wait for your turn", hint: "" };
  }
  const ownedSets = [...new Set(getPlayerProperties(state, player.id).map((p) => p.setId))].filter((sid) =>
    ownsFullSet(state, player.id, sid)
  );
  if (ownedSets.length === 0) {
    return {
      enabled: false,
      label: "🏗️ Build Centers",
      sub: "Need full color set",
      tooltip: "Own all endorsements sharing a color band to unlock Campaign Centers",
      hint: "",
    };
  }
  const anyBuildable = PROPERTIES.some((prop) => canBuildOnProperty(state, player.id, prop.id).ok);
  if (anyBuildable) {
    return {
      enabled: true,
      label: "🏗️ Build Centers ✨",
      sub: "Ready to build",
      tooltip: "You can build Campaign Centers or an HQ right now!",
      hint: "",
    };
  }
  const currentTile = BOARD_TILES[player.position];
  const onCorner = currentTile.type === "corner";
  const onOwnedSet =
    currentTile.type === "property" && ownedSets.includes(PROPERTY_MAP[currentTile.propertyId].setId);
  if (!onCorner && !onOwnedSet) {
    return {
      enabled: true,
      label: "🏗️ Build / Sell",
      sub: "Stand on set/corner",
      tooltip: "You own a complete set! Stand on that set or any corner square to build (click to inspect/sell)",
      hint: "💡 Own a full set — land on that set or any corner square to build Centers.",
    };
  }
  return {
    enabled: true,
    label: "🏗️ Build / Sell",
    sub: "",
    tooltip: "View your complete sets, building costs, or sell structures",
    hint: "",
  };
}

function renderMobileTrailStrip(state, current) {
  const indices = [current.position, ...upcomingTiles(current, 6)];
  const chips = indices
    .map((idx, step) => {
      const tile = BOARD_TILES[idx];
      let badge = "";
      let accent = "#475569";
      if (tile.type === "property") {
        const prop = PROPERTY_MAP[tile.propertyId];
        accent = PROPERTY_SETS[prop.setId].color;
        const slot = state.ownership[tile.propertyId];
        const owner = slot.ownerId ? getPlayerById(state, slot.ownerId) : null;
        badge = owner
          ? `<span class="trail-owner" style="background:${owner.color}">${escapeHtml(owner.name)}</span>`
          : !isOpenTo(state, current, prop.id)
          ? `<span class="trail-owner muted">Locked</span>`
          : `<span class="trail-owner open">${formatMoney(getPurchasePrice(state, current, prop.id))}</span>`;
      } else {
        badge = `<span class="trail-owner muted">${tile.type === "corner" ? "Corner" : tile.type==="airport"?"Airport":"Card"}</span>`;
      }
      return `
        <button type="button" class="trail-chip ${step === 0 ? "now" : ""}" style="--chip-accent:${accent}" data-tile-index="${idx}">
          <span class="trail-step">${step === 0 ? "NOW" : `+${step}`}</span>
          <strong class="trail-name">${escapeHtml(tile.label)}</strong>
          ${badge}
        </button>`;
    })
    .join("");
  return `
    <div class="mobile-trail">
      <div class="mobile-trail-head">
        <span>📍 ${escapeHtml(possessive(current))} Trail</span>
        <span style="color:var(--muted);font-weight:600">Tap any stop to inspect</span>
      </div>
      <div class="mobile-trail-strip">${chips}</div>
    </div>`;
}

export function renderGameShell(state, uiState = {}) {
  const current = getCurrentPlayer(state);
  // The action panel keeps showing the human's buttons during a rival's turn, so it never changes height
  const seat = current.isAI ? state.players.find((p) => !p.isAI && !p.out) || current : current;
  const lapIncome = getLapIncome(state, current);
  const debateIn = roundsToDebate(state);
  const dropAt = nextDropoutRound(state);
  const dropIn = dropAt !== null && state.players.filter((p) => !p.out).length > 2 ? dropAt - state.round : null;
  const conventionIn = roundsToConvention(state);
  const sidebarTab = uiState.sidebarTab || "rivals";
  const mobileTab = uiState.mobileTab || "map";
  const diceRolling = Boolean(uiState.diceRolling);
  const hoppingPlayerId = uiState.hoppingPlayerId || null;
  const frontrunnerId = getFrontrunnerId(state);

  const canUpgradeNet =
    !current.isAI &&
    state.phase !== "ended" &&
    current.laps >= 1 &&
    current.networking < 3 &&
    current.cash >= NETWORKING_UPGRADE_COST[current.networking];

  const netTooltip = current.isAI
    ? "Wait for your turn"
    : current.networking >= 3
    ? "Networking is already at maximum Level 3"
    : current.laps < 1
    ? "Complete 1 FEC Quarter payday to unlock Networking upgrades"
    : current.cash < NETWORKING_UPGRADE_COST[current.networking]
    ? `Need ${formatMoney(NETWORKING_UPGRADE_COST[current.networking])} to upgrade Networking`
    : `Upgrade Networking to Level ${current.networking + 1}`;

  const netSub = seat.networking >= 3
    ? "Max level"
    : seat.laps < 1
    ? "After 1st Payday"
    : seat.cash < NETWORKING_UPGRADE_COST[seat.networking]
    ? `Need ${formatMoney(NETWORKING_UPGRADE_COST[seat.networking])}`
    : formatMoney(NETWORKING_UPGRADE_COST[seat.networking]);

  const tradeDisabled =
    current.isAI || current.tradedThisTurn || current.tradePermits <= 0 || state.phase === "ended";
  const tradeTooltip = current.isAI
    ? "Wait for your turn"
    : current.tradedThisTurn
    ? "Limit 1 trade per turn"
    : current.tradePermits <= 0
    ? "No Trade Permits remaining"
    : "Propose a trade with another candidate";

  const tradeSub = seat.tradedThisTurn
    ? "1 per turn"
    : seat.tradePermits <= 0
    ? "No permits left"
    : `${seat.tradePermits} permit${seat.tradePermits === 1 ? "" : "s"}`;

  // On a human's first lap, fade the open endorsements they can't buy yet
  const lapViewer = !current.isAI ? current : state.players.find((p) => !p.isAI);

  const tiles = state.options.tabletop?[]:BOARD_TILES.map((tile, idx) => {
    const tokens = state.players.filter((p) => p.position === idx && !p.out);
    const isActivePos = current.position === idx;

    let extraClass = tile.type;
    let inner = "";
    let style = "";
    let setAttr = "";

    if (tile.type === "corner") {
      extraClass += ` ${tile.corner}`;
      inner = renderCorner(state, tile.corner);
    } else if (tile.type === "property") {
      const prop = PROPERTY_MAP[tile.propertyId];
      const set = PROPERTY_SETS[prop.setId];
      const slot = state.ownership[tile.propertyId];
      const owner = slot.ownerId ? getPlayerById(state, slot.ownerId) : null;
      setAttr = ` data-tile-set="${prop.setId}"`;
      if (owner) {
        extraClass += " owned";
        style = ` style="--owner:${owner.color};--owner-light:${owner.colorLight}"`;
      }
      if (slot.mortgaged) extraClass += " mortgaged";
      if (!owner && lapViewer && !isOpenTo(state, lapViewer, prop.id)) extraClass += " locked";
      const homeOf = state.players.find((p) => p.homeState === prop.state);
      const story = getStoryIn(state, prop.state);
      if (story) extraClass += " in-news";
      const pips = slot.hasHQ ? "★" : slot.centers > 0 ? "▪".repeat(slot.centers) : "";
      inner = `
        <div class="tile-bar" style="background:${set.color}"></div>
        <div class="tile-icon" title="${stopState(prop).name}"><svg width="17" height="15" viewBox="0 0 24 20" fill="currentColor"><path d="${prop.role==='governor'?'M1 6L12 0L23 6V8H1ZM3 9H6V16H3ZM10 9H14V16H10ZM18 9H21V16H18ZM1 17H23V20H1Z':'M1 20V9H7V20ZM9 20V2H15V20ZM17 20V6H23V20Z'}"/></svg></div>
        <div class="tile-label">${stopState(prop).propsRequired === 1 ? prop.state : prop.shortName}</div>
        <div class="tile-ev">${stopState(prop).ev}<small> EV</small></div>
        ${slot.militaryBase ? `<div class="tile-base" title="Military Base (+10% rent)">🎖</div>` : ""}
        ${pips ? `<div class="tile-pips" style="color:${owner ? owner.color : "#111"}" title="${slot.hasHQ ? "Campaign HQ" : `${slot.centers} Center(s)`}">${pips}</div>` : ""}
        ${homeOf ? `<div class="tile-home" title="Home state of ${escapeHtml(homeOf.name)}">🏠</div>` : ""}
        ${story ? `<div class="tile-news" title="${story.rule}">${story.icon}</div>` : ""}
      `;
    } else {
      const [icon, label] = { leak: ["📰", "Leak"], october: ["🎃", "October"], special: ["⚡", "Special"] }[tile.type];
      inner = `<div class="tile-icon">${icon}</div><div class="tile-label">${label}</div>`;
    }

    const tokenHTML = tokens.length
      ? `<div class="tile-tokens">${tokens
          .map(
            (t) =>
              `<span data-pawn="${t.id}" class="token ${hoppingPlayerId === t.id ? "hopping" : ""}" style="background:${t.color}" title="${escapeHtml(t.name)}">${piece(t)}</span>`
          )
          .join("")}</div>`
      : "";

    return `
      <div class="tile ${extraClass} ${isActivePos ? "active-pos" : ""}"${style}${setAttr} data-tile-index="${idx}" title="${escapeHtml(tile.fullName)}">
        ${inner}
        ${tokenHTML}
      </div>
    `;
  });

  const [d1, d2, d3] = state.lastDice;
  const diceStale = !current.isAI && !state.rolledThisTurn && !diceRolling && !uiState.moving && state.phase === "rolling";

  const makeTurnActions = (compact = false) => {
    if (state.phase === "pregame") {
      return `<span style="font-size:12.5px;font-weight:700;color:var(--muted)">Resolving pre-game bonuses…</span>`;
    }
    if (state.phase === "ended") {
      const winner = getPlayerById(state, state.winnerId);
      return `<button class="btn btn-primary btn-sm" data-turn-action="show-victory">🏆 ${escapeHtml(winner?.name || "")}</button>
        <button class="btn btn-ghost btn-sm" data-turn-action="replay-night">📺 Replay</button>`;
    }
    if (current.isAI) {
      return `<span style="font-size:12.5px;font-weight:700;color:var(--muted)">🤖 ${escapeHtml(current.name)} is campaigning…</span>`;
    }
    if (diceRolling) {
      return `<span style="font-size:12.5px;font-weight:700;color:var(--muted)">Rolling…</span>`;
    }
    if (uiState.moving) {
      return `<span style="font-size:12.5px;font-weight:700;color:var(--muted)">Moving…</span>`;
    }
    if (!state.rolledThisTurn) {
      if (current.inJail) {
        return `
          <button class="btn btn-crimson btn-sm" data-turn-action="jail-pay" ${current.cash < 50 ? "disabled" : ""}>${state.options.tabletop?"Legal fees":"Bail"} $50M</button>
          ${current.pardonCards > 0 ? `<button class="btn btn-emerald btn-sm" data-turn-action="jail-pardon">Pardon (${current.pardonCards})</button>` : ""}
          <button class="btn btn-primary btn-sm" data-turn-action="roll">Roll Doubles</button>
        `;
      }
      return `<button class="btn btn-primary ${compact ? "btn-sm" : ""}" data-turn-action="roll">🎲 Roll Dice${compact ? "" : ` <kbd class="keycap">Space</kbd>`}</button>`;
    }
    return `<button class="btn btn-navy ${compact ? "btn-sm" : ""}" data-turn-action="end-turn">End Turn →${compact ? "" : ` <kbd class="keycap">Space</kbd>`}</button>`;
  };

  const sidebarPlayers = state.players
    .map((p) => {
      const { ev, statesWon } = calculatePlayerEV(state, p.id);
      const pct = Math.min(100, Math.round((ev / state.targetEV) * 100));
      const isCur = p.id === current.id;
      const persona = getPersonality(p);
      const grudge = getTopGrudge(p);
      const mate = getMate(p);
      const stopsLeft = p.firstLap ? stopsUntilHome(p) : 0;
      return `
        <div class="player-card ${isCur ? "active" : ""} ${p.out ? "out" : ""}" style="--p-color:${p.color}">
          <div class="pc-top">
            <div>
              <div class="pc-name">${p.brand?.face?`<span class="mini4">${portrait(p,{id:p.brand.face})}</span> ${escapeHtml(p.brand.pin)}`:persona ? `<span class="mini4">${portrait(p,persona)}</span>` : pieces[p.piece ?? p.index]?.[0] || p.careerIcon} ${escapeHtml(p.name)} ${p.isAI ? "<small>(AI)</small>" : ""}</div>
              ${p.brand?.slogan?`<small>${escapeHtml(p.brand.slogan)}</small>`:""}<div class="pc-career">${p.out ? `Dropped out at Super Tuesday (round ${p.outRound})` : `${p.careerName} • ${statesWon.length} state${statesWon.length === 1 ? "" : "s"} won`}</div>
            </div>
            <div class="pc-ev" data-score="${p.id}">${ev} / ${state.targetEV}</div>
          </div>
          <div class="ev-bar"><span style="width:${pct}%"></span></div>
          <details class="stats-fold"><summary>${formatMoney(p.cash)} · ${p.approval} approval · Details</summary><div class="pc-stats">
            <span title="Available campaign cash">💰 ${formatMoney(p.cash)}</span>
            <span title="FEC Quarter payday income">📶 Net Lv.${p.networking} (${formatMoney(getNetworkingIncome(p, state))}/lap)</span>
            <span title="Approval changes endorsement prices and contest rolls">📊 ${p.approval >= 0 ? "+" : ""}${p.approval} (${getApprovalTier(p.approval).name})</span>
            <span title="FEC Quarter paydays completed">💵 ${p.laps} Payday${p.laps === 1 ? "" : "s"}</span>
            <span title="Trade Permits remaining">🤝 ${p.tradePermits} Permit${p.tradePermits === 1 ? "" : "s"}</span>
          </div>
          </details><div class="pc-badges">
            ${frontrunnerId === p.id ? `<span class="mini-badge grudge" title="Crossed 70% target EV with a wide lead: challengers get +1 on Contest rolls">🔦 Frontrunner</span>` : ""}
            ${persona ? `<span class="mini-badge" title="${persona.summary}">${persona.icon} ${persona.title}</span>` : ""}
            ${grudge ? `<span class="mini-badge grudge" title="Grudges make a bot likelier to contest that rival and harder to trade with">${grudge.level >= 4 ? "🤬 Furious" : grudge.level >= 2 ? "😠 Angry" : "😒 Annoyed"} at ${escapeHtml(getPlayerById(state, grudge.rivalId).name.replace(/^You$/, "you"))}</span>` : ""}
            ${p.goalsDone?.length ? `<span class="mini-badge goal" title="Finished: ${p.goalsDone.map((id) => GOAL_MAP[id].name).join(", ")}">🎯 ${p.goalsDone.length} goal${p.goalsDone.length > 1 ? "s" : ""} done</span>` : ""}
            ${p.homeState ? `<span class="mini-badge">🏠 ${STATES[p.homeState].name}</span>` : ""}
            ${p.firstLap ? `<span class="mini-badge vp" title="Circle back to ${STATES[p.homeState].name} to unlock nationwide buying and Contests">🔒 Home Loop: ${REGIONS[p.homeRegion].name} only${state.options.mode === "blitz" ? " through round 3" : stopsLeft ? ` (${stopsLeft} stops left)` : ""}</span>` : ""}
            ${p.inJail ? `<span class="mini-badge jail">${state.options.tabletop?"UNDER INVESTIGATION":"JAILED"}</span>` : ""}
            ${mate ? `<span class="mini-badge vp" title="${mate.perk} ${mate.drawback}">🤝 ${mate.name}${p.ticket ? ` of ${STATES[p.ticket.homeState].name}` : ""}</span>` : ""}
            ${p.protestCards > 0 ? `<span class="mini-badge">📢 Protest ×${p.protestCards}</span>` : ""}
            ${p.pardonCards > 0 ? `<span class="mini-badge">🪪 Pardon ×${p.pardonCards}</span>` : ""}
            ${p.inspireCards > 0 ? `<span class="mini-badge">✊ Inspire ×${p.inspireCards}</span>` : ""}
            ${p.unplacedMilitaryBases > 0 ? `<span class="mini-badge">🎖 Base ×${p.unplacedMilitaryBases}</span>` : ""}
          </div>
        </div>
      `;
    })
    .join("");

  const logHTML = state.logs
    .slice(0, 40)
    .map(
      (l) => `
      <div class="log-item ${l.category}">
        <span class="log-round">R${l.round}</span>${escapeHtml(l.message)}
      </div>`
    )
    .join("");

  const trackerHTML = renderSetTrackerHTML(state);
  const contestBlock = getContestBlock(state, current);
  const buildInfo = getBuildActionInfo(state, seat);
  const guidedHint = getActiveGuidedHint(state, current);
  const openingTip = getOpeningTip(state);
  const contestTip = openingTip ? null : getContestTip(state, seat);
  const contestTipHTML = contestTip
    ? `<div class="guided-tip contest-tip"><span>${escapeHtml(contestTip.text)}</span><button type="button" class="btn btn-sm btn-crimson" data-contest-tip="${contestTip.propertyId}" ${current.isAI || uiState.moving || diceRolling ? "disabled" : ""}>View</button><button type="button" class="guided-tip-close" data-dismiss-hint="contest" aria-label="Dismiss tip">×</button></div>`
    : "";
  const tipHTML = openingTip
    ? `<div class="guided-tip opening-tip"><span>${escapeHtml(openingTip.text)}</span><button type="button" class="guided-tip-close" data-dismiss-hint="${openingTip.id}" aria-label="Dismiss tip">×</button></div>`
    : contestTipHTML;
  // In Guided play an action stays hidden until it can be used
  const gradual = Boolean(state.options.gradual);
  const showBuild = !gradual || buildInfo.enabled || getCompletedSets(state, seat.id).length > 0;
  const showNet = !gradual || seat.laps >= 1;
  const hintHTML = guidedHint
    ? `<div class="guided-tip"><span>${escapeHtml(guidedHint.text)}</span><button type="button" class="guided-tip-close" data-dismiss-hint="${guidedHint.id}" aria-label="Dismiss tip">×</button></div>`
    : contestTipHTML;

  // Tips share one fixed-height slot, and locked actions hold their place, so nothing below them moves
  const seatEV = calculatePlayerEV(state, seat.id).ev;
  const tipSlot = (tip) =>
    `<div class="tip-slot">${tip || `<div class="guided-tip tip-idle"><span>${
      buildInfo.hint
        ? escapeHtml(buildInfo.hint)
        : seatEV >= state.targetEV
        ? `${seatEV} of ${state.targetEV} votes`
        : `🏁 ${escapeHtml(seat.name)}: ${seatEV} votes, ${state.targetEV - seatEV} to go`
    }</span></div>`}</div>`;
  const locked = (label, when, attrs = "") =>
    `<button type="button" class="btn btn-sm btn-ghost action-locked" disabled ${attrs}>🔒 ${label} · ${when}</button>`;
  const lockedStack = (label, when) =>
    `<button type="button" class="btn btn-sm btn-ghost btn-stack action-locked" disabled><span>🔒 ${label}</span><span class="btn-sub">${when}</span></button>`;

  const diceBoxHTML = `
    <div class="dice-box" title="${diceStale ? "Your turn — roll the dice" : `Last roll: ${d1} + ${d2}${d3 ? " + " + d3 : ""}`}">
      <div class="die ${diceRolling ? "rolling" : ""} ${diceStale ? "stale" : ""}">${diceStale ? "?" : d1}</div>
      <div class="die ${diceRolling ? "rolling" : ""} ${diceStale ? "stale" : ""}">${diceStale ? "?" : d2}</div>
      ${d3 || (state.options.tabletop && state.options.travelDie !== false) ? `<div class="die travel5 ${diceRolling ? "rolling" : ""} ${diceStale ? "stale" : ""}" title="Travel die">${diceStale || !d3 ? "?" : d3}</div>` : ""}
      ${gold(state,diceRolling)}
    </div>`;

  return `
    <header class="topbar">
      <div class="topbar-row">
        <div class="brand">
          <span class="brand-icon" style="font-size:22px">🗳️</span>
          <div>
            <div class="brand-title">Campaign: The Game</div>
            <div class="brand-sub">${state.options.era||state.options.year||2016} • The Race to ${state.targetEV} EV • ${state.options.compact?"Quick Play":state.options.career?races[state.options.career.stage]:state.options.advanced?formats[state.options.format||"classic"][0]:state.options.mode==="blitz"?"Blitz":"Standard"}</div>
          </div>
        </div>
        <div class="topbar-stats">
          <span class="stat-chip">Round ${state.round}${state.options.electionRound ? ` of ${state.options.electionRound}` : ""}</span>
          ${state.phase !== "ended" && getRoundsLeft(state) <= 10 ? `<span class="stat-chip election">🗳️ ${getRoundsLeft(state) === 1 ? "Final round!" : `Election Day: ${getRoundsLeft(state)} rounds left`}</span>` : ""}
          ${debateIn !== null && state.phase !== "ended" ? `<span class="stat-chip">🎤 Debate in ${debateIn} round${debateIn === 1 ? "" : "s"}</span>` : ""}
          ${dropIn !== null && dropIn > 0 && dropIn <= 10 && state.phase !== "ended" ? `<span class="stat-chip" title="Last place drops out at the start of round ${dropAt}">🗳️ Super Tuesday in ${dropIn} round${dropIn === 1 ? "" : "s"}</span>` : ""}
          ${conventionIn !== null && conventionIn <= 10 && state.phase !== "ended" ? `<span class="stat-chip">🎪 Convention in ${conventionIn} round${conventionIn === 1 ? "" : "s"}</span>` : ""}
          <span class="stat-chip pot">🎉 <span class="chip-extra">Donor </span>Ball: ${formatMoney(state.donorBallPot)}</span>
        </div>
        <button type="button" class="btn btn-sm btn-ghost" id="btn-menu" aria-expanded="${Boolean(uiState.menuOpen)}" aria-controls="topbar-actions">☰ Menu</button>
        <div class="topbar-actions ${uiState.menuOpen ? "open" : ""}" id="topbar-actions">
          <button class="btn btn-sm btn-ghost" style="color:#fff;border-color:rgba(255,255,255,.3)" id="btn-open-rules">Rules</button>
          <button class="btn btn-sm btn-ghost" style="color:#fff;border-color:rgba(255,255,255,.3)" id="btn-toggle-mute" aria-label="Toggle sound">${isMuted() ? "🔇" : "🔊"}<span class="menu-label"> Sound ${isMuted() ? "off" : "on"}</span></button>
          <button class="btn btn-sm btn-crimson" id="btn-new-game">New Game</button>
        </div>
      </div>
      ${renderRaceStrip(state)}
      ${bar(state)}
    </header>

    <nav class="mobile-tabs" aria-label="Campaign views">
      <button type="button" class="mobile-tab ${mobileTab === "map" ? "active" : ""}" data-mobile-tab="map">🗺️ Map</button>
      <button type="button" class="mobile-tab ${mobileTab === "board" ? "active" : ""}" data-mobile-tab="board">🛣️ Board</button>
      <button type="button" class="mobile-tab ${mobileTab === "rivals" ? "active" : ""}" data-mobile-tab="rivals">👥 Rivals</button>
      <button type="button" class="mobile-tab ${mobileTab === "actions" ? "active" : ""}" data-mobile-tab="actions">⚡ Actions</button>
      <button type="button" class="mobile-tab ${mobileTab === "wire" ? "active" : ""}" data-mobile-tab="wire">📰 Wire</button>
    </nav>

    <main class="game-layout ${state.options.tabletop?"layout5":""}" data-mobile-tab="${mobileTab}">
      <section class="mobile-map-view">
        ${state.options.tabletop?`<div class="ticker5">${escapeHtml(state.goldText||'Choose Board for the full tabletop.')}</div><div class="hand5">${hand(current)}</div>`:""}
        <div class="mobile-map-card">
          ${renderUSMapSVG(state, true)}
        </div>
        ${tipSlot(state.options.tabletop?tipHTML:hintHTML)}
        ${renderMobileTrailStrip(state, current)}
        ${renderRegionBar(state)}
        ${renderNewsTicker(state)}
      </section>

      ${state.options.tabletop?tableBoard(state,diceBoxHTML,makeTurnActions(true)):`<div class="board-wrap">
        <div class="board-grid">
          ${renderBoardTiles(tiles)}
          <section class="board-center">
            <div class="center-header">
              <div>
                <h2 class="center-title">Campaign Trail</h2>
                <div class="center-sub">Tap any stop, state or region to look closer</div>
              </div>
              <div style="font-size:12px;font-weight:700;color:var(--navy)">
                Turn: ${current.careerIcon} ${escapeHtml(current.name)}
              </div>
            </div>

            ${hintHTML}

            <div class="map-container">
              ${renderUSMapSVG(state, true)}
              <div class="hover-lens" id="hover-lens"></div>
            </div>

            ${renderNewsTicker(state)}
            ${renderRegionBar(state)}

            <div class="turn-banner desktop-turn-banner" style="border-left-color:${current.color}">
              <div class="turn-who">
                <span class="turn-dot" style="background:${current.color}"></span>
                <div>
                  <div style="font-weight:800;font-size:13.5px">${escapeHtml(current.name)} <span style="font-weight:600;color:var(--muted)">• ${current.careerName}</span></div>
                  <div style="font-size:11.5px;color:var(--muted)">Tile: <strong>${escapeHtml(BOARD_TILES[current.position].fullName)}</strong> • Payday ${formatMoney(lapIncome)}</div>
                </div>
              </div>

              ${diceBoxHTML}

              <div class="turn-actions">
                ${makeTurnActions(false)}
              </div>
            </div>
          </section>
        </div>
      </div>`}

      <aside class="sidebar">
        <div class="panel panel-actions">
          ${state.options.tabletop?`<div class="seat5" style="--stripe:${current.color}"><b>${escapeHtml(current.name)} · ${formatMoney(current.cash)}</b> · ${current.approval} approval<div class="hand5">${hand(current)}</div><button class="btn btn-navy" data-zoom5>Zoom</button></div>`:'<h3>Campaign Actions</h3>'}
          ${tipSlot(tipHTML)}
          ${state.options.compact || state.options.format==='grassroots' ? "" : isUnlocked(state, "travel") ? `<button class="btn btn-sm btn-navy" style="width:100%;margin-bottom:6px" id="travel" ${current.isAI || current.inJail || state.rolledThisTurn || uiState.moving || diceRolling || state.phase !== "rolling" ? "disabled" : ""}>${seat.transport?"✈ Plan flight · free":"Roll with travel options · ±1 for $50M"}</button>` : locked("Travel options", `round ${unlockRound("travel")}`, 'style="width:100%;margin-bottom:6px"')}
          <div class="quick-actions" style="margin-bottom:6px">
            <button class="btn btn-sm btn-navy" id="path-win" ${uiState.moving || diceRolling || current.isAI || state.phase !== "rolling" ? "disabled" : ""}>Path to ${state.targetEV}</button>
            ${isUnlocked(state, "hq") ? `<button class="btn btn-sm btn-emerald" id="strategy" ${uiState.moving || diceRolling || current.isAI || state.phase !== "rolling" || current.hqTurn === state.turnCount ? "disabled" : ""}>Campaign HQ</button>` : locked("HQ", `round ${unlockRound("hq")}`)}
          </div>
          <div class="quick-actions">
            ${showBuild ? `<button class="btn btn-sm btn-navy btn-stack" id="btn-open-build" title="${escapeHtml(buildInfo.tooltip)}" ${current.isAI || !buildInfo.enabled ? "disabled" : ""}>
              <span>${buildInfo.label}</span>
              ${buildInfo.sub ? `<span class="btn-sub">${escapeHtml(buildInfo.sub)}</span>` : ""}
            </button>` : lockedStack("Build Centers", "Need full color set")}
            ${showNet ? `<button class="btn btn-sm btn-emerald btn-stack" id="btn-upgrade-net" title="${escapeHtml(netTooltip)}" ${!canUpgradeNet ? "disabled" : ""}>
              <span>📶 Net +1</span>
              ${netSub ? `<span class="btn-sub">${escapeHtml(netSub)}</span>` : ""}
            </button>` : lockedStack("Net +1", "After 1st payday")}
            ${isUnlocked(state, "trade") ? `<button class="btn btn-sm btn-navy btn-stack" id="btn-open-trade" title="${escapeHtml(tradeTooltip)}" ${tradeDisabled ? "disabled" : ""}>
              <span>🤝 Trade</span>
              ${tradeSub ? `<span class="btn-sub">${escapeHtml(tradeSub)}</span>` : ""}
            </button>` : lockedStack("Trade", `Round ${unlockRound("trade")}`)}
            <button class="btn btn-sm btn-ghost btn-stack" id="btn-open-props">
              <span>📋 My Properties</span>
              <span class="btn-sub">${getPlayerProperties(state, current.id).length} held</span>
            </button>
            ${
              !state.options.contests
                ? ""
                : isUnlocked(state, "contests")
                ? `<button class="btn btn-sm btn-crimson" id="btn-open-contest" style="grid-column:span 2" title="${escapeHtml(contestBlock || "Contest a rival's endorsement")}" ${current.isAI || contestBlock || uiState.moving || diceRolling ? "disabled" : ""}>⚔️ ${!current.isAI && (state.options.homeStart ? current.firstLap : current.laps < 1) ? "Contest (after Home Loop)" : !current.isAI && current.inJail ? "Contest (unavailable in Jail)" : !current.isAI && current.contestedThisTurn ? "Contest (1 per turn)" : "Contest an Endorsement"}</button>`
                : locked("Contests", `round ${unlockRound("contests")}`, 'style="grid-column:span 2"')
            }
            ${
              !current.isAI && current.inspireCards > 0
                ? `<button class="btn btn-sm btn-primary" id="btn-use-inspire" title="Play Inspire: +3 approval and +$50M">✊ Play Inspire (${current.inspireCards})</button>`
                : `<button type="button" class="btn btn-sm btn-ghost action-locked" disabled>✊ No Inspire cards</button>`
            }
            ${
              !current.isAI && current.unplacedMilitaryBases > 0
                ? `<button class="btn btn-sm btn-primary" id="btn-place-base" title="Place a Military Base: +10% rent">🎖 Place Base (${current.unplacedMilitaryBases})</button>`
                : `<button type="button" class="btn btn-sm btn-ghost action-locked" disabled>🎖 No bases to place</button>`
            }
          </div>
        </div>

        <div class="panel panel-sidebar-main">
          <div class="sidebar-tabs desktop-sidebar-tabs">
            <button class="tab-btn ${sidebarTab === "rivals" ? "active" : ""}" data-sidebar-tab="rivals">👥 Rivals</button>
            <button class="tab-btn ${sidebarTab === "wire" ? "active" : ""}" data-sidebar-tab="wire">📰 Wire</button>
            <button class="tab-btn ${sidebarTab === "tracker" ? "active" : ""}" data-sidebar-tab="tracker">🎨 Sets</button>
          </div>
          <div class="sidebar-scroll-body">
            <div class="sidebar-pane pane-rivals ${sidebarTab === "rivals" ? "active" : ""}">
              ${sidebarPlayers}
              ${renderGoalPanel(state, current, uiState.moving || diceRolling)}
            </div>
            <div class="sidebar-pane pane-wire ${sidebarTab === "wire" ? "active" : ""}">
              <div class="log-list">${logHTML}</div>
            </div>
            <div class="sidebar-pane pane-tracker ${sidebarTab === "tracker" ? "active" : ""}">
              <div class="log-list tracker-list">${trackerHTML}</div>
            </div>
          </div>
        </div>
      </aside>
    </main>

    <div class="turn-banner mobile-turn-dock ${state.options.tabletop?"dock5":""}" style="border-left-color:${current.color}">
      <div class="turn-who">
        <span class="turn-dot" style="background:${current.color}"></span>
        <div style="min-width:0">
          <div class="mobile-turn-name">${escapeHtml(current.name)} <span style="font-weight:600;color:var(--muted)">• ${formatMoney(current.cash)}</span></div>
          <div class="mobile-turn-tile">${escapeHtml(BOARD_TILES[current.position].label)} • Payday ${formatMoney(lapIncome)}</div>
        </div>
      </div>
      ${diceBoxHTML}
      <div class="turn-actions">
        ${makeTurnActions(true)}
      </div>
    </div>
  `;
}

function renderSetTrackerHTML(state) {
  return Object.values(PROPERTY_SETS)
    .map((set) => {
      const props = getSetProperties(set.id);
      const dots = props
        .map((p) => {
          const oid = state.ownership[p.id].ownerId;
          const owner = oid ? getPlayerById(state, oid) : null;
          return `<span class="tracker-dot" style="background:${owner ? owner.color : "#e2e8f0"}" title="${escapeHtml(p.name)}: ${owner ? escapeHtml(owner.name) : "Unclaimed"}"></span>`;
        })
        .join("");
      const builtCount = props.reduce((n, p) => n + (state.ownership[p.id].hasHQ ? 5 : state.ownership[p.id].centers), 0);
      return `
        <button type="button" class="tracker-row" data-set-id="${set.id}" style="--set-color:${set.color}" title="Click to inspect ${set.name} • Hover to highlight on map">
          <strong>${set.name.replace(" Set", "")}${builtCount > 0 ? ` <small class="tracker-built">🏗${builtCount}</small>` : ""}</strong>
          <div class="tracker-dots">${dots}</div>
        </button>
      `;
    })
    .join("");
}

export function renderSetInspector(state, setId) {
  const set = PROPERTY_SETS[setId];
  const props = getSetProperties(setId);
  const owners = new Set(props.map((p) => state.ownership[p.id].ownerId));
  const fullOwner = owners.size === 1 && !owners.has(null) ? getPlayerById(state, [...owners][0]) : null;
  const cards = props
    .map((prop) => {
      const slot = state.ownership[prop.id];
      const owner = slot.ownerId ? getPlayerById(state, slot.ownerId) : null;
      const st = stopState(prop);
      return `
        <div class="prop-item" style="--set-color:${set.color}">
          <strong>${prop.name}</strong>
          <span style="color:var(--muted)">${st.name} (${st.ev} EV) • Cost ${formatMoney(prop.cost)}</span>
          <span style="color:${owner ? owner.color : "var(--emerald)"};font-weight:700">
            ${owner ? `Held by ${escapeHtml(owner.name)}` : "Unclaimed"}
          </span>
          <span>${slot.mortgaged ? "🏦 Mortgaged" : slot.hasHQ ? "🏢 Campaign HQ" : `${slot.centers}/4 Centers`} • Center ${formatMoney(prop.centerCost)}</span>
        </div>`;
    })
    .join("");
  return `
    <p style="margin-top:0;font-size:13.5px">
      <strong>${set.name}</strong> has <strong>${props.length} endorsements</strong>.
      ${fullOwner ? `Complete set held by <strong style="color:${fullOwner.color}">${escapeHtml(fullOwner.name)}</strong>—eligible for Campaign Centers &amp; HQs.` : "Own all endorsements in this color band to unlock Campaign Centers &amp; HQs."}
    </p>
    <div class="list-grid">${cards}</div>`;
}

export function renderDeedCard(state, propertyId) {
  const prop = PROPERTY_MAP[propertyId];
  const set = PROPERTY_SETS[prop.setId];
  const st = stopState(prop);
  const slot = state.ownership[propertyId];
  const owner = slot.ownerId ? getPlayerById(state, slot.ownerId) : null;
  const story = getStoryIn(state, prop.state);
  const currentRent = owner ? getPropertyRent(state, propertyId) : prop.rents[0];
  const setProps = getSetProperties(prop.setId);
  const otherStatesInSet = [...new Set(setProps.map((p) => p.state))].filter((c) => c !== prop.state);
  const setDetail = otherStatesInSet.length
    ? `${setProps.length} tiles (needs ${otherStatesInSet.join(", ")} for Centers)`
    : `${setProps.length} tiles in ${st.name} (for Centers)`;

  return `
    <div class="deed-card">
      <div class="deed-head" style="background:${set.color};color:${set.textColor}">
        <div class="deed-set">${set.name} • ${st.name}</div>
        <div class="deed-title">${prop.name}</div>
      </div>
      <div class="deed-body">
        <div class="deed-row"><span>Endorsement Cost</span><strong>${formatMoney(prop.cost)}</strong></div>
        <div class="deed-row"><span>Base Charge</span><strong>${formatMoney(prop.rents[0])}</strong></div>
        <div class="deed-row"><span>1 Campaign Center</span><strong>${formatMoney(prop.rents[1])}</strong></div>
        <div class="deed-row"><span>2 Campaign Centers</span><strong>${formatMoney(prop.rents[2])}</strong></div>
        <div class="deed-row"><span>3 Campaign Centers</span><strong>${formatMoney(prop.rents[3])}</strong></div>
        <div class="deed-row"><span>4 Campaign Centers</span><strong>${formatMoney(prop.rents[4])}</strong></div>
        <div class="deed-row"><span>Campaign HQ</span><strong>${formatMoney(prop.rents[5])}</strong></div>
        <div class="deed-footer-meta">
          <div class="deed-meta-line">
            <span>${state.options.tabletop?"🗺️ <strong>"+st.ev+" EV</strong> · "+(st.propsRequired>1?"2 of 3 offices wins all":"winner takes all"):`🗺️ <strong>${st.ev} EV</strong> (${st.propsRequired === 1 ? "1 tile wins state" : `${st.propsRequired} tiles in ${st.name}`})`}</span>
            <span>Center ${formatMoney(prop.centerCost)} • HQ ${formatMoney(prop.hqCost)}</span>
          </div>
          <div class="deed-meta-line" style="color:var(--muted);font-size:11.5px">
            <span>🎨 <strong>${set.name}:</strong> ${setDetail}</span>
          </div>
        </div>
        ${
          owner
            ? `<div style="margin-top:8px;font-size:12px;text-align:center;color:${owner.color};font-weight:800">
                 Owner: ${escapeHtml(owner.name)} • ${slot.mortgaged ? "MORTGAGED ($0 rent)" : `Charge: ${formatMoney(currentRent)}`}${slot.militaryBase ? " (incl. +10% Military Base)" : ""}
               </div>`
            : `<div style="margin-top:8px;font-size:12px;text-align:center;color:var(--emerald);font-weight:800">Available for Endorsement</div>`
        }
        ${story ? `<div class="deed-news">${story.icon} In the news: ${story.rule.charAt(0).toLowerCase()}${story.rule.slice(1)}</div>` : ""}
      </div>
    </div>
  `;
}

export function renderStateInspector(state, stateCode) {
  const st = STATES[stateCode];
  const props = getStateProperties(stateCode);
  const control = getStateControl(state, stateCode);
  const winner = control && control !== "mixed" ? getPlayerById(state, control) : null;

  const cards = props
    .map((prop) => {
      const slot = state.ownership[prop.id];
      const owner = slot.ownerId ? getPlayerById(state, slot.ownerId) : null;
      const set = PROPERTY_SETS[prop.setId];
      return `
        <div class="prop-item" style="--set-color:${set.color}">
          <strong>${prop.name}</strong>
          <span style="color:var(--muted)">${set.name} • Cost ${formatMoney(prop.cost)}</span>
          <span style="color:${owner ? owner.color : "var(--emerald)"};font-weight:700">
            ${owner ? `Owned by ${escapeHtml(owner.name)}` : "Unclaimed"}
          </span>
          <span>${slot.mortgaged ? "🏦 Mortgaged" : slot.hasHQ ? "Campaign HQ" : `${slot.centers}/4 Centers`}${slot.militaryBase ? " • 🎖 Base" : ""}</span>
        </div>
      `;
    })
    .join("");

  return `
    <p style="margin-top:0;font-size:13.5px">
      <strong>${st.name}</strong> carries <strong>${st.ev} Electoral Votes</strong> and
      ${
        state.options.tabletop ? (st.propsRequired>1 ? "has <strong>"+st.propsRequired+" endorsements</strong>, the governor and two mayors. Whoever holds the most gets all "+st.ev+" EV, and the governor breaks a three-way split." : "is winner-take-all: whoever holds its endorsement gets all "+st.ev+" EV.") : st.propsRequired > 1 && state.options.swingStates
          ? `has <strong>${st.propsRequired} endorsements</strong>. Once all are claimed, whoever holds the most wins it, and the governor breaks ties.`
          : `requires <strong>${st.propsRequired} endorsement${st.propsRequired > 1 ? "s" : ""}</strong> to capture.`
      }
      Status: <strong style="color:${winner ? winner.color : "var(--muted)"}">${winner ? `WON by ${escapeHtml(winner.name)}` : "Still Up for Grabs"}</strong>
    </p>
    <div class="list-grid">${cards}</div>
  `;
}

// A bot's line, shown as a speech bubble in its own color
export function renderQuote(player, line) {
  if (!line) return "";
  return `<div class="quote" style="--p-color:${player.color}"><span>${getPersonality(player).icon}</span><div><b>${escapeHtml(player.name)}</b>${escapeHtml(line)}</div></div>`;
}

export function renderRivalsBody(rivals) {
  return `<div class="rivals">${rivals
    .map((p) => {
      const x = getPersonality(p);
      return `
        <div class="rival" style="--p-color:${p.color}">
          ${portrait(p,x)}
          <div class="rival-name">${escapeHtml(p.name)}</div>
          <div class="rival-title">${x.title} • ${p.careerIcon} ${p.careerName}</div>
          <p>${x.summary}</p>
          <blockquote>“${getLine(p, "intro")}”</blockquote>
        </div>`;
    })
    .join("")}</div>`;
}

const goalReward = (goal) => `+${formatMoney(goal.cash)} and +${GOAL_APPROVAL} Approval`;

function goalProgressText(state, player, goal) {
  const have = getGoalProgress(state, player);
  return goal.money ? `${formatMoney(have)} of ${formatMoney(goal.need)}` : `${have} of ${goal.need}`;
}

// The current human's goal. With several humans it stays folded, so nobody sees it by accident.
function renderGoalPanel(state, current, busy) {
  const humans = state.players.filter((p) => !p.isAI);
  const player = current.isAI ? (humans.length === 1 ? humans[0] : null) : current;
  const goal = getGoal(player);
  if (!goal || state.phase === "ended") return "";
  const share = Math.round((getGoalProgress(state, player) / goal.need) * 100);
  const canSwap = player === current && state.phase === "rolling" && !busy && canSwapGoal(state, player);
  const body = `
    <div class="goal-name">${goal.icon} ${goal.name}</div>
    <div class="goal-text">${goal.text}</div>
    <div class="goal-bar"><span style="width:${share}%"></span></div>
    <div class="goal-foot"><span>${goalProgressText(state, player, goal)}</span><span>${goalReward(goal)}</span></div>
    <button class="btn btn-sm btn-ghost" id="btn-swap-goal" ${canSwap ? "" : "disabled"}>Swap for a new goal (${formatMoney(GOAL_SWAP_COST)})</button>`;
  return `
    <div class="goal-inline-card goal-panel">
      <div class="goal-inline-title">🤫 ${humans.length > 1 ? `${escapeHtml(possessive(player))} Secret Goal` : "Your Secret Goal"}</div>
      ${humans.length > 1 ? `<details><summary>Tap to peek</summary>${body}</details>` : body}
    </div>`;
}

export function renderGoalChoices(player) {
  const cards = player.goalOffers
    .map((id) => {
      const goal = GOAL_MAP[id];
      return `
        <button class="goal-card" data-goal="${id}">
          <span class="goal-icon">${goal.icon}</span>
          <span class="goal-name">${goal.name}</span>
          <span class="goal-text">${goal.text}</span>
          <span class="goal-reward">${goalReward(goal)}</span>
        </button>`;
    })
    .join("");
  return `<p style="margin-top:0">Pick one to work on. Rivals won't know what it is until you finish it.</p><div class="goal-choices">${cards}</div>`;
}

export function renderGoalDone(goalId) {
  const goal = GOAL_MAP[goalId];
  return `<div class="goal-done"><div class="goal-icon">${goal.icon}</div><div class="goal-name">${goal.name}</div><div class="goal-text">${goal.text}</div><div class="goal-reward">${goalReward(goal)}</div></div>`;
}

// Home state reveal plus the starting offers, shown before turn 1
export function renderHomeBody(state, player, offers) {
  const home = state.options.compact ? stopState(getStateProperties(player.homeState)[0]) : STATES[player.homeState];
  const region = REGIONS[player.homeRegion].name;
  const extra = offers.length - 3;
  const picked = state.options.gradual && offers.some(id => state.ownership[id].ownerId === player.id);
  const cards = offers
    .map((id) => {
      const prop = PROPERTY_MAP[id];
      const st = stopState(prop);
      const mine = state.ownership[id].ownerId === player.id;
      const price = getPurchasePrice(state, player, id);
      return `
        <div class="prop-item" style="--set-color:${PROPERTY_SETS[prop.setId].color}">
          <strong>${prop.name}</strong>
          <span>${prop.members ? "" : st.name+": "}<strong>${st.ev} EV</strong>${st.propsRequired > 1 ? ` · ${getStateProperties(prop.state).filter(x=>state.ownership[x.id].ownerId===player.id).length}/${st.propsRequired} held` : ""}</span>
          <span style="color:var(--muted)">${PROPERTY_SETS[prop.setId].name} • Charge ${formatMoney(prop.rents[0])}</span>
          <b>${mine ? "" : forecast(state,player,prop)+(player.cash>=price?" · "+formatMoney(player.cash-price)+" left":"")}</b>
          <button class="btn btn-sm btn-emerald" data-offer="${id}" ${picked || mine || player.cash < price ? "disabled" : ""}>${mine ? "✓ Yours" : picked ? "Passed" : `Buy for ${formatMoney(price)}`}</button>
        </div>`;
    })
    .join("");
  // Guided play skips the rivals screen and names them here
  const rivals = state.options.gradual ? state.players.filter((p) => getPersonality(p)) : [];
  const field = rivals.length
    ? `<p style="margin:14px 0 0;font-size:13px">You're up against ${rivals.map((p) => `<strong style="color:${p.color}">${escapeHtml(p.name)}</strong> (${getPersonality(p).title})`).join(" and ")}.</p>`
    : "";
  return `
    <div class="home-reveal" style="--p-color:${player.color}">
      <div class="home-label">Your home ${state.options.compact?"stop":"state"}</div>
      <div class="home-name">🏠 ${home.name}</div>
      <div><strong>${home.ev} EV</strong>, yours for free. You start on its space.</div>
    </div>
    <p style="font-size:13.5px">${state.options.compact ? `Win every state on a shared stop together. First to 270 wins, ${state.options.electionRound ? `or the most votes after round ${state.options.electionRound}` : "with no round limit"}.` : !player.firstLap ? "Nationwide campaigning is open." : state.options.mode === "blitz" ? `Buy in ${region} until round 4 or your first lap ends, whichever comes first.` : `<strong>Your first lap:</strong> you can only buy endorsements in the <strong>${region}</strong>. Get back around to ${home.name} and the whole country opens up.`}</p>
    <h4 style="margin:12px 0 6px">Your starting offers${extra > 0 ? ` (${extra} extra from your ${player.careerName} career)` : ""}</h4>
    <p style="margin:0 0 8px;font-size:12.5px;color:var(--muted)">${state.options.gradual ? (picked ? 'Opening choice made. Continue to the board.' : 'Choose one endorsement or save your cash.') : 'Buy any you like, from any region.'} You have ${formatMoney(player.cash)}.</p>
    <div class="list-grid ${offers.length === 4 || offers.length === 2 ? "cols-2" : ""}">${cards}</div>
    ${field}`;
}

export function renderBuildModalBody(state, player) {
  const ownedSets = [...new Set(getPlayerProperties(state, player.id).map((p) => p.setId))].filter((sid) =>
    ownsFullSet(state, player.id, sid)
  );
  if (ownedSets.length === 0) {
    return `<p>You don't own any complete Property Sets yet. Own all properties sharing a color band to unlock Campaign Centers &amp; HQs.</p>`;
  }
  const items = PROPERTIES.filter((p) => ownedSets.includes(p.setId))
    .map((prop) => {
      const slot = state.ownership[prop.id];
      const set = PROPERTY_SETS[prop.setId];
      const check = canBuildOnProperty(state, player.id, prop.id);
      const isHQ = slot.centers >= 4 && !slot.hasHQ;
      const cost = getBuildCost(state, player.id, prop.id, isHQ);
      return `
        <div class="prop-item" style="--set-color:${set.color}">
          <strong>${prop.name}</strong>
          <span style="color:var(--muted)">${set.name}</span>
          <span>${slot.hasHQ ? "🏢 Campaign HQ Built" : `Centers: ${slot.centers} / 4`}</span>
          <span>Rent: ${formatMoney(getPropertyRent(state, prop.id))}</span>
          <button class="btn btn-sm btn-emerald" data-build-prop="${prop.id}" ${!check.ok ? "disabled" : ""}>
            ${slot.hasHQ ? "Maxed" : check.ok ? `Build ${isHQ ? "HQ" : "Center"} (${formatMoney(cost)})` : check.reason}
          </button>
          ${
            slot.hasHQ || slot.centers > 0
              ? `<button class="btn btn-sm btn-ghost" data-sell-struct="${prop.id}">Sell ${slot.hasHQ ? "HQ" : "Center"} (+${formatMoney(Math.round((slot.hasHQ ? prop.hqCost : prop.centerCost) * 0.5))})</button>`
              : ""
          }
        </div>
      `;
    })
    .join("");
  return `<p style="margin-top:0;font-size:12.5px;color:var(--muted)">Rule: You may build on a complete set while standing on that set <strong>or</strong> on any corner square (FEC Quarter, Jail, Donor Ball, Audit).</p><div class="list-grid">${items}</div>`;
}

const signed = (n) => (n > 0 ? `+${n}` : `${n}`);

export function renderContestBody(state, player, firstId = null) {
  const targets = getContestTargets(state, player)
    .map((prop) => ({
      prop,
      check: canContest(state, player, prop.id),
      odds: getContestOdds(state, player, prop.id),
      change: previewContest(state, player, prop.id),
    }))
    .sort((a, b) => (b.prop.id === firstId) - (a.prop.id === firstId) || b.check.ok - a.check.ok || b.change[player.id] - a.change[player.id] || b.odds - a.odds);
  if (!targets.length) return `<p>No rival endorsements to contest yet.</p>`;

  const items = targets
    .map(({ prop, check, odds, change }) => {
      const owner = getPlayerById(state, state.ownership[prop.id].ownerId);
      const { attack, defense, scrutiny, homeTurf, ads, regionalAttack, regionalDefense } = getContestBonuses(state, player, prop.id);
      const effects = state.players
        .filter((p) => change[p.id])
        .map((p) => `${p.id === player.id ? "You" : escapeHtml(p.name)} ${signed(change[p.id])} EV`)
        .join(" • ");
      return `
        <div class="prop-item" style="--set-color:${PROPERTY_SETS[prop.setId].color}">
          <strong>${prop.name}</strong>
          <span style="color:${owner.color};font-weight:700">Held by ${escapeHtml(owner.name)}</span>
          <span>${effects ? `If you win: <strong>${effects}</strong>` : `<span style="color:var(--muted)">No EV change on its own</span>`}</span>
          <span style="color:var(--muted)">Rolls: you ${signed(attack)}, them ${signed(defense)}${ads?" · Ads +2":""}${regionalAttack?" · Regional attack +1":""}${regionalDefense?" · Regional defense +1":""}${scrutiny ? ` • <strong style="color:var(--crimson)">🔦 +1 Scrutiny</strong>` : ""}${homeTurf ? ` • <strong>🏠 +1 Home turf</strong>` : ""}</span>
          <button class="btn btn-sm btn-crimson contest-btn" data-contest="${prop.id}" ${check.ok ? "" : "disabled"}>
            ${check.ok ? `Contest • ${formatMoney(getContestCost(state, player, prop.id))} (${Math.round(odds * 100)}%)` : check.reason}
          </button>
        </div>`;
    })
    .join("");
  return `
    <p style="margin-top:0;font-size:12.5px;color:var(--muted)">Costs the cash shown plus <strong>${CONTEST_APPROVAL_COST} Approval</strong> (win or lose). Higher roll takes it and ties go to the defender. One contest per turn.</p>
    <div class="list-grid contest-grid">${items}</div>`;
}

export function renderContestResult(state, r) {
  const side = (playerId, dice, bonus, total, won) => {
    const p = getPlayerById(state, playerId);
    return `
      <div class="contest-side ${won ? "won" : ""}" style="--p-color:${p.color}">
        <strong>${escapeHtml(p.name)}</strong>
        <div class="dice-box"><div class="die">${dice[0]}</div><div class="die">${dice[1]}</div></div>
        <div class="contest-total">${total}</div>
        <span>${bonus ? `${signed(bonus)} bonus included` : "No bonus"}</span>
      </div>`;
  };
  const attacker = getPlayerById(state, r.attackerId);
  const defender = getPlayerById(state, r.defenderId);
  const prop = PROPERTY_MAP[r.propertyId];
  const st = stopState(prop);
  const stateWinner = r.stateWinnerId ? getPlayerById(state, r.stateWinnerId) : null;
  return `
    <div class="contest-sides">
      ${side(r.attackerId, r.attackDice, r.attack, r.attackTotal, r.won)}
      <div class="contest-vs">vs.</div>
      ${side(r.defenderId, r.defenseDice, r.defense, r.defenseTotal, !r.won)}
    </div>
    <p style="text-align:center;font-size:16px;font-weight:800;margin-bottom:4px">
      ${r.won ? `${prop.name} switches from ${escapeHtml(defender.name)} to ${escapeHtml(attacker.name)}!` : `${prop.name} stays with ${escapeHtml(defender.name)}${r.attackTotal === r.defenseTotal ? " on a tie" : ""}.`}
    </p>
    ${stateWinner ? `<p style="text-align:center;margin:4px 0;font-weight:700;color:${stateWinner.color}">⭐ ${st.name} (${st.ev} EV) now belongs to ${escapeHtml(stateWinner.name)}${r.byTiebreaker ? " (Governor tiebreaker)" : ""}</p>` : ""}
    <p style="text-align:center;margin:4px 0;font-size:12.5px;color:var(--muted)">${escapeHtml(attacker.name)}: -${formatMoney(r.cost)}, -${CONTEST_APPROVAL_COST} Approval${r.won ? ` • ${escapeHtml(defender.name)}: +1 Approval` : ""}</p>`;
}

export function renderMyPropertiesBody(state, player) {
  const props = getPlayerProperties(state, player.id);
  if (props.length === 0) return `<p>You don't own any endorsements yet. Land on unowned properties and buy them!</p>`;
  const items = props
    .map((prop) => {
      const slot = state.ownership[prop.id];
      const set = PROPERTY_SETS[prop.setId];
      const mVal = getMortgageValue(prop.id);
      const uCost = getUnmortgageCost(prop.id);
      const baseSellVal = getMilitaryBaseSellValue(prop.id, slot);
      return `
        <div class="prop-item" style="--set-color:${set.color}">
          <strong>${prop.name}</strong>
          <span style="color:var(--muted)">${set.name} • ${stopState(prop).name} (${stopState(prop).ev} EV)</span>
          <span>Charge: <strong>${slot.mortgaged ? "$0 (Mortgaged)" : formatMoney(getPropertyRent(state, prop.id))}</strong></span>
          <span>${slot.hasHQ ? "🏢 HQ" : `${slot.centers}/4 Centers`}${slot.militaryBase ? " • 🎖 Base" : ""}</span>
          ${
            slot.militaryBase && player.careerId !== "military_leader" && !player.hasMilitaryVP
              ? `<button class="btn btn-sm btn-primary" data-sell-base="${prop.id}">Sell Base (+${formatMoney(baseSellVal)})</button>`
              : ""
          }
          ${
            slot.mortgaged
              ? `<button class="btn btn-sm btn-emerald" data-unmortgage="${prop.id}" ${player.cash < uCost ? "disabled" : ""}>Unmortgage (${formatMoney(uCost)})</button>`
              : slot.centers === 0 && !slot.hasHQ
              ? `<button class="btn btn-sm btn-ghost" data-mortgage="${prop.id}">Mortgage (+${formatMoney(mVal)})</button>`
              : ""
          }
        </div>
      `;
    })
    .join("");
  return `<div class="list-grid">${items}</div>`;
}

export function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
