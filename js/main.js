// Main application controller for Campaign: The Game

import { BOARD_TILES } from "./data/board.js";
import { PROPERTIES, PROPERTY_MAP } from "./data/properties.js";
import { VICE_PRESIDENTS } from "./data/careers.js";
import {
  createGameState,
  addLog,
  calculatePlayerEV,
  formatMoney,
  getCurrentPlayer,
  getPlayerById,
  getPlayerProperties,
} from "./engine/state.js";
import {
  advanceTurn,
  applyInstantCardEffect,
  buyProperty,
  buildStructure,
  chooseVicePresident,
  executeTrade,
  movePlayerBy,
  payToPot,
  placeMilitaryBase,
  resolveLanding,
  rollDice,
  sellMilitaryBase,
  sendToJail,
  upgradeNetworking,
  useInspireCard,
} from "./engine/rules.js";
import {
  aiChooseGovernor,
  aiChooseMilitaryBaseTargets,
  aiChooseVP,
  aiDoPostMoveActions,
  aiEvaluateTrade,
  aiShouldAcceptOctober,
  aiShouldBuyProperty,
  aiShouldUseProtestForBadCard,
  aiShouldUseProtestForRent,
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
import { playCard, playCash, playDice, playGavel, playStateWin, playVictory, toggleMute } from "./ui/audio.js";

const appEl = document.getElementById("app");
const modalRoot = document.getElementById("modal-root");

let setupPlayers = [
  { name: "You", isAI: false, careerId: "senator" },
  { name: "Gov. Sterling", isAI: true, careerId: "tech_mogul" },
  { name: "Gen. Vance", isAI: true, careerId: "military_leader" },
];

let gameState = null;
let aiBusy = false;
let currentModalClose = null;

function init() {
  renderSetup();
}

function renderSetup() {
  closeModal();
  gameState = null;
  appEl.innerHTML = renderSetupScreen(setupPlayers);

  appEl.querySelectorAll("[data-player-count]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const n = Number(btn.dataset.playerCount);
      const defaults = [
        { name: "You", isAI: false, careerId: "senator" },
        { name: "Gov. Sterling", isAI: true, careerId: "tech_mogul" },
        { name: "Gen. Vance", isAI: true, careerId: "military_leader" },
        { name: "Mayor Rivera", isAI: true, careerId: "public_organizer" },
      ];
      while (setupPlayers.length < n) {
        setupPlayers.push(defaults[setupPlayers.length]);
      }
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

  document.getElementById("btn-start-game")?.addEventListener("click", startGame);
  document.getElementById("btn-open-rules")?.addEventListener("click", openRulesModal);
}

function startGame() {
  gameState = createGameState(setupPlayers);
  renderGame();
  processPregameQueue();
}

function renderGame() {
  if (!gameState) return;
  appEl.innerHTML = renderGameShell(gameState);

  document.getElementById("btn-open-rules")?.addEventListener("click", openRulesModal);
  document.getElementById("btn-toggle-mute")?.addEventListener("click", () => {
    toggleMute();
    renderGame();
  });
  document.getElementById("btn-new-game")?.addEventListener("click", () => {
    if (confirm("Start a brand-new campaign?")) renderSetup();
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
      renderGame();
    }
  });

  document.getElementById("btn-open-build")?.addEventListener("click", openBuildModal);
  document.getElementById("btn-upgrade-net")?.addEventListener("click", () => {
    const p = getCurrentPlayer(gameState);
    const res = upgradeNetworking(gameState, p.id);
    if (res.ok) playCash();
    renderGame();
  });
  document.getElementById("btn-open-trade")?.addEventListener("click", openTradeModal);
  document.getElementById("btn-open-props")?.addEventListener("click", openMyPropertiesModal);
  document.getElementById("btn-use-inspire")?.addEventListener("click", () => {
    const p = getCurrentPlayer(gameState);
    if (useInspireCard(gameState, p.id).ok) {
      playStateWin();
      renderGame();
    }
  });
  document.getElementById("btn-place-base")?.addEventListener("click", () => {
    const p = getCurrentPlayer(gameState);
    openPlaceMilitaryBaseModal(p, () => renderGame());
  });
  document.getElementById("btn-show-victory")?.addEventListener("click", openVictoryModal);

  // Board tile click -> inspect
  appEl.querySelectorAll("[data-tile-index]").forEach((el) => {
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

  // US Map state click -> inspect
  appEl.querySelectorAll("[data-state]").forEach((el) => {
    el.addEventListener("click", () => {
      const code = el.dataset.state;
      showModal({
        title: `State Overview: ${code}`,
        body: renderStateInspector(gameState, code),
        buttons: [{ label: "Close", cls: "btn-navy" }],
        wide: true,
      });
    });
  });
}

function getTileHelp(tile) {
  if (tile.type === "corner") {
    if (tile.corner === "fec") return "FEC Quarter (Start). Pass or land here to collect your Networking income ($100M–$250M). You may also build on any complete set you own.";
    if (tile.corner === "donor") return "Donor Ball! Land here to collect the entire pot of fines/penalties. The banker immediately replenishes it to $200M.";
    if (tile.corner === "jail") return "Federal Detention. Just visiting? Build freely. Indicted? Pay $50M bail, use a Pardon, or roll doubles.";
    if (tile.corner === "audit") return "FEC Audit. Pay a compliance assessment to the Donor Ball pot (lower if your Public Approval is high!).";
  }
  if (tile.type === "leak") return "Draw a Leak card! Leaks are mandatory events that often hinge on your Public Approval and a dice roll.";
  if (tile.type === "october") return "Draw an October Surprise! Choose whether to take a high-risk, high-reward gamble or play it safe.";
  if (tile.type === "special") return "Draw a Special Ability card! Includes Protest, Military Bases, Pardons, Windfalls, and more.";
  return "";
}

// ==================== PRE-GAME CAREER BONUSES ====================
function processPregameQueue() {
  if (!gameState) return;
  if (gameState.pregameQueue.length === 0) {
    gameState.phase = "rolling";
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
      if (aiShouldBuyProperty(gameState, player, pick.id)) {
        buyProperty(gameState, player.id, pick.id);
      } else {
        addLog(gameState, `${player.name} passes on starting option ${pick.name}.`);
      }
      if (remaining > 1) gameState.pregameQueue.unshift({ ...item, count: remaining - 1 });
      renderGame();
      return setTimeout(processPregameQueue, 350);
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
            if (res.gainedEV > 0) playStateWin();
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
            addLog(gameState, `${player.name} passes on ${pick.name}.`);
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
      return setTimeout(processPregameQueue, 350);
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
      buttons: [
        {
          label: "Skip",
          cls: "btn-ghost",
          onClick: () => processPregameQueue(),
        },
      ],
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
      return setTimeout(processPregameQueue, 350);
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
    buttons: [
      {
        label: "Done",
        cls: "btn-primary",
        onClick: () => {
          if (onDone) onDone();
        },
      },
    ],
    onMount: (el) => {
      el.querySelectorAll("[data-place-base]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (placeMilitaryBase(gameState, player.id, btn.dataset.placeBase).ok) {
            renderGame();
            if (player.unplacedMilitaryBases > 0) {
              openPlaceMilitaryBaseModal(player, onDone);
            } else {
              closeModal();
              if (onDone) onDone();
            }
          }
        });
      });
    },
  });
}

// ==================== HUMAN TURN ====================
function onHumanRoll() {
  if (!gameState || gameState.phase !== "rolling" || gameState.rolledThisTurn) return;
  const player = getCurrentPlayer(gameState);
  if (player.isAI) return;

  const [d1, d2] = rollDice();
  const sum = d1 + d2;
  const isDoubles = d1 === d2;
  gameState.lastDice = [d1, d2];
  gameState.lastRollSum = sum;
  playDice();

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
        addLog(gameState, `🎲 ${player.name} rolled ${d1}+${d2} (no doubles) and remains in Jail (${player.jailTurns}/3).`, "jail");
        gameState.rolledThisTurn = true;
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
      renderGame();
      return;
    }
    addLog(gameState, `🎲 ${player.name} rolls DOUBLES (${d1}+${d2}=${sum})! Gets another roll after this turn.`);
  } else {
    player.doublesStreak = 0;
    addLog(gameState, `🎲 ${player.name} rolls ${d1}+${d2}=${sum}.`);
  }

  const { vpEvent } = movePlayerBy(gameState, player, sum);
  gameState.rolledThisTurn = !isDoubles;
  if (isDoubles && !player.inJail) {
    // Allow another roll after resolving landing
    gameState.rolledThisTurn = false;
  }

  renderGame();
  const landing = resolveLanding(gameState, player);

  const afterLanding = () => {
    if (gameState.phase === "ended") {
      playVictory();
      return openVictoryModal();
    }
    if (vpEvent === "vp_unlocked" && !player.vpChosen && gameState.availableVPs.length > 0) {
      openVPModal(player, () => renderGame());
    } else {
      renderGame();
    }
  };

  presentLandingModal(player, landing, afterLanding);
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
          addLog(gameState, `📢 ${player.name} protests the FEC Audit and blocks the ${formatMoney(landing.fee)} fee!`, "special");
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
    showModal({
      title: landing.title,
      body: `<p style="font-size:14.5px">${escapeHtml(landing.text)}</p>`,
      dismissible: false,
      buttons,
    });
    return;
  }

  if (landing.kind === "buy_property") {
    showModal({
      title: `Available Endorsement`,
      body: renderDeedCard(gameState, landing.propertyId),
      buttons: [
        {
          label: `Buy for ${formatMoney(landing.prop.cost)}`,
          cls: "btn-emerald",
          disabled: player.cash < landing.prop.cost,
          onClick: () => {
            const res = buyProperty(gameState, player.id, landing.propertyId);
            if (res.gainedEV > 0) playStateWin();
            else playCash();
            onDone();
          },
        },
        { label: "Pass", cls: "btn-ghost", onClick: onDone },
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
        onClick: () => {
          onDone();
          openBuildModal();
        },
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
    buttons.push({
      label: `Pay ${formatMoney(landing.rent)} to ${landing.ownerName}`,
      cls: "btn-crimson",
      onClick: () => {
        const owner = getPlayerById(gameState, landing.ownerId);
        const paid = Math.min(landing.rent, player.cash);
        player.cash -= paid;
        owner.cash += paid;
        playCash();
        addLog(gameState, `💸 ${player.name} pays ${formatMoney(paid)} campaign fee to ${owner.name} for ${landing.prop.name}.`, "money");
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
          addLog(gameState, `📢 ${player.name} protests and ignores October Surprise: ${card.title}!`, "special");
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
    showModal({
      title: `🎃 OCTOBER SURPRISE: ${card.title}`,
      body: `<p style="font-size:14.5px">${escapeHtml(card.text)}</p>`,
      dismissible: false,
      buttons,
    });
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
  advanceTurn(gameState);
  renderGame();
  maybeRunAITurn();
}

// ==================== AI TURN ====================
function maybeRunAITurn() {
  if (!gameState || gameState.phase !== "rolling" || aiBusy) return;
  const player = getCurrentPlayer(gameState);
  if (!player.isAI) return;

  aiBusy = true;
  setTimeout(() => {
    try {
      runOneAIRoll(player);
    } finally {
      aiBusy = false;
    }
  }, 600);
}

function runOneAIRoll(player) {
  if (!gameState || gameState.phase === "ended") return;

  // Handle Jail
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
        advanceTurn(gameState);
        renderGame();
        return maybeRunAITurn();
      }
    }
  } else if (isDoubles) {
    player.doublesStreak += 1;
    if (player.doublesStreak >= 3) {
      sendToJail(gameState, player, "3 doubles in a row");
      advanceTurn(gameState);
      renderGame();
      return maybeRunAITurn();
    }
    addLog(gameState, `🎲 ${player.name} rolls DOUBLES (${d1}+${d2}=${sum})!`);
  } else {
    player.doublesStreak = 0;
    addLog(gameState, `🎲 ${player.name} rolls ${d1}+${d2}=${sum}.`);
  }

  const { vpEvent } = movePlayerBy(gameState, player, sum);
  if (vpEvent === "vp_unlocked" && !player.vpChosen) {
    const vpId = aiChooseVP(gameState);
    if (vpId) chooseVicePresident(gameState, player.id, vpId);
  }

  const landing = resolveLanding(gameState, player);
  if (landing.kind === "buy_property") {
    if (aiShouldBuyProperty(gameState, player, landing.propertyId)) {
      buyProperty(gameState, player.id, landing.propertyId);
    }
  } else if (landing.kind === "pay_rent") {
    if (aiShouldUseProtestForRent(player, landing.rent)) {
      player.protestCards -= 1;
      addLog(gameState, `📢 ${player.name} protests ${formatMoney(landing.rent)} rent on ${landing.prop.name}!`, "special");
    } else {
      const owner = getPlayerById(gameState, landing.ownerId);
      const paid = Math.min(landing.rent, player.cash);
      player.cash -= paid;
      owner.cash += paid;
      addLog(gameState, `💸 ${player.name} pays ${formatMoney(paid)} to ${owner.name} (${landing.prop.name}).`, "money");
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
      if (!ok) applyInstantCardEffect(gameState, player, card.failEffect);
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

  if (gameState.phase === "ended") {
    renderGame();
    playVictory();
    return openVictoryModal();
  }

  aiDoPostMoveActions(gameState, player);

  if (isDoubles && !player.inJail) {
    renderGame();
    return maybeRunAITurn();
  }

  advanceTurn(gameState);
  renderGame();
  maybeRunAITurn();
}

// ==================== MODALS ====================
function openBuildModal() {
  const player = getCurrentPlayer(gameState);
  showModal({
    title: `🏗️ Build Campaign Centers & HQ`,
    body: renderBuildModalBody(gameState, player),
    wide: true,
    buttons: [{ label: "Done", cls: "btn-primary", onClick: () => renderGame() }],
    onMount: (el) => {
      el.querySelectorAll("[data-build-prop]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const res = buildStructure(gameState, player.id, btn.dataset.buildProp);
          if (res.ok) {
            playCash();
            renderGame();
            openBuildModal();
          }
        });
      });
    },
  });
}

function openMyPropertiesModal() {
  const player = getCurrentPlayer(gameState);
  showModal({
    title: `📋 ${player.name}'s Endorsements`,
    body: renderMyPropertiesBody(gameState, player),
    wide: true,
    buttons: [{ label: "Close", cls: "btn-navy" }],
    onMount: (el) => {
      el.querySelectorAll("[data-sell-base]").forEach((btn) => {
        btn.addEventListener("click", () => {
          sellMilitaryBase(gameState, player.id, btn.dataset.sellBase);
          playCash();
          renderGame();
          openMyPropertiesModal();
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

          if (giveProps.length + recvProps.length > 5) {
            alert("Rule violation: max 5 total properties in one trade.");
            return;
          }
          if (Math.abs(cashDelta) > 1000) {
            alert("Rule violation: cash cannot exceed $1B.");
            return;
          }

          if (target.isAI) {
            const accept = aiEvaluateTrade(gameState, target, giveProps, recvProps, cashDelta);
            if (accept) {
              const res = executeTrade(gameState, from.id, target.id, giveProps, recvProps, cashDelta);
              if (res.ok) playCash();
              else alert(res.error);
            } else {
              addLog(gameState, `🤝 ${target.name} declines ${from.name}'s trade proposal.`, "trade");
              alert(`${target.name} declined your trade offer.`);
            }
            renderGame();
            if (gameState.phase === "ended") openVictoryModal();
          } else {
            const res = executeTrade(gameState, from.id, target.id, giveProps, recvProps, cashDelta);
            if (!res.ok) alert(res.error);
            else playCash();
            renderGame();
            if (gameState.phase === "ended") openVictoryModal();
          }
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

function openVictoryModal() {
  const winner = getPlayerById(gameState, gameState.winnerId);
  const standings = [...gameState.players]
    .map((p) => ({ p, ...calculatePlayerEV(gameState, p.id) }))
    .sort((a, b) => b.ev - a.ev || b.p.cash - a.p.cash);

  showModal({
    title: "Election Night Called!",
    body: `
      <div class="victory-box">
        <div class="trophy">🏆</div>
        <h2>${escapeHtml(winner?.name || "")} Wins the Presidency!</h2>
        <p>${winner?.careerIcon} ${winner?.careerName} • Final cash: ${formatMoney(winner?.cash || 0)}</p>
        <div style="text-align:left;max-width:380px;margin:16px auto 0">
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
        <p><strong>Goal:</strong> Be the first candidate to secure <strong>270 Electoral Votes</strong> across 50 states + Washington D.C. (538 EV total). Even with $1 left, hitting 270 wins immediately!</p>
        <p><strong>Starting Cash:</strong> $1.5B Super PAC (+ career bonus).</p>
        <p><strong>States vs. Property Sets:</strong></p>
        <ul>
          <li><strong>States (51)</strong> grant Electoral Votes once you own all properties in that state (Red = 1, Blue = 2, Yellow = 3 → 78 properties total).</li>
          <li><strong>Property Sets (25)</strong> share a color band. Own the full set to build Campaign Centers (1–4) and a Campaign HQ — while standing on that set <em>or</em> any corner square.</li>
        </ul>
        <p><strong>Networking (FEC Quarter Income):</strong> Lv.0 = $100M, Lv.1 = $150M, Lv.2 = $200M, Lv.3 = $250M per lap. Upgrade after your 1st lap ($250M / $500M / $1B).</p>
        <p><strong>Public Approval:</strong> Shifts your dice odds on Leaks &amp; October Surprises.</p>
        <p><strong>Donor Ball:</strong> All Leak/Audit fines go into the Donor Ball pot. Landing on it wins the entire pot (banker refills it to $200M).</p>
        <p><strong>Vice Presidents:</strong> Unlock after completing 3 full laps around the board.</p>
        <p><strong>Trading:</strong> Start with 3 Trade Permits. Max 5 properties changing hands, max $1B cash, 1 trade per turn. Both players spend 1 permit.</p>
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
  if (currentModalClose) {
    currentModalClose = null;
  }
}

init();
