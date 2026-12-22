// Rendering helpers for Setup, Perimeter Board, Sidebar, Deed Cards, Tracker, and Modals

import { BOARD_TILES } from "../data/board.js";
import { PROPERTIES, PROPERTY_MAP, PROPERTY_SETS, getSetProperties, getStateProperties } from "../data/properties.js";
import { STATES } from "../data/states.js";
import { CAREERS, NETWORKING_UPGRADE_COST, VICE_PRESIDENTS } from "../data/careers.js";
import {
  PLAYER_COLORS,
  calculatePlayerEV,
  formatMoney,
  getBuildCost,
  getCurrentPlayer,
  getMortgageValue,
  getNetworkingIncome,
  getPlayerById,
  getPlayerProperties,
  getPropertyRent,
  getRoundsLeft,
  getStateControl,
  getUnmortgageCost,
  ownsFullSet,
} from "../engine/state.js";
import { canBuildOnProperty } from "../engine/rules.js";
import { renderUSMapSVG } from "./usmap.js";
import { isMuted } from "./audio.js";

export function tileGridPosition(index) {
  if (index === 0) return { row: 25, col: 25 };
  if (index >= 1 && index <= 23) return { row: 25, col: 25 - index };
  if (index === 24) return { row: 25, col: 1 };
  if (index >= 25 && index <= 47) return { row: 25 - (index - 24), col: 1 };
  if (index === 48) return { row: 1, col: 1 };
  if (index >= 49 && index <= 71) return { row: 1, col: 1 + (index - 48) };
  if (index === 72) return { row: 1, col: 25 };
  return { row: 1 + (index - 72), col: 25 };
}

export function renderSetupScreen(setupPlayers, setupOptions, savedMeta = null) {
  const count = setupPlayers.length;
  const playerCards = setupPlayers
    .map((p, idx) => {
      const color = PLAYER_COLORS[idx];
      const career = CAREERS.find((c) => c.id === p.careerId) || CAREERS[0];
      return `
        <div class="setup-player" style="--player-color: ${color.hex}">
          <div class="setup-player-head">
            <span>Candidate ${idx + 1}</span>
            <span style="color:${color.hex}">● ${color.name}</span>
          </div>
          <input type="text" data-setup-name="${idx}" value="${escapeHtml(p.name)}" placeholder="Candidate Name" maxlength="22" />
          <select data-setup-type="${idx}">
            <option value="human" ${!p.isAI ? "selected" : ""}>👤 Human Player</option>
            <option value="ai" ${p.isAI ? "selected" : ""}>🤖 AI Opponent</option>
          </select>
          <select data-setup-career="${idx}">
            ${CAREERS.map(
              (c) => `<option value="${c.id}" ${c.id === p.careerId ? "selected" : ""}>${c.icon} ${c.name}</option>`
            ).join("")}
          </select>
          <div class="career-preview">${career.summary}</div>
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
        <span class="hero-badge">The Race: 2016 Edition</span>
        <h1>Campaign: The Game</h1>
        <p>Court endorsements across all 50 states and Washington D.C. Collect 78 governorships &amp; mayoralties across 25 color sets, dodge Leaks &amp; October Surprises, and be the first candidate to <strong>${setupOptions.mode === "blitz" ? "150" : "270"} Electoral Votes</strong>, or lead the count on Election Day.</p>
      </div>

      <div class="setup-card">
        ${resumeHTML}

        <div class="setup-controls">
          <div>
            <strong>Number of Candidates</strong>
            <div style="font-size:12px;color:var(--muted)">Play solo vs. AI bots or local pass-and-play</div>
          </div>
          <div class="count-pills">
            ${[2, 3, 4]
              .map((n) => `<button class="pill-btn ${count === n ? "active" : ""}" data-player-count="${n}">${n} Players</button>`)
              .join("")}
          </div>
        </div>

        <div class="setup-options-grid">
          <div class="opt-group">
            <label for="opt-mode">Game Mode</label>
            <select id="opt-mode">
              <option value="standard" ${setupOptions.mode === "standard" ? "selected" : ""}>Standard (270 EV, full race)</option>
              <option value="blitz" ${setupOptions.mode === "blitz" ? "selected" : ""}>Blitz (150 EV + 3 starter props)</option>
            </select>
          </div>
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
            <label for="opt-ai-diff">AI Difficulty</label>
            <select id="opt-ai-diff">
              <option value="casual" ${setupOptions.aiDifficulty === "casual" ? "selected" : ""}>Casual</option>
              <option value="competitive" ${setupOptions.aiDifficulty === "competitive" ? "selected" : ""}>Competitive</option>
              <option value="cutthroat" ${setupOptions.aiDifficulty === "cutthroat" ? "selected" : ""}>Cutthroat</option>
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
            <label for="opt-speed">Turn Speed</label>
            <select id="opt-speed">
              <option value="normal" ${setupOptions.speed === "normal" ? "selected" : ""}>Normal (animated)</option>
              <option value="fast" ${setupOptions.speed === "fast" ? "selected" : ""}>Fast</option>
            </select>
          </div>
        </div>

        <div class="players-grid">${playerCards}</div>

        <div class="start-bar">
          <button class="btn btn-primary btn-lg" id="btn-start-game">Launch Campaign →</button>
          <button class="btn btn-ghost btn-lg" id="btn-open-decks">Customize Decks (${setupOptions.disabledCards.length ? `${setupOptions.disabledCards.length} off` : "All on"})</button>
          <button class="btn btn-ghost btn-lg" id="btn-open-rules">Read Rulebook</button>
        </div>
      </div>

      <div class="career-catalog">${careerCatalog}</div>
    </div>
  `;
}

export function renderGameShell(state, uiState = {}) {
  const current = getCurrentPlayer(state);
  const netIncome = getNetworkingIncome(current);
  const sidebarTab = uiState.sidebarTab || "wire";
  const diceRolling = Boolean(uiState.diceRolling);
  const hoppingPlayerId = uiState.hoppingPlayerId || null;

  const canUpgradeNet =
    !current.isAI &&
    state.phase !== "ended" &&
    current.laps >= 1 &&
    current.networking < 3 &&
    current.cash >= NETWORKING_UPGRADE_COST[current.networking];

  const tilesHTML = BOARD_TILES.map((tile, idx) => {
    const pos = tileGridPosition(idx);
    const tokens = state.players.filter((p) => p.position === idx);
    const isActivePos = current.position === idx;

    let extraClass = tile.type;
    let style = `grid-row:${pos.row};grid-column:${pos.col};`;
    let inner = "";

    if (tile.type === "corner") {
      extraClass += ` ${tile.corner}`;
      inner = `<div class="tile-label">${tile.label}</div>`;
    } else if (tile.type === "property") {
      const prop = PROPERTY_MAP[tile.propertyId];
      const set = PROPERTY_SETS[prop.setId];
      const slot = state.ownership[tile.propertyId];
      const owner = slot.ownerId ? getPlayerById(state, slot.ownerId) : null;
      if (slot.mortgaged) extraClass += " mortgaged";
      const pips = slot.hasHQ ? "★" : slot.centers > 0 ? "▪".repeat(slot.centers) : "";
      inner = `
        <div class="tile-bar" style="background:${set.color}"></div>
        <div class="tile-label">${prop.shortName}</div>
        ${slot.militaryBase ? `<div class="tile-base" title="Military Base (+10% rent)">🎖</div>` : ""}
        ${pips ? `<div class="tile-pips" style="color:${owner ? owner.color : "#111"}" title="${slot.hasHQ ? "Campaign HQ" : `${slot.centers} Center(s)`}">${pips}</div>` : ""}
        ${owner ? `<div class="tile-owner-dot" style="background:${owner.color}" title="Owned by ${escapeHtml(owner.name)}"></div>` : ""}
      `;
    } else {
      const icon = tile.type === "leak" ? "📰" : tile.type === "october" ? "🎃" : "⚡";
      inner = `<div class="tile-label">${icon}<br>${tile.label}</div>`;
    }

    const tokenHTML = tokens.length
      ? `<div class="tile-tokens">${tokens
          .map(
            (t) =>
              `<span class="token ${hoppingPlayerId === t.id ? "hopping" : ""}" style="background:${t.color}" title="${escapeHtml(t.name)}">${t.index + 1}</span>`
          )
          .join("")}</div>`
      : "";

    return `
      <div class="tile ${extraClass} ${isActivePos ? "active-pos" : ""}" style="${style}" data-tile-index="${idx}" title="${escapeHtml(tile.fullName)}">
        ${inner}
        ${tokenHTML}
      </div>
    `;
  }).join("");

  const [d1, d2] = state.lastDice;

  let turnActionsHTML = "";
  if (state.phase === "pregame") {
    turnActionsHTML = `<span style="font-size:12.5px;font-weight:700;color:var(--muted)">Resolving pre-game career bonuses…</span>`;
  } else if (state.phase === "ended") {
    const winner = getPlayerById(state, state.winnerId);
    turnActionsHTML = `<button class="btn btn-primary btn-sm" id="btn-show-victory">🏆 Winner: ${escapeHtml(winner?.name || "")}</button>
      <button class="btn btn-ghost btn-sm" id="btn-replay-night">📺 Replay Election Night</button>`;
  } else if (current.isAI) {
    turnActionsHTML = `<span style="font-size:12.5px;font-weight:700;color:var(--muted)">🤖 ${escapeHtml(current.name)} is campaigning…</span>`;
  } else if (uiState.moving) {
    turnActionsHTML = `<span style="font-size:12.5px;font-weight:700;color:var(--muted)">Moving…</span>`;
  } else if (!state.rolledThisTurn) {
    if (current.inJail) {
      turnActionsHTML = `
        <button class="btn btn-crimson btn-sm" id="btn-jail-pay" ${current.cash < 50 ? "disabled" : ""}>Pay $50M Bail</button>
        ${current.pardonCards > 0 ? `<button class="btn btn-emerald btn-sm" id="btn-jail-pardon">Use Pardon (${current.pardonCards})</button>` : ""}
        <button class="btn btn-primary btn-sm" id="btn-roll">Roll Doubles to Escape</button>
      `;
    } else {
      turnActionsHTML = `<button class="btn btn-primary" id="btn-roll">🎲 Roll Dice</button>`;
    }
  } else {
    turnActionsHTML = `<button class="btn btn-navy" id="btn-end-turn">End Turn →</button>`;
  }

  const sidebarPlayers = state.players
    .map((p) => {
      const { ev, statesWon } = calculatePlayerEV(state, p.id);
      const pct = Math.min(100, Math.round((ev / state.targetEV) * 100));
      const isCur = p.id === current.id;
      const vpObj = p.vpId ? VICE_PRESIDENTS.find((v) => v.id === p.vpId) : null;
      return `
        <div class="player-card ${isCur ? "active" : ""}" style="--p-color:${p.color}">
          <div class="pc-top">
            <div>
              <div class="pc-name">${p.careerIcon} ${escapeHtml(p.name)} ${p.isAI ? "<small>(AI)</small>" : ""}</div>
              <div class="pc-career">${p.careerName} • ${statesWon.length} state(s) won</div>
            </div>
            <div class="pc-ev">${ev} / ${state.targetEV}</div>
          </div>
          <div class="ev-bar"><span style="width:${pct}%"></span></div>
          <div class="pc-stats">
            <span>💰 ${formatMoney(p.cash)}</span>
            <span>📶 Lv.${p.networking} (${formatMoney(getNetworkingIncome(p))})</span>
            <span>📊 App: ${p.approval >= 0 ? "+" : ""}${p.approval}</span>
            <span>🔄 Lap ${p.laps}</span>
            <span>🤝 ${p.tradePermits}</span>
          </div>
          <div class="pc-badges">
            ${p.inJail ? `<span class="mini-badge jail">JAILED</span>` : ""}
            ${vpObj ? `<span class="mini-badge vp">${vpObj.icon} ${vpObj.name}</span>` : ""}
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

  const anyBuildable =
    !current.isAI && PROPERTIES.some((prop) => canBuildOnProperty(state, current.id, prop.id).ok);

  return `
    <header class="topbar">
      <div class="brand">
        <span style="font-size:24px">🇺🇸</span>
        <div>
          <div class="brand-title">Campaign: The Game</div>
          <div class="brand-sub">The Race to ${state.targetEV} EV • ${state.options.mode === "blitz" ? "Blitz" : "Standard"}</div>
        </div>
      </div>
      <div class="topbar-stats">
        <span class="stat-chip">Round ${state.round}${state.options.electionRound ? ` of ${state.options.electionRound}` : ""}</span>
        ${state.phase !== "ended" && getRoundsLeft(state) <= 10 ? `<span class="stat-chip election">🗳️ ${getRoundsLeft(state) === 1 ? "Final round!" : `Election Day: ${getRoundsLeft(state)} rounds left`}</span>` : ""}
        <span class="stat-chip">Target: ${state.targetEV} EV</span>
        <span class="stat-chip pot">🎉 Donor Ball: ${formatMoney(state.donorBallPot)}</span>
      </div>
      <div class="topbar-actions">
        <button class="btn btn-sm btn-ghost" style="color:#fff;border-color:rgba(255,255,255,.3)" id="btn-open-rules">Rules</button>
        <button class="btn btn-sm btn-ghost" style="color:#fff;border-color:rgba(255,255,255,.3)" id="btn-toggle-mute">${isMuted() ? "🔇" : "🔊"}</button>
        <button class="btn btn-sm btn-crimson" id="btn-new-game">New Game</button>
      </div>
    </header>

    <main class="game-layout">
      <div class="board-wrap">
        <div class="board-grid">
          ${tilesHTML}
          <section class="board-center">
            <div class="center-header">
              <div>
                <h2 class="center-title">Electoral College Map</h2>
                <div class="center-sub">Hover any tile or state for live details • Click to inspect</div>
              </div>
              <div style="font-size:12px;font-weight:700;color:var(--navy)">
                Turn: ${current.careerIcon} ${escapeHtml(current.name)}
              </div>
            </div>

            <div class="map-container">
              ${renderUSMapSVG(state, true)}
              <div class="hover-lens" id="hover-lens"></div>
            </div>

            <div class="turn-banner" style="border-left-color:${current.color}">
              <div class="turn-who">
                <span class="turn-dot" style="background:${current.color}"></span>
                <div>
                  <div style="font-weight:800;font-size:13.5px">${escapeHtml(current.name)} <span style="font-weight:600;color:var(--muted)">• ${current.careerName}</span></div>
                  <div style="font-size:11.5px;color:var(--muted)">Tile: <strong>${escapeHtml(BOARD_TILES[current.position].fullName)}</strong> • Lap income ${formatMoney(netIncome)}</div>
                </div>
              </div>

              <div class="dice-box">
                <div class="die ${diceRolling ? "rolling" : ""}">${d1}</div>
                <div class="die ${diceRolling ? "rolling" : ""}">${d2}</div>
              </div>

              <div class="turn-actions">
                ${turnActionsHTML}
              </div>
            </div>
          </section>
        </div>
      </div>

      <aside class="sidebar">
        <div class="panel">
          <h3>Candidates</h3>
          ${sidebarPlayers}
        </div>

        <div class="panel">
          <h3>Campaign Actions</h3>
          <div class="quick-actions">
            <button class="btn btn-sm btn-navy" id="btn-open-build" ${!anyBuildable || state.phase === "ended" ? "disabled" : ""}>🏗️ Build Centers</button>
            <button class="btn btn-sm btn-emerald" id="btn-upgrade-net" ${!canUpgradeNet ? "disabled" : ""}>
              📶 Net +1 ${current.networking < 3 ? `(${formatMoney(NETWORKING_UPGRADE_COST[current.networking])})` : "(MAX)"}
            </button>
            <button class="btn btn-sm btn-navy" id="btn-open-trade" ${current.isAI || current.tradedThisTurn || current.tradePermits <= 0 || state.phase === "ended" ? "disabled" : ""}>🤝 Trade (${current.tradePermits})</button>
            <button class="btn btn-sm btn-ghost" id="btn-open-props">📋 My Properties</button>
            ${
              !current.isAI && current.inspireCards > 0
                ? `<button class="btn btn-sm btn-primary" id="btn-use-inspire" style="grid-column:span 2">✊ Play Inspire (+4 App, +$75M)</button>`
                : ""
            }
            ${
              !current.isAI && current.unplacedMilitaryBases > 0
                ? `<button class="btn btn-sm btn-primary" id="btn-place-base" style="grid-column:span 2">🎖 Place Military Base (${current.unplacedMilitaryBases} left)</button>`
                : ""
            }
          </div>
        </div>

        <div class="panel">
          <div class="sidebar-tabs">
            <button class="tab-btn ${sidebarTab === "wire" ? "active" : ""}" data-sidebar-tab="wire">📰 Wire</button>
            <button class="tab-btn ${sidebarTab === "tracker" ? "active" : ""}" data-sidebar-tab="tracker">🎨 Sets</button>
          </div>
          ${
            sidebarTab === "wire"
              ? `<div class="log-list">${logHTML}</div>`
              : `<div class="log-list">${trackerHTML}</div>`
          }
        </div>
      </aside>
    </main>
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
      return `
        <div class="tracker-row" style="--set-color:${set.color}">
          <strong>${set.name.replace(" Set", "")}</strong>
          <div class="tracker-dots">${dots}</div>
        </div>
      `;
    })
    .join("");
}

export function renderDeedCard(state, propertyId) {
  const prop = PROPERTY_MAP[propertyId];
  const set = PROPERTY_SETS[prop.setId];
  const st = STATES[prop.state];
  const slot = state.ownership[propertyId];
  const owner = slot.ownerId ? getPlayerById(state, slot.ownerId) : null;
  const currentRent = owner ? getPropertyRent(state, propertyId) : prop.rents[0];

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
          <span>EV: ${st.ev} (${st.propsRequired} prop${st.propsRequired > 1 ? "s" : ""})</span>
          <span>Center: ${formatMoney(prop.centerCost)} • HQ: ${formatMoney(prop.hqCost)}</span>
        </div>
        ${
          owner
            ? `<div style="margin-top:8px;font-size:12px;text-align:center;color:${owner.color};font-weight:800">
                 Owner: ${escapeHtml(owner.name)} • ${slot.mortgaged ? "MORTGAGED ($0 rent)" : `Charge: ${formatMoney(currentRent)}`}${slot.militaryBase ? " (incl. +10% Military Base)" : ""}
               </div>`
            : `<div style="margin-top:8px;font-size:12px;text-align:center;color:var(--emerald);font-weight:800">Available for Endorsement</div>`
        }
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
        st.propsRequired > 1 && state.options.swingStates
          ? `has <strong>${st.propsRequired} endorsements</strong>. Once all are claimed, whoever holds the most wins it, and the governor breaks ties.`
          : `requires <strong>${st.propsRequired} endorsement${st.propsRequired > 1 ? "s" : ""}</strong> to capture.`
      }
      Status: <strong style="color:${winner ? winner.color : "var(--muted)"}">${winner ? `WON by ${escapeHtml(winner.name)}` : "Still Up for Grabs"}</strong>
    </p>
    <div class="list-grid">${cards}</div>
  `;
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

export function renderMyPropertiesBody(state, player) {
  const props = getPlayerProperties(state, player.id);
  if (props.length === 0) return `<p>You don't own any endorsements yet. Land on unowned properties and buy them!</p>`;
  const items = props
    .map((prop) => {
      const slot = state.ownership[prop.id];
      const set = PROPERTY_SETS[prop.setId];
      const mVal = getMortgageValue(prop.id);
      const uCost = getUnmortgageCost(prop.id);
      return `
        <div class="prop-item" style="--set-color:${set.color}">
          <strong>${prop.name}</strong>
          <span style="color:var(--muted)">${set.name} • ${STATES[prop.state].name} (${STATES[prop.state].ev} EV)</span>
          <span>Charge: <strong>${slot.mortgaged ? "$0 (Mortgaged)" : formatMoney(getPropertyRent(state, prop.id))}</strong></span>
          <span>${slot.hasHQ ? "🏢 HQ" : `${slot.centers}/4 Centers`}${slot.militaryBase ? " • 🎖 Base" : ""}</span>
          ${
            slot.militaryBase && player.careerId !== "military_leader" && !player.hasMilitaryVP
              ? `<button class="btn btn-sm btn-primary" data-sell-base="${prop.id}">Sell Base (+$100M)</button>`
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
