// Main application controller for Campaign: The Game (v2)

import { BOARD_SIZE, BOARD_TILES } from "./data/board.js";
import { PROPERTIES, PROPERTY_MAP, PROPERTY_SETS } from "./data/properties.js";
import { STATES } from "./data/states.js";
import { VICE_PRESIDENTS } from "./data/careers.js";
import { LEAKS_DECK, OCTOBER_SURPRISES_DECK, SPECIAL_ABILITY_CARDS } from "./data/cards.js";
import {
  DEFAULT_OPTIONS,
  addLog,
  clearSavedGame,
  createGameState,
  formatMoney,
  getCurrentPlayer,
  getPlayerById,
  getPlayerProperties,
  getPropertyRent,
  getStandings,
  getStateControl,
  hasSavedGame,
  loadGameState,
  previewStateControl,
  saveGameState,
} from "./engine/state.js";
import {
  advanceTurn,
  applyInstantCardEffect,
  awardAuction,
  awardLapIfPassed,
  buyProperty,
  buildStructure,
  chooseVicePresident,
  executeTrade,
  mortgageProperty,
  payToPot,
  placeMilitaryBase,
  resolveLanding,
  rollDice,
  sellMilitaryBase,
  sellStructure,
  sendToJail,
  unmortgageProperty,
  upgradeNetworking,
  useInspireCard,
} from "./engine/rules.js";
import {
  aiAuctionBid,
  aiChooseGovernor,
  aiChooseMilitaryBaseTargets,
  aiChooseVP,
  aiDoPostMoveActions,
  aiEvaluateTrade,
  aiFindProactiveTrade,
  aiResolveBotTrade,
  aiShouldAcceptOctober,
  aiShouldBuyProperty,
  aiShouldUseProtestForBadCard,
  aiShouldUseProtestForRent,
  aiTryEmergencyFunds,
} from "./engine/ai.js";
import {
  escapeHtml,
  renderBuildModalBody,
  renderDeedCard,
  renderGameShell,
  renderMyPropertiesBody,
  renderSetupScreen,
  renderStateInspector,
} from "./ui/render.js";
import { renderEvChartSVG } from "./ui/usmap.js";
import { runElectionNight } from "./ui/electionnight.js";
import { playCard, playCash, playDice, playGavel, playStateWin, toggleMute } from "./ui/audio.js";

const appEl = document.getElementById("app");
const modalRoot = document.getElementById("modal-root");
const toastContainer = document.getElementById("toast-container");

let setupPlayers = [
  { name: "You", isAI: false, careerId: "senator" },
  { name: "Gov. Sterling", isAI: true, careerId: "tech_mogul" },
  { name: "Gen. Vance", isAI: true, careerId: "military_leader" },
];

let setupOptions = { ...DEFAULT_OPTIONS, disabledCards: [] };

let gameState = null;
let aiBusy = false;
let uiState = { sidebarTab: "wire", diceRolling: false, hoppingPlayerId: null, moving: false };

function init() {
  renderSetup();
}

function showToast(msg, isStateWin = false) {
  if (!toastContainer) return;
  const el = document.createElement("div");
  el.className = `toast ${isStateWin ? "state-win" : ""}`;
  el.textContent = msg;
  toastContainer.appendChild(el);
  while (toastContainer.children.length > 3) toastContainer.firstChild.remove(); // keep the map visible
  setTimeout(() => el.remove(), isStateWin ? 3800 : 2800);
}

function persist() {
  if (gameState && gameState.phase !== "ended") saveGameState(gameState);
  else if (gameState?.phase === "ended") clearSavedGame();
}

function renderSetup() {
  closeModal();
  gameState = null;
  let savedMeta = null;
  if (hasSavedGame()) {
    const saved = loadGameState();
    if (saved) {
      savedMeta = { round: saved.round, players: saved.players.length, targetEV: saved.targetEV };
    }
  }
  appEl.innerHTML = renderSetupScreen(setupPlayers, setupOptions, savedMeta);

  document.getElementById("btn-resume-save")?.addEventListener("click", () => {
    const saved = loadGameState();
    if (saved) {
      gameState = saved;
      renderGame();
      showToast("Campaign resumed!");
      maybeRunAITurn();
    }
  });
  document.getElementById("btn-clear-save")?.addEventListener("click", () => {
    clearSavedGame();
    renderSetup();
  });

  appEl.querySelectorAll("[data-player-count]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const n = Number(btn.dataset.playerCount);
      const defaults = [
        { name: "You", isAI: false, careerId: "senator" },
        { name: "Gov. Sterling", isAI: true, careerId: "tech_mogul" },
        { name: "Gen. Vance", isAI: true, careerId: "military_leader" },
        { name: "Mayor Rivera", isAI: true, careerId: "public_organizer" },
      ];
      while (setupPlayers.length < n) setupPlayers.push(defaults[setupPlayers.length]);
      if (setupPlayers.length > n) setupPlayers.length = n;
      renderSetup();
    });
  });

  appEl.querySelectorAll("[data-setup-name]").forEach((inp) => {
    inp.addEventListener("input", () => {
      setupPlayers[Number(inp.dataset.setupName)].name = inp.value;
    });
  });
  appEl.querySelectorAll("[data-setup-type]").forEach((sel) => {
    sel.addEventListener("change", () => {
      setupPlayers[Number(sel.dataset.setupType)].isAI = sel.value === "ai";
    });
  });
  appEl.querySelectorAll("[data-setup-career]").forEach((sel) => {
    sel.addEventListener("change", () => {
      setupPlayers[Number(sel.dataset.setupCareer)].careerId = sel.value;
      renderSetup();
    });
  });

  document.getElementById("opt-mode")?.addEventListener("change", (e) => {
    setupOptions.mode = e.target.value;
    setupOptions.targetEV = e.target.value === "blitz" ? 150 : 270;
    setupOptions.startingPropsPerPlayer = e.target.value === "blitz" ? 3 : 0;
    setupOptions.electionRound = e.target.value === "blitz" ? 45 : 60;
    renderSetup();
  });
  document.getElementById("opt-ai-diff")?.addEventListener("change", (e) => {
    setupOptions.aiDifficulty = e.target.value;
  });
  document.getElementById("opt-auctions")?.addEventListener("change", (e) => {
    setupOptions.auctions = e.target.value === "on";
  });
  document.getElementById("opt-election")?.addEventListener("change", (e) => {
    setupOptions.electionRound = Number(e.target.value);
  });
  document.getElementById("opt-swing")?.addEventListener("change", (e) => {
    setupOptions.swingStates = e.target.value === "on";
  });
  document.getElementById("opt-speed")?.addEventListener("change", (e) => {
    setupOptions.speed = e.target.value;
  });

  document.getElementById("btn-start-game")?.addEventListener("click", startGame);
  document.getElementById("btn-open-decks")?.addEventListener("click", openDeckCustomizerModal);
  document.getElementById("btn-open-rules")?.addEventListener("click", openRulesModal);
}

function startGame() {
  clearSavedGame();
  gameState = createGameState(setupPlayers, setupOptions);
  persist();
  renderGame();
  processPregameQueue();
}

function renderGame() {
  if (!gameState) return;
  appEl.innerHTML = renderGameShell(gameState, uiState);

  document.getElementById("btn-open-rules")?.addEventListener("click", openRulesModal);
  document.getElementById("btn-toggle-mute")?.addEventListener("click", () => {
    toggleMute();
    renderGame();
  });
  document.getElementById("btn-new-game")?.addEventListener("click", () => {
    if (confirm("Leave current game and return to setup? (Saved game stays available until you start a new one.)")) {
      renderSetup();
    }
  });

  appEl.querySelectorAll("[data-sidebar-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      uiState.sidebarTab = btn.dataset.sidebarTab;
      renderGame();
    });
  });

  document.getElementById("btn-roll")?.addEventListener("click", onHumanRoll);
  document.getElementById("btn-end-turn")?.addEventListener("click", onHumanEndTurn);
  document.getElementById("btn-jail-pay")?.addEventListener("click", () => {
    const p = getCurrentPlayer(gameState);
    if (p.cash >= 50) {
      payToPot(gameState, p, 50, "Bail");
      p.inJail = false;
      p.jailTurns = 0;
      playCash();
      persist();
      renderGame();
    }
  });
  document.getElementById("btn-jail-pardon")?.addEventListener("click", () => {
    const p = getCurrentPlayer(gameState);
    if (p.pardonCards > 0) {
      p.pardonCards -= 1;
      p.inJail = false;
      p.jailTurns = 0;
      addLog(gameState, `🪪 ${p.name} uses a Presidential Pardon to walk free!`, "special");
      persist();
      renderGame();
    }
  });

  document.getElementById("btn-open-build")?.addEventListener("click", openBuildModal);
  document.getElementById("btn-upgrade-net")?.addEventListener("click", () => {
    const p = getCurrentPlayer(gameState);
    if (upgradeNetworking(gameState, p.id).ok) {
      playCash();
      persist();
    }
    renderGame();
  });
  document.getElementById("btn-open-trade")?.addEventListener("click", openTradeModal);
  document.getElementById("btn-open-props")?.addEventListener("click", openMyPropertiesModal);
  document.getElementById("btn-use-inspire")?.addEventListener("click", () => {
    const p = getCurrentPlayer(gameState);
    if (useInspireCard(gameState, p.id).ok) {
      playStateWin();
      showToast("✊ Inspire! +4 Approval & +$75M!");
      persist();
      renderGame();
    }
  });
  document.getElementById("btn-place-base")?.addEventListener("click", () => {
    const p = getCurrentPlayer(gameState);
    openPlaceMilitaryBaseModal(p, () => {
      persist();
      renderGame();
    });
  });
  document.getElementById("btn-show-victory")?.addEventListener("click", openVictoryModal);
  document.getElementById("btn-replay-night")?.addEventListener("click", openElectionNight);

  const lens = document.getElementById("hover-lens");
  const showLens = (html) => {
    if (!lens) return;
    lens.innerHTML = html;
    lens.classList.add("visible");
  };
  const hideLens = () => lens?.classList.remove("visible");

  // Board tile hover & click
  appEl.querySelectorAll("[data-tile-index]").forEach((el) => {
    el.addEventListener("mouseenter", () => {
      const idx = Number(el.dataset.tileIndex);
      const tile = BOARD_TILES[idx];
      if (tile.type === "property") {
        const prop = PROPERTY_MAP[tile.propertyId];
        const set = PROPERTY_SETS[prop.setId];
        const slot = gameState.ownership[tile.propertyId];
        const owner = slot.ownerId ? getPlayerById(gameState, slot.ownerId) : null;
        showLens(`
          <div class="hover-lens-title">${escapeHtml(prop.name)}</div>
          <div class="hover-lens-bar" style="background:${set.color}"></div>
          <div>${set.name} • ${STATES[prop.state].name} (${STATES[prop.state].ev} EV)</div>
          <div>Cost: <strong>${formatMoney(prop.cost)}</strong> • Charge: <strong>${slot.mortgaged ? "$0 (Mtg)" : formatMoney(owner ? getPropertyRent(gameState, prop.id) : prop.rents[0])}</strong></div>
          <div>${owner ? `Owner: <strong style="color:#93c5fd">${escapeHtml(owner.name)}</strong>` : "Available"}</div>
        `);
      } else {
        showLens(`<div class="hover-lens-title">${escapeHtml(tile.fullName)}</div><div>${escapeHtml(getTileHelp(tile))}</div>`);
      }
    });
    el.addEventListener("mouseleave", hideLens);
    el.addEventListener("click", () => {
      const idx = Number(el.dataset.tileIndex);
      const tile = BOARD_TILES[idx];
      if (tile.type === "property") {
        showModal({
          title: tile.fullName,
          body: renderDeedCard(gameState, tile.propertyId),
          buttons: [{ label: "Close", cls: "btn-navy" }],
        });
      } else {
        showModal({
          title: tile.fullName,
          body: `<p style="font-size:14px">${getTileHelp(tile)}</p>`,
          buttons: [{ label: "Close", cls: "btn-navy" }],
        });
      }
    });
  });

  // US Map state hover & click
  appEl.querySelectorAll("[data-state]").forEach((el) => {
    el.addEventListener("mouseenter", () => {
      const code = el.dataset.state;
      const st = STATES[code];
      const control = getStateControl(gameState, code);
      const owner = control && control !== "mixed" ? getPlayerById(gameState, control) : null;
      showLens(`
        <div class="hover-lens-title">${escapeHtml(st.name)} (${st.ev} EV)</div>
        <div>${st.propsRequired} endorsement${st.propsRequired > 1 ? "s" : ""}${st.propsRequired > 1 && gameState.options.swingStates ? " • most wins" : " needed"}</div>
        <div>Status: <strong>${owner ? escapeHtml(owner.name) : control === "mixed" ? "Contested" : "Unclaimed"}</strong></div>
      `);
    });
    el.addEventListener("mouseleave", hideLens);
    el.addEventListener("click", () => {
      const code = el.dataset.state;
      showModal({
        title: `State Overview: ${STATES[code].name}`,
        body: renderStateInspector(gameState, code),
        buttons: [{ label: "Close", cls: "btn-navy" }],
        wide: true,
      });
    });
  });
}

function getTileHelp(tile) {
  if (tile.type === "corner") {
    if (tile.corner === "fec") return "FEC Quarter (Start). Collect Networking income ($100M–$250M). Build on any complete set.";
    if (tile.corner === "donor") return "Donor Ball! Collect the entire pot; banker refills it to $200M.";
    if (tile.corner === "jail") return "Federal Detention. Visiting? Build freely. Indicted? Pay $50M, use Pardon, or roll doubles.";
    if (tile.corner === "audit") return "FEC Audit. Pay compliance fee to the Donor Ball pot (lower if approval is high).";
  }
  if (tile.type === "leak") return "Draw a mandatory Leak card! Public Approval shifts your dice odds.";
  if (tile.type === "october") return "Draw an October Surprise! Choose risk/reward or play it safe.";
  if (tile.type === "special") return "Draw a Special Ability card (Protest, Military Bases, Pardons, Buyout, etc.).";
  return "";
}

// ==================== STEP-BY-STEP HOP ANIMATION ====================
function animateMovePlayer(player, steps, onComplete) {
  const fast = gameState.options?.speed === "fast";
  if (fast || steps <= 0) {
    const oldPos = player.position;
    player.position = (oldPos + steps) % BOARD_SIZE;
    const vpEvent = awardLapIfPassed(gameState, player, oldPos, player.position, false);
    renderGame();
    onComplete(vpEvent);
    return;
  }

  uiState.moving = true;
  uiState.hoppingPlayerId = player.id;
  let remaining = steps;
  let vpUnlocked = null;
  const stepMs = Math.max(55, Math.min(130, 950 / steps));

  const tick = () => {
    if (!gameState) return;
    const oldPos = player.position;
    player.position = (oldPos + 1) % BOARD_SIZE;
    const ev = awardLapIfPassed(gameState, player, oldPos, player.position, false);
    if (ev === "vp_unlocked") vpUnlocked = ev;
    remaining -= 1;
    renderGame();
    if (remaining > 0) {
      setTimeout(tick, stepMs);
    } else {
      uiState.moving = false;
      uiState.hoppingPlayerId = null;
      renderGame();
      onComplete(vpUnlocked);
    }
  };
  setTimeout(tick, stepMs);
}

// ==================== PRE-GAME CAREER BONUSES ====================
function processPregameQueue() {
  if (!gameState) return;
  if (gameState.pregameQueue.length === 0) {
    gameState.phase = "rolling";
    persist();
    renderGame();
    maybeRunAITurn();
    return;
  }

  const item = gameState.pregameQueue.shift();
  const player = getPlayerById(gameState, item.playerId);

  if (item.type === "draw_special") {
    applyInstantCardEffect(gameState, player, { drawSpecial: item.count });
    renderGame();
    return processPregameQueue();
  }

  if (item.type === "random_prop") {
    const remaining = item.count;
    const unowned = PROPERTIES.filter((p) => !gameState.ownership[p.id].ownerId);
    if (unowned.length === 0) return processPregameQueue();
    const pick = unowned[Math.floor(Math.random() * unowned.length)];

    if (player.isAI) {
      if (aiShouldBuyProperty(gameState, player, pick.id)) buyProperty(gameState, player.id, pick.id);
      if (remaining > 1) gameState.pregameQueue.unshift({ ...item, count: remaining - 1 });
      renderGame();
      return setTimeout(processPregameQueue, 260);
    }

    showModal({
      title: `${player.name}: Starting Endorsement Offer`,
      body: `<p style="margin-top:0">Your <strong>${player.careerName}</strong> career lets you optionally buy this random property before turn 1:</p>${renderDeedCard(gameState, pick.id)}`,
      dismissible: false,
      buttons: [
        {
          label: `Buy for ${formatMoney(pick.cost)}`,
          cls: "btn-emerald",
          disabled: player.cash < pick.cost,
          onClick: () => {
            const res = buyProperty(gameState, player.id, pick.id);
            if (res.gainedEV > 0) { playStateWin(); showToast(`⭐ ${player.name} won ${STATES[pick.state].name}!`, true); }
            else playCash();
            if (remaining > 1) gameState.pregameQueue.unshift({ ...item, count: remaining - 1 });
            renderGame();
            processPregameQueue();
          },
        },
        {
          label: "Pass",
          cls: "btn-ghost",
          onClick: () => {
            if (remaining > 1) gameState.pregameQueue.unshift({ ...item, count: remaining - 1 });
            renderGame();
            processPregameQueue();
          },
        },
      ],
    });
    return;
  }

  if (item.type === "choose_gov") {
    if (player.isAI) {
      const target = aiChooseGovernor(gameState, player);
      if (target) buyProperty(gameState, player.id, target);
      renderGame();
      return setTimeout(processPregameQueue, 260);
    }

    const govs = PROPERTIES.filter((p) => p.role === "governor" && !gameState.ownership[p.id].ownerId);
    const body = `
      <p style="margin-top:0">As <strong>Governor</strong>, choose any Governor's Mansion to purchase right now:</p>
      <div class="list-grid">
        ${govs
          .map(
            (g) => `
          <div class="prop-item">
            <strong>${g.name}</strong>
            <span>Cost: ${formatMoney(g.cost)}</span>
            <button class="btn btn-sm btn-emerald" data-pick-gov="${g.id}" ${player.cash < g.cost ? "disabled" : ""}>Buy</button>
          </div>`
          )
          .join("")}
      </div>
    `;
    showModal({
      title: `${player.name}: Choose Home Governor's Mansion`,
      body,
      wide: true,
      dismissible: false,
      buttons: [{ label: "Skip", cls: "btn-ghost", onClick: () => processPregameQueue() }],
      onMount: (el) => {
        el.querySelectorAll("[data-pick-gov]").forEach((btn) => {
          btn.addEventListener("click", () => {
            buyProperty(gameState, player.id, btn.dataset.pickGov);
            playStateWin();
            closeModal();
            renderGame();
            processPregameQueue();
          });
        });
      },
    });
    return;
  }

  if (item.type === "place_bases") {
    if (player.isAI) {
      const targets = aiChooseMilitaryBaseTargets(gameState, player, item.count);
      targets.forEach((pid) => placeMilitaryBase(gameState, player.id, pid));
      renderGame();
      return setTimeout(processPregameQueue, 260);
    }
    openPlaceMilitaryBaseModal(player, () => {
      renderGame();
      processPregameQueue();
    });
  }
}

function openPlaceMilitaryBaseModal(player, onDone) {
  const candidates = PROPERTIES.filter((p) => !gameState.ownership[p.id].militaryBase);
  const body = `
    <p style="margin-top:0">Place your Military Bases (+10% rent boost each). Remaining: <strong>${player.unplacedMilitaryBases}</strong></p>
    <div class="list-grid">
      ${candidates
        .map(
          (p) => `
        <div class="prop-item">
          <strong>${p.name}</strong>
          <span>Base Rent: ${formatMoney(p.rents[0])}</span>
          <button class="btn btn-sm btn-navy" data-place-base="${p.id}">Place Base</button>
        </div>`
        )
        .join("")}
    </div>
  `;
  showModal({
    title: `${player.name}: Station Military Bases`,
    body,
    wide: true,
    dismissible: false,
    buttons: [{ label: "Done", cls: "btn-primary", onClick: () => onDone && onDone() }],
    onMount: (el) => {
      el.querySelectorAll("[data-place-base]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (placeMilitaryBase(gameState, player.id, btn.dataset.placeBase).ok) {
            renderGame();
            if (player.unplacedMilitaryBases > 0) openPlaceMilitaryBaseModal(player, onDone);
            else { closeModal(); if (onDone) onDone(); }
          }
        });
      });
    },
  });
}

// ==================== AUCTION MODAL ====================
function openAuctionModal(propertyId, onDone) {
  const prop = PROPERTY_MAP[propertyId];
  let currentBid = Math.max(10, Math.round(prop.cost * 0.4));
  let leaderId = null;
  let roundCount = 0;

  const renderAuction = () => {
    const leader = leaderId ? getPlayerById(gameState, leaderId) : null;
    const humanPlayers = gameState.players.filter((p) => !p.isAI);
    const body = `
      ${renderDeedCard(gameState, propertyId)}
      <div style="text-align:center;margin:10px 0">
        <div style="font-size:13px;color:var(--muted)">Current Highest Bid</div>
        <div style="font-size:28px;font-weight:900;color:var(--navy)">${formatMoney(currentBid)}</div>
        <div style="font-size:13px;font-weight:700;color:${leader ? leader.color : "var(--muted)"}">
          ${leader ? `Leader: ${escapeHtml(leader.name)}` : "No bids yet — starting bid shown"}
        </div>
      </div>
      <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:8px">
        ${humanPlayers
          .map(
            (hp) => `
          <button class="btn btn-sm btn-emerald" data-bid="${hp.id}" ${hp.cash < currentBid + 10 ? "disabled" : ""}>
            ${escapeHtml(hp.name)}: Bid ${formatMoney(currentBid + 10)}
          </button>`
          )
          .join("")}
        <button class="btn btn-sm btn-navy" id="btn-ai-bid-round">Let AI Bid</button>
      </div>
    `;

    showModal({
      title: `🔨 Auction: ${prop.name}`,
      body,
      dismissible: false,
      buttons: [
        {
          label: leader ? `Sell to ${leader.name} (${formatMoney(currentBid)})` : "No Sale (Skip)",
          cls: leader ? "btn-primary" : "btn-ghost",
          onClick: () => {
            if (leaderId) {
              const res = awardAuction(gameState, leaderId, propertyId, currentBid);
              toastRivalWin(res, prop);
              if (res.gainedEV > 0) {
                playStateWin();
                showToast(`⭐ ${getPlayerById(gameState, leaderId).name} won ${STATES[prop.state].name} at auction!`, true);
              } else {
                playCash();
              }
            } else {
              addLog(gameState, `🔨 Auction ended with no buyer for ${prop.name}.`);
            }
            persist();
            onDone();
          },
        },
      ],
      onMount: (el) => {
        el.querySelectorAll("[data-bid]").forEach((btn) => {
          btn.addEventListener("click", () => {
            leaderId = btn.dataset.bid;
            currentBid += 10;
            playCash();
            // Let AIs counter once
            let countered = false;
            for (const ai of gameState.players.filter((p) => p.isAI && p.id !== leaderId)) {
              const bid = aiAuctionBid(gameState, ai, propertyId, currentBid);
              if (bid) {
                currentBid = bid;
                leaderId = ai.id;
                countered = true;
                break;
              }
            }
            if (countered) showToast(`${getPlayerById(gameState, leaderId).name} bids ${formatMoney(currentBid)}!`);
            renderAuction();
          });
        });

        el.querySelector("#btn-ai-bid-round")?.addEventListener("click", () => {
          roundCount += 1;
          let anyBid = false;
          for (const ai of gameState.players.filter((p) => p.isAI && p.id !== leaderId)) {
            const bid = aiAuctionBid(gameState, ai, propertyId, currentBid);
            if (bid) {
              currentBid = bid;
              leaderId = ai.id;
              anyBid = true;
              break;
            }
          }
          if (!anyBid) showToast("All AI candidates pass at this price.");
          else if (roundCount > 12) showToast("Auction heating up — close whenever ready!");
          renderAuction();
        });
      },
    });
  };

  renderAuction();
}

// ==================== HUMAN TURN ====================
function onHumanRoll() {
  if (!gameState || gameState.phase !== "rolling" || gameState.rolledThisTurn || uiState.moving) return;
  const player = getCurrentPlayer(gameState);
  if (player.isAI) return;

  const [d1, d2] = rollDice();
  const sum = d1 + d2;
  const isDoubles = d1 === d2;
  gameState.lastDice = [d1, d2];
  gameState.lastRollSum = sum;
  uiState.diceRolling = true;
  playDice();
  renderGame();

  setTimeout(() => {
    uiState.diceRolling = false;
    if (player.inJail) {
      if (isDoubles) {
        player.inJail = false;
        player.jailTurns = 0;
        addLog(gameState, `🎲 ${player.name} rolls doubles (${d1}+${d2}) and escapes Jail!`, "jail");
      } else {
        player.jailTurns += 1;
        if (player.jailTurns >= 3) {
          payToPot(gameState, player, 50, "Forced Bail after 3 attempts");
          player.inJail = false;
          player.jailTurns = 0;
        } else {
          addLog(gameState, `🎲 ${player.name} rolled ${d1}+${d2} (no doubles) and stays in Jail (${player.jailTurns}/3).`, "jail");
          gameState.rolledThisTurn = true;
          persist();
          renderGame();
          return;
        }
      }
    } else if (isDoubles) {
      player.doublesStreak += 1;
      if (player.doublesStreak >= 3) {
        playGavel();
        sendToJail(gameState, player, "3 doubles in a row — money laundering!");
        gameState.rolledThisTurn = true;
        persist();
        renderGame();
        return;
      }
      addLog(gameState, `🎲 ${player.name} rolls DOUBLES (${d1}+${d2}=${sum})! Roll again after resolving.`);
    } else {
      player.doublesStreak = 0;
      addLog(gameState, `🎲 ${player.name} rolls ${d1}+${d2}=${sum}.`);
    }

    animateMovePlayer(player, sum, (vpEvent) => {
      gameState.rolledThisTurn = !isDoubles || player.inJail;
      const landing = resolveLanding(gameState, player);

      const afterLanding = () => {
        persist();
        if (gameState.phase === "ended") {
          return openElectionNight();
        }
        if (vpEvent === "vp_unlocked" && !player.vpChosen && gameState.availableVPs.length > 0) {
          openVPModal(player, () => {
            persist();
            renderGame();
          });
        } else {
          renderGame();
        }
      };

      presentLandingModal(player, landing, afterLanding);
    });
  }, gameState.options?.speed === "fast" ? 90 : 320);
}

function presentLandingModal(player, landing, onDone) {
  if (landing.kind === "info") {
    showModal({
      title: landing.title,
      body: `<p style="font-size:14.5px">${escapeHtml(landing.text)}</p>`,
      buttons: [{ label: "Continue", cls: "btn-primary", onClick: onDone }],
    });
    return;
  }

  if (landing.kind === "audit") {
    const buttons = [];
    if (player.protestCards > 0) {
      buttons.push({
        label: `📢 Use Protest (Block Fee)`,
        cls: "btn-emerald",
        onClick: () => {
          player.protestCards -= 1;
          addLog(gameState, `📢 ${player.name} protests the FEC Audit!`, "special");
          onDone();
        },
      });
    }
    buttons.push({
      label: `Pay ${formatMoney(landing.fee)} to Donor Ball`,
      cls: "btn-crimson",
      onClick: () => {
        payToPot(gameState, player, landing.fee, "FEC Audit");
        onDone();
      },
    });
    showModal({ title: landing.title, body: `<p style="font-size:14.5px">${escapeHtml(landing.text)}</p>`, dismissible: false, buttons });
    return;
  }

  if (landing.kind === "buy_property") {
    showModal({
      title: `Available Endorsement`,
      body: renderDeedCard(gameState, landing.propertyId) + rivalWinWarning(player, landing.prop),
      buttons: [
        {
          label: `Buy for ${formatMoney(landing.prop.cost)}`,
          cls: "btn-emerald",
          disabled: player.cash < landing.prop.cost,
          onClick: () => {
            const res = buyProperty(gameState, player.id, landing.propertyId);
            toastRivalWin(res, landing.prop);
            if (res.gainedEV > 0) {
              playStateWin();
              showToast(`⭐ ${player.name} won ${STATES[landing.prop.state].name} (+${STATES[landing.prop.state].ev} EV)!`, true);
            } else {
              playCash();
            }
            onDone();
          },
        },
        {
          label: gameState.options?.auctions ? "Pass (Send to Auction)" : "Pass",
          cls: "btn-ghost",
          onClick: () => {
            if (gameState.options?.auctions) openAuctionModal(landing.propertyId, onDone);
            else onDone();
          },
        },
      ],
    });
    return;
  }

  if (landing.kind === "own_property") {
    const buttons = [];
    if (landing.canBuildAny) {
      buttons.push({
        label: "🏗️ Open Build Manager",
        cls: "btn-emerald",
        onClick: () => { onDone(); openBuildModal(); },
      });
    }
    buttons.push({ label: "Continue", cls: "btn-navy", onClick: onDone });
    showModal({
      title: `Your Endorsement: ${landing.prop.name}`,
      body: `${renderDeedCard(gameState, landing.propertyId)}<p style="text-align:center;font-size:13px">${landing.canBuildAny ? "You own the entire set — you can build Campaign Centers right now!" : "You already hold this endorsement."}</p>`,
      buttons,
    });
    return;
  }

  if (landing.kind === "pay_rent") {
    const buttons = [];
    if (player.protestCards > 0) {
      buttons.push({
        label: "📢 Protest! (Block Charge)",
        cls: "btn-emerald",
        onClick: () => {
          player.protestCards -= 1;
          addLog(gameState, `📢 ${player.name} plays PROTEST to block ${formatMoney(landing.rent)} rent owed to ${landing.ownerName}!`, "special");
          onDone();
        },
      });
    }
    if (player.cash < landing.rent) {
      buttons.push({
        label: "🏦 Mortgage Properties First",
        cls: "btn-primary",
        onClick: () => {
          openMyPropertiesModal(() => presentLandingModal(player, landing, onDone));
        },
      });
    }
    buttons.push({
      label: `Pay ${formatMoney(Math.min(landing.rent, player.cash))} to ${landing.ownerName}`,
      cls: "btn-crimson",
      onClick: () => {
        const owner = getPlayerById(gameState, landing.ownerId);
        const paid = Math.min(landing.rent, player.cash);
        player.cash -= paid;
        owner.cash += paid;
        if (player.stats) player.stats.biggestRentPaid = Math.max(player.stats.biggestRentPaid, paid);
        if (owner.stats) owner.stats.totalRentCollected += paid;
        playCash();
        addLog(gameState, `💸 ${player.name} pays ${formatMoney(paid)} to ${owner.name} (${landing.prop.name}).`, "money");
        onDone();
      },
    });
    showModal({
      title: `Opponent Turf: ${landing.prop.name}`,
      body: `${renderDeedCard(gameState, landing.propertyId)}<p style="text-align:center;font-weight:700">Pay ${formatMoney(landing.rent)} to ${escapeHtml(landing.ownerName)}.</p>`,
      dismissible: false,
      buttons,
    });
    return;
  }

  if (landing.kind === "leak") {
    playCard();
    const card = landing.card;
    const buttons = [];
    if (player.protestCards > 0) {
      buttons.push({
        label: "📢 Protest! (Cancel Leak)",
        cls: "btn-emerald",
        onClick: () => {
          player.protestCards -= 1;
          addLog(gameState, `📢 ${player.name} protests and blocks Leak: ${card.title}!`, "special");
          onDone();
        },
      });
    }
    if (card.type === "approval_roll") {
      buttons.push({
        label: "🎲 Roll 2 Dice",
        cls: "btn-primary",
        onClick: () => {
          const [d1, d2] = rollDice();
          const sum = d1 + d2;
          gameState.lastDice = [d1, d2];
          playDice();
          const ok = card.checkSuccess(sum, player.approval);
          if (ok) {
            if (player.stats) player.stats.leaksSurvived += 1;
            addLog(gameState, `📰 Leak (${card.title}): ${player.name} rolled ${d1}+${d2}=${sum} — PASSED!`);
          } else {
            addLog(gameState, `📰 Leak (${card.title}): ${player.name} rolled ${d1}+${d2}=${sum} — FAILED!`, "jail");
            applyInstantCardEffect(gameState, player, card.failEffect);
          }
          showModal({
            title: ok ? "Leak Survived!" : "Leak Penalty!",
            body: `<p style="font-size:15px">You rolled <strong>${d1} + ${d2} = ${sum}</strong> (Approval: ${player.approval}).</p><p>${escapeHtml(ok ? card.successText : card.failText)}</p>`,
            buttons: [{ label: "Continue", cls: "btn-navy", onClick: onDone }],
          });
        },
      });
    } else {
      buttons.push({
        label: "Accept Outcome",
        cls: "btn-navy",
        onClick: () => {
          applyInstantCardEffect(gameState, player, card.effect);
          if (card.effect?.goToJail) playGavel();
          onDone();
        },
      });
    }
    showModal({
      title: `📰 LEAK: ${card.title}`,
      body: `<p style="font-size:14.5px">${escapeHtml(card.text)}</p>${card.rulesLabel ? `<div style="background:#fff;border:1px solid var(--border);padding:10px;border-radius:8px;font-size:12.5px"><strong>Approval Table:</strong><br>${escapeHtml(card.rulesLabel)}</div>` : ""}`,
      dismissible: false,
      buttons,
    });
    return;
  }

  if (landing.kind === "october") {
    playCard();
    const card = landing.card;
    const buttons = [];
    if (player.protestCards > 0) {
      buttons.push({
        label: "📢 Protest! (Skip Card)",
        cls: "btn-emerald",
        onClick: () => {
          player.protestCards -= 1;
          addLog(gameState, `📢 ${player.name} protests October Surprise: ${card.title}!`, "special");
          onDone();
        },
      });
    }
    buttons.push({
      label: card.acceptLabel,
      cls: "btn-primary",
      disabled: card.acceptCost && player.cash < card.acceptCost,
      onClick: () => {
        if (card.acceptCost) player.cash -= card.acceptCost;
        const [d1, d2] = rollDice();
        const sum = d1 + d2;
        gameState.lastDice = [d1, d2];
        playDice();
        const ok = card.checkSuccess(sum, player.approval);
        if (ok) {
          if (player.stats) player.stats.octoberWins += 1;
          applyInstantCardEffect(gameState, player, card.acceptSuccessEffect);
          playCash();
        } else {
          applyInstantCardEffect(gameState, player, card.acceptFailEffect);
          if (card.acceptFailEffect?.goToJail) playGavel();
        }
        showModal({
          title: ok ? "October Gambit Paid Off!" : "October Backfire!",
          body: `<p>Rolled <strong>${d1} + ${d2} = ${sum}</strong>.</p><p>${escapeHtml(ok ? card.acceptSuccessText : card.acceptFailText)}</p>`,
          buttons: [{ label: "Continue", cls: "btn-navy", onClick: onDone }],
        });
      },
    });
    buttons.push({
      label: card.declineLabel,
      cls: "btn-ghost",
      onClick: () => {
        applyInstantCardEffect(gameState, player, card.declineEffect);
        addLog(gameState, `🎃 ${player.name}: ${card.declineText}`);
        onDone();
      },
    });
    showModal({ title: `🎃 OCTOBER SURPRISE: ${card.title}`, body: `<p style="font-size:14.5px">${escapeHtml(card.text)}</p>`, dismissible: false, buttons });
    return;
  }

  if (landing.kind === "special") {
    playCard();
    const card = landing.card;
    const buttons = [];
    if (player.protestCards > 0 && card.kind === "instant" && (card.effect?.cashToPot || card.effect?.approval < 0 || card.effect?.skipTurns)) {
      buttons.push({
        label: "📢 Protest! (Block Penalty)",
        cls: "btn-emerald",
        onClick: () => {
          player.protestCards -= 1;
          addLog(gameState, `📢 ${player.name} protests Special Ability: ${card.name}!`, "special");
          onDone();
        },
      });
    }
    buttons.push({
      label: "Apply Card",
      cls: "btn-primary",
      onClick: () => {
        if (card.kind === "protest") player.protestCards += 1;
        else if (card.kind === "pardon") player.pardonCards += 1;
        else applyInstantCardEffect(gameState, player, card.effect);
        addLog(gameState, `⚡ ${player.name} draws Special Ability: ${card.name}.`, "special");
        onDone();
      },
    });
    showModal({
      title: `⚡ SPECIAL ABILITY: ${card.name}`,
      body: `<p style="font-size:14.5px">${escapeHtml(card.text)}</p><p style="font-size:12px;color:var(--muted)">Special Ability cards cannot be declined (unless blocked with a Protest card).</p>`,
      dismissible: false,
      buttons,
    });
  }
}

function onHumanEndTurn() {
  if (!gameState || gameState.phase === "ended") return;
  finishTurn();
}

function finishTurn() {
  advanceTurn(gameState);
  persist();
  renderGame();
  if (gameState.phase === "ended") {
    return openElectionNight();
  }
  maybeRunAITurn();
}

// Claiming a state's last endorsement can swing it to a rival, so say so
function toastRivalWin(res, prop) {
  if (!res?.rivalWinnerId) return;
  const rival = getPlayerById(gameState, res.rivalWinnerId);
  showToast(`⭐ ${rival.name} takes ${STATES[prop.state].name} (+${STATES[prop.state].ev} EV)!`, true);
}

function rivalWinWarning(player, prop) {
  const control = previewStateControl(gameState, prop.id, player.id);
  if (!control || control === "mixed" || control === player.id) return "";
  const rival = getPlayerById(gameState, control);
  return `<p style="text-align:center;font-size:13px;font-weight:700;color:var(--crimson)">⚠️ This is the last endorsement in ${STATES[prop.state].name}. Buying it gives ${escapeHtml(rival.name)} the state (+${STATES[prop.state].ev} EV).</p>`;
}

// ==================== AI TURN ====================
function maybeRunAITurn() {
  if (!gameState || gameState.phase !== "rolling" || aiBusy) return;
  const player = getCurrentPlayer(gameState);
  if (!player.isAI) return;

  aiBusy = true;
  const game = gameState;
  const delay = gameState.options?.speed === "fast" ? 240 : 580;
  setTimeout(() => {
    // Clear the flag first: the roll itself schedules the next bot's turn
    aiBusy = false;
    if (gameState !== game) return maybeRunAITurn(); // a different game was started meanwhile
    runOneAIRoll(player);
  }, delay);
}

function runOneAIRoll(player) {
  if (!gameState || gameState.phase === "ended") return;

  if (player.inJail) {
    if (player.pardonCards > 0) {
      player.pardonCards -= 1;
      player.inJail = false;
      player.jailTurns = 0;
      addLog(gameState, `🪪 ${player.name} uses a Pardon to leave Jail.`, "special");
    } else if (player.cash >= 100) {
      payToPot(gameState, player, 50, "Bail");
      player.inJail = false;
      player.jailTurns = 0;
    }
  }

  const [d1, d2] = rollDice();
  const sum = d1 + d2;
  const isDoubles = d1 === d2;
  gameState.lastDice = [d1, d2];
  gameState.lastRollSum = sum;

  if (player.inJail) {
    if (isDoubles) {
      player.inJail = false;
      player.jailTurns = 0;
      addLog(gameState, `🎲 ${player.name} rolls doubles and escapes Jail!`, "jail");
    } else {
      player.jailTurns += 1;
      if (player.jailTurns >= 3) {
        payToPot(gameState, player, 50, "Forced Bail");
        player.inJail = false;
        player.jailTurns = 0;
      } else {
        addLog(gameState, `🎲 ${player.name} stays in Jail.`);
        return finishTurn();
      }
    }
  } else if (isDoubles) {
    player.doublesStreak += 1;
    if (player.doublesStreak >= 3) {
      sendToJail(gameState, player, "3 doubles in a row");
      return finishTurn();
    }
    addLog(gameState, `🎲 ${player.name} rolls DOUBLES (${d1}+${d2}=${sum})!`);
  } else {
    player.doublesStreak = 0;
    addLog(gameState, `🎲 ${player.name} rolls ${d1}+${d2}=${sum}.`);
  }

  const oldPos = player.position;
  player.position = (oldPos + sum) % BOARD_SIZE;
  const vpEvent = awardLapIfPassed(gameState, player, oldPos, player.position, false);
  if (vpEvent === "vp_unlocked" && !player.vpChosen) {
    const vpId = aiChooseVP(gameState);
    if (vpId) chooseVicePresident(gameState, player.id, vpId);
  }

  const landing = resolveLanding(gameState, player);
  let recap = `${player.name} rolled ${sum} → ${BOARD_TILES[player.position].label}`;

  if (landing.kind === "buy_property") {
    if (aiShouldBuyProperty(gameState, player, landing.propertyId)) {
      const res = buyProperty(gameState, player.id, landing.propertyId);
      recap = `${player.name} bought ${landing.prop.shortName} (${formatMoney(landing.prop.cost)})`;
      toastRivalWin(res, landing.prop);
      if (res.gainedEV > 0) showToast(`⭐ ${player.name} captured ${STATES[landing.prop.state].name} (+${STATES[landing.prop.state].ev} EV)!`, true);
    }
  } else if (landing.kind === "pay_rent") {
    if (aiShouldUseProtestForRent(player, landing.rent)) {
      player.protestCards -= 1;
      addLog(gameState, `📢 ${player.name} protests ${formatMoney(landing.rent)} rent on ${landing.prop.name}!`, "special");
      recap = `${player.name} protested ${landing.prop.shortName} rent`;
    } else {
      aiTryEmergencyFunds(gameState, player, landing.rent);
      const owner = getPlayerById(gameState, landing.ownerId);
      const paid = Math.min(landing.rent, player.cash);
      player.cash -= paid;
      owner.cash += paid;
      if (player.stats) player.stats.biggestRentPaid = Math.max(player.stats.biggestRentPaid, paid);
      if (owner.stats) owner.stats.totalRentCollected += paid;
      addLog(gameState, `💸 ${player.name} pays ${formatMoney(paid)} to ${owner.name} (${landing.prop.name}).`, "money");
      recap = `${player.name} paid ${formatMoney(paid)} to ${owner.name}`;
    }
  } else if (landing.kind === "audit") {
    if (player.protestCards > 0 && landing.fee >= 70) {
      player.protestCards -= 1;
      addLog(gameState, `📢 ${player.name} protests FEC Audit fee!`, "special");
    } else {
      payToPot(gameState, player, landing.fee, "FEC Audit");
    }
  } else if (landing.kind === "leak") {
    const card = landing.card;
    if (aiShouldUseProtestForBadCard(player, "leak", card)) {
      player.protestCards -= 1;
      addLog(gameState, `📢 ${player.name} protests Leak: ${card.title}!`, "special");
    } else if (card.type === "approval_roll") {
      const [r1, r2] = rollDice();
      const ok = card.checkSuccess(r1 + r2, player.approval);
      if (ok) { if (player.stats) player.stats.leaksSurvived += 1; }
      else applyInstantCardEffect(gameState, player, card.failEffect);
      addLog(gameState, `📰 ${player.name} Leak (${card.title}): rolled ${r1 + r2} → ${ok ? "Passed" : "Failed"}`);
    } else {
      applyInstantCardEffect(gameState, player, card.effect);
    }
  } else if (landing.kind === "october") {
    const card = landing.card;
    if (aiShouldAcceptOctober(gameState, player, card)) {
      if (card.acceptCost) player.cash -= card.acceptCost;
      const [r1, r2] = rollDice();
      const ok = card.checkSuccess(r1 + r2, player.approval);
      if (ok && player.stats) player.stats.octoberWins += 1;
      applyInstantCardEffect(gameState, player, ok ? card.acceptSuccessEffect : card.acceptFailEffect);
      addLog(gameState, `🎃 ${player.name} takes October gambit (${card.title}): rolled ${r1 + r2} → ${ok ? "Success!" : "Backfire!"}`);
    } else {
      applyInstantCardEffect(gameState, player, card.declineEffect);
    }
  } else if (landing.kind === "special") {
    const card = landing.card;
    if (card.kind === "protest") player.protestCards += 1;
    else if (card.kind === "pardon") player.pardonCards += 1;
    else applyInstantCardEffect(gameState, player, card.effect);
    addLog(gameState, `⚡ ${player.name} draws Special Ability: ${card.name}.`, "special");
  }

  showToast(recap, false);

  if (gameState.phase === "ended") {
    persist();
    renderGame();
    return openElectionNight();
  }

  aiDoPostMoveActions(gameState, player);

  // Check if AI wants to propose a smart trade (bots settle between themselves)
  const tradeOffer = aiFindProactiveTrade(gameState, player);
  if (tradeOffer) {
    const target = getPlayerById(gameState, tradeOffer.toId);
    if (target?.isAI) {
      if (aiResolveBotTrade(gameState, tradeOffer)) {
        const prop = PROPERTY_MAP[tradeOffer.receiveProps[0]];
        showToast(`🤝 ${player.name} buys ${prop.shortName} from ${target.name} for ${formatMoney(tradeOffer.cashDelta)}`);
        if (gameState.phase === "ended") {
          persist();
          renderGame();
          return openElectionNight();
        }
      }
    } else if (target) {
      gameState.aiTradeCooldown = 5;
      renderGame();
      return presentIncomingTradeModal(tradeOffer, () => {
        if (isDoubles && !player.inJail) {
          persist();
          renderGame();
          return maybeRunAITurn();
        }
        finishTurn();
      });
    }
  }

  if (isDoubles && !player.inJail) {
    persist();
    renderGame();
    return maybeRunAITurn();
  }

  finishTurn();
}

function presentIncomingTradeModal(offer, onDone) {
  const from = getPlayerById(gameState, offer.fromId);
  const prop = PROPERTY_MAP[offer.receiveProps[0]];
  showModal({
    title: `🤝 Trade Offer from ${from.name}`,
    body: `
      <p style="margin-top:0"><strong>${escapeHtml(from.name)}</strong> wants to buy <strong>${prop.name}</strong> from you for <strong>${formatMoney(offer.cashDelta)}</strong> (face value: ${formatMoney(prop.cost)}).</p>
      ${renderDeedCard(gameState, prop.id)}
      <p style="font-size:12px;color:var(--muted)">Both candidates spend 1 Trade Permit if accepted.</p>
    `,
    dismissible: false,
    buttons: [
      {
        label: `Accept (+${formatMoney(offer.cashDelta)})`,
        cls: "btn-emerald",
        onClick: () => {
          executeTrade(gameState, offer.fromId, offer.toId, offer.giveProps, offer.receiveProps, offer.cashDelta);
          playCash();
          if (gameState.phase === "ended") {
            persist();
            renderGame();
            openElectionNight();
          } else onDone();
        },
      },
      {
        label: "Decline",
        cls: "btn-ghost",
        onClick: () => {
          addLog(gameState, `🤝 You decline ${from.name}'s offer for ${prop.name}.`, "trade");
          onDone();
        },
      },
    ],
  });
}

// ==================== MODALS ====================
function openBuildModal() {
  const player = getCurrentPlayer(gameState);
  showModal({
    title: `🏗️ Build / Sell Campaign Centers & HQ`,
    body: renderBuildModalBody(gameState, player),
    wide: true,
    buttons: [{ label: "Done", cls: "btn-primary", onClick: () => { persist(); renderGame(); } }],
    onMount: (el) => {
      el.querySelectorAll("[data-build-prop]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (buildStructure(gameState, player.id, btn.dataset.buildProp).ok) {
            playCash();
            persist();
            renderGame();
            openBuildModal();
          }
        });
      });
      el.querySelectorAll("[data-sell-struct]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (sellStructure(gameState, player.id, btn.dataset.sellStruct).ok) {
            playCash();
            persist();
            renderGame();
            openBuildModal();
          }
        });
      });
    },
  });
}

function openMyPropertiesModal(onClose) {
  const player = getCurrentPlayer(gameState);
  showModal({
    title: `📋 ${player.name}'s Endorsements`,
    body: renderMyPropertiesBody(gameState, player),
    wide: true,
    buttons: [{ label: "Close", cls: "btn-navy", onClick: () => onClose && onClose() }],
    onMount: (el) => {
      el.querySelectorAll("[data-sell-base]").forEach((btn) => {
        btn.addEventListener("click", () => {
          sellMilitaryBase(gameState, player.id, btn.dataset.sellBase);
          playCash();
          persist();
          renderGame();
          openMyPropertiesModal(onClose);
        });
      });
      el.querySelectorAll("[data-mortgage]").forEach((btn) => {
        btn.addEventListener("click", () => {
          mortgageProperty(gameState, player.id, btn.dataset.mortgage);
          playCash();
          persist();
          renderGame();
          openMyPropertiesModal(onClose);
        });
      });
      el.querySelectorAll("[data-unmortgage]").forEach((btn) => {
        btn.addEventListener("click", () => {
          unmortgageProperty(gameState, player.id, btn.dataset.unmortgage);
          playCash();
          persist();
          renderGame();
          openMyPropertiesModal(onClose);
        });
      });
    },
  });
}

function openTradeModal() {
  const from = getCurrentPlayer(gameState);
  const partners = gameState.players.filter((p) => p.id !== from.id && p.tradePermits > 0);
  if (partners.length === 0) {
    return showModal({
      title: "Trade Unavailable",
      body: `<p>No other candidates have Trade Permits remaining.</p>`,
      buttons: [{ label: "OK", cls: "btn-navy" }],
    });
  }

  let targetId = partners[0].id;
  const renderBody = () => {
    const target = getPlayerById(gameState, targetId);
    const myProps = getPlayerProperties(gameState, from.id);
    const theirProps = getPlayerProperties(gameState, target.id);
    return `
      <div style="margin-bottom:12px">
        <label style="font-weight:700;font-size:13px">Trade with:
          <select id="trade-partner" style="margin-left:8px;padding:5px 8px;border-radius:6px">
            ${partners.map((p) => `<option value="${p.id}" ${p.id === targetId ? "selected" : ""}>${escapeHtml(p.name)} (${p.tradePermits} permits, ${formatMoney(p.cash)})</option>`).join("")}
          </select>
        </label>
        <div style="font-size:11.5px;color:var(--muted);margin-top:4px">Limits: max 5 total properties • max $1B cash • 1 trade per turn • both spend 1 permit</div>
      </div>
      <div class="trade-cols">
        <div>
          <strong>You Offer (${escapeHtml(from.name)})</strong>
          <div class="trade-list">
            ${myProps.length ? myProps.map((p) => `<label><input type="checkbox" data-give="${p.id}" /> ${p.name} (${formatMoney(p.cost)})</label>`).join("") : `<span style="color:var(--muted)">No properties</span>`}
          </div>
          <label style="display:block;margin-top:8px;font-size:12.5px">Cash you pay ($M, 0–1000):
            <input type="number" id="trade-cash-give" min="0" max="1000" step="10" value="0" style="width:90px;padding:4px" />
          </label>
        </div>
        <div>
          <strong>You Request (${escapeHtml(target.name)})</strong>
          <div class="trade-list">
            ${theirProps.length ? theirProps.map((p) => `<label><input type="checkbox" data-recv="${p.id}" /> ${p.name} (${formatMoney(p.cost)})</label>`).join("") : `<span style="color:var(--muted)">No properties</span>`}
          </div>
          <label style="display:block;margin-top:8px;font-size:12.5px">Cash you request ($M, 0–1000):
            <input type="number" id="trade-cash-recv" min="0" max="1000" step="10" value="0" style="width:90px;padding:4px" />
          </label>
        </div>
      </div>
    `;
  };

  showModal({
    title: "🤝 Propose Backroom Trade",
    body: renderBody(),
    wide: true,
    buttons: [
      { label: "Cancel", cls: "btn-ghost" },
      {
        label: "Send Proposal",
        cls: "btn-primary",
        onClick: () => {
          const el = modalRoot;
          const target = getPlayerById(gameState, targetId);
          const giveProps = [...el.querySelectorAll("[data-give]:checked")].map((x) => x.dataset.give);
          const recvProps = [...el.querySelectorAll("[data-recv]:checked")].map((x) => x.dataset.recv);
          const cashGive = Number(el.querySelector("#trade-cash-give")?.value || 0);
          const cashRecv = Number(el.querySelector("#trade-cash-recv")?.value || 0);
          const cashDelta = cashGive - cashRecv;

          if (giveProps.length + recvProps.length > 5) return alert("Rule violation: max 5 total properties in one trade.");
          if (Math.abs(cashDelta) > 1000) return alert("Rule violation: cash cannot exceed $1B.");

          if (target.isAI) {
            if (aiEvaluateTrade(gameState, target, giveProps, recvProps, cashDelta)) {
              const res = executeTrade(gameState, from.id, target.id, giveProps, recvProps, cashDelta);
              if (res.ok) { playCash(); showToast(`🤝 ${target.name} accepted your trade!`); }
              else alert(res.error);
            } else {
              addLog(gameState, `🤝 ${target.name} declines ${from.name}'s trade proposal.`, "trade");
              showToast(`${target.name} declined your offer.`);
            }
          } else {
            const res = executeTrade(gameState, from.id, target.id, giveProps, recvProps, cashDelta);
            if (!res.ok) alert(res.error);
            else playCash();
          }
          persist();
          renderGame();
          if (gameState.phase === "ended") openElectionNight();
        },
      },
    ],
    onMount: (el) => {
      const bindPartner = () => {
        el.querySelector("#trade-partner")?.addEventListener("change", (ev) => {
          targetId = ev.target.value;
          el.querySelector(".modal-body").innerHTML = renderBody();
          bindPartner();
        });
      };
      bindPartner();
    },
  });
}

function openVPModal(player, onDone) {
  const cards = gameState.availableVPs
    .map((id) => VICE_PRESIDENTS.find((v) => v.id === id))
    .map(
      (vp) => `
      <div class="vp-card">
        <strong>${vp.icon} ${vp.name}</strong>
        <span style="color:var(--muted)">${vp.summary}</span>
        <button class="btn btn-sm btn-primary" data-pick-vp="${vp.id}">Select VP</button>
      </div>`
    )
    .join("");
  showModal({
    title: `🤝 ${player.name}: Pick Your Vice President!`,
    body: `<p style="margin-top:0">You completed 3 laps around the country! Choose your running mate:</p><div class="vp-grid">${cards}</div>`,
    wide: true,
    dismissible: false,
    buttons: [],
    onMount: (el) => {
      el.querySelectorAll("[data-pick-vp]").forEach((btn) => {
        btn.addEventListener("click", () => {
          chooseVicePresident(gameState, player.id, btn.dataset.pickVp);
          playStateWin();
          closeModal();
          if (onDone) onDone();
        });
      });
    },
  });
}

function openDeckCustomizerModal() {
  const disabled = new Set(setupOptions.disabledCards);
  const section = (title, cards, labelKey) => `
    <h4 style="margin:12px 0 6px">${title}</h4>
    <div class="deck-list">
      ${cards
        .map(
          (c) => `
        <label style="display:flex;gap:8px;align-items:flex-start;cursor:pointer">
          <input type="checkbox" data-deck-card="${c.id}" ${!disabled.has(c.id) ? "checked" : ""} />
          <span><strong>${escapeHtml(c[labelKey])}</strong> — <span style="color:var(--muted)">${escapeHtml(c.text)}</span></span>
        </label>`
        )
        .join("")}
    </div>
  `;

  showModal({
    title: "🃏 Customize Card Decks",
    wide: true,
    body: `
      <p style="margin-top:0;font-size:13px;color:var(--muted)">Uncheck any cards you want to leave out of your campaign.</p>
      ${section("Leaks Deck", LEAKS_DECK, "title")}
      ${section("October Surprises Deck", OCTOBER_SURPRISES_DECK, "title")}
      ${section("Special Ability Deck", SPECIAL_ABILITY_CARDS, "name")}
    `,
    buttons: [
      {
        label: "Enable All",
        cls: "btn-ghost",
        onClick: () => {
          setupOptions.disabledCards = [];
          renderSetup();
        },
      },
      {
        label: "Save Decks",
        cls: "btn-primary",
        onClick: () => {
          const unchecked = [...modalRoot.querySelectorAll("[data-deck-card]")].filter((x) => !x.checked).map((x) => x.dataset.deckCard);
          setupOptions.disabledCards = unchecked;
          renderSetup();
        },
      },
    ],
  });
}

function openElectionNight() {
  toastContainer.innerHTML = "";
  runElectionNight(gameState, modalRoot, openVictoryModal);
}

function openVictoryModal() {
  const winner = getPlayerById(gameState, gameState.winnerId);
  const standings = getStandings(gameState);
  const byElectionDay = gameState.endReason === "election_day";
  const [first, second] = standings;
  const howWon = !byElectionDay
    ? `Reached ${first.ev} Electoral Votes`
    : first.ev > second.ev
    ? `Led ${first.ev} to ${second.ev} when the polls closed`
    : `Tied at ${first.ev} EV, decided by ${first.p.approval !== second.p.approval ? "public approval" : "campaign cash"}`;

  const wStats = winner?.stats || {};

  showModal({
    title: byElectionDay ? "Election Day: The Polls Are Closed!" : "Election Night Called!",
    wide: true,
    body: `
      <div class="victory-box">
        <div class="trophy">🏆</div>
        <h2>${escapeHtml(winner?.name || "")} ${winner?.name === "You" ? "Win" : "Wins"} the Presidency!</h2>
        <p><strong>${howWon}</strong></p>
        <p>${winner?.careerIcon} ${winner?.careerName} • Final cash: ${formatMoney(winner?.cash || 0)} • ${gameState.round} rounds</p>
        ${renderEvChartSVG(gameState)}
        <div class="stats-grid">
          <div class="stat-card"><strong>${wStats.statesCaptured || 0}</strong>States Captured</div>
          <div class="stat-card"><strong>${wStats.buildingsBuilt || 0}</strong>Centers/HQs Built</div>
          <div class="stat-card"><strong>${wStats.auctionsWon || 0}</strong>Auctions Won</div>
          <div class="stat-card"><strong>${wStats.tradesCompleted || 0}</strong>Trades Made</div>
          <div class="stat-card"><strong>${formatMoney(wStats.totalRentCollected || 0)}</strong>Fees Collected</div>
          <div class="stat-card"><strong>${wStats.octoberWins || 0}</strong>Oct. Gambits Won</div>
        </div>
        <div style="text-align:left;max-width:440px;margin:16px auto 0">
          ${standings
            .map(
              (s, i) => `
            <div style="display:flex;justify-content:space-between;padding:7px 10px;background:#fff;border-radius:8px;margin-bottom:6px;border-left:4px solid ${s.p.color}">
              <strong>#${i + 1} ${escapeHtml(s.p.name)}</strong>
              <span><strong>${s.ev} EV</strong> • ${formatMoney(s.p.cash)}</span>
            </div>`
            )
            .join("")}
        </div>
      </div>
    `,
    buttons: [
      { label: "Play Again", cls: "btn-primary", onClick: () => renderSetup() },
      { label: "View Final Board", cls: "btn-navy" },
    ],
  });
}

function openRulesModal() {
  showModal({
    title: "Campaign: The Game — Rulebook",
    wide: true,
    body: `
      <div style="font-size:13.5px;line-height:1.55">
        <p><strong>Goal:</strong> Be the first candidate to secure <strong>270 Electoral Votes</strong> (or <strong>150 EV</strong> in Blitz mode) across 50 states + D.C. (538 EV total). Even with $1 left, hitting the target wins immediately!</p>
        <p><strong>Election Day:</strong> If nobody hits the target, the polls close after the last round (60 in Standard, 45 in Blitz, or whatever you pick at setup). The candidate with the most Electoral Votes wins. Ties go to the higher Public Approval, then the most cash. Election Night then calls the states one by one.</p>
        <p><strong>States vs. Property Sets:</strong></p>
        <ul>
          <li><strong>States (51)</strong> grant Electoral Votes once you own all endorsements in that state (78 properties total). Contested states show split-color shading on the U.S. map!</li>
          <li><strong>Swing States:</strong> once every endorsement in a state is claimed, whoever holds the most wins its Electoral Votes. The governor breaks ties. Trades can flip a state at any time. (Can be turned off at setup.)</li>
          <li><strong>Property Sets (25)</strong> share a color band. Own the full set to build Campaign Centers (1–4) and a Campaign HQ while standing on that set <em>or</em> any corner square.</li>
        </ul>
        <p><strong>Auctions &amp; Mortgages:</strong> Pass on an unowned property to send it to auction (when enabled). Raise emergency cash by mortgaging unbuilt endorsements (50% value; unmortgage for 55%) or selling buildings (50% value).</p>
        <p><strong>Networking (FEC Quarter Income):</strong> Lv.0 = $100M, Lv.1 = $150M, Lv.2 = $200M, Lv.3 = $250M per lap. Upgrade after your 1st lap ($250M / $500M / $1B).</p>
        <p><strong>Vice Presidents:</strong> Unlock after completing 3 full laps around the board.</p>
        <p><strong>Trading:</strong> Start with 3 Trade Permits. Max 5 properties changing hands, max $1B cash, 1 trade per turn. Both players spend 1 permit. AI candidates also trade with each other.</p>
      </div>
    `,
    buttons: [{ label: "Got It!", cls: "btn-primary" }],
  });
}

function showModal({ title, body, buttons = [], wide = false, dismissible = true, onMount }) {
  closeModal();
  const backdrop = document.createElement("div");
  backdrop.className = "modal-backdrop";
  backdrop.innerHTML = `
    <div class="modal ${wide ? "wide" : ""}" role="dialog" aria-modal="true">
      <div class="modal-header">
        <h2>${title}</h2>
        ${dismissible ? `<button class="modal-close" aria-label="Close">×</button>` : ""}
      </div>
      <div class="modal-body">${body}</div>
      ${
        buttons.length
          ? `<div class="modal-footer">
              ${buttons
                .map(
                  (b, i) =>
                    `<button class="btn ${b.cls || "btn-navy"}" data-modal-btn="${i}" ${b.disabled ? "disabled" : ""}>${b.label}</button>`
                )
                .join("")}
            </div>`
          : ""
      }
    </div>
  `;
  modalRoot.appendChild(backdrop);

  if (dismissible) {
    backdrop.querySelector(".modal-close")?.addEventListener("click", closeModal);
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeModal();
    });
  }

  backdrop.querySelectorAll("[data-modal-btn]").forEach((btn) => {
    const idx = Number(btn.dataset.modalBtn);
    btn.addEventListener("click", () => {
      const fn = buttons[idx].onClick;
      closeModal();
      if (fn) fn();
    });
  });

  if (onMount) onMount(backdrop);
}

function closeModal() {
  modalRoot.innerHTML = "";
}

init();
