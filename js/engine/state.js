// Game state factory and pure query helpers

import { STATES, ELECTORAL_VOTES_TO_WIN } from "../data/states.js";
import { PROPERTIES, PROPERTY_MAP, getSetProperties, getStateProperties } from "../data/properties.js";
import { CAREER_MAP, NETWORKING_INCOME } from "../data/careers.js";
import { LEAKS_DECK, OCTOBER_SURPRISES_DECK, SPECIAL_ABILITY_CARDS, INSPIRE_CARD } from "../data/cards.js";

export const PLAYER_COLORS = [
  { id: "dem", name: "Royal Blue", hex: "#1d4ed8", light: "#dbeafe" },
  { id: "rep", name: "Crimson Red", hex: "#b91c1c", light: "#fee2e2" },
  { id: "ind", name: "Campaign Gold", hex: "#b45309", light: "#fef3c7" },
  { id: "grn", name: "Emerald Green", hex: "#047857", light: "#d1fae5" },
];

export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function formatMoney(millions) {
  const abs = Math.abs(millions);
  const sign = millions < 0 ? "-" : "";
  if (abs >= 1000) {
    const b = abs / 1000;
    return `${sign}$${Number.isInteger(b) ? b : b.toFixed(2).replace(/\.?0+$/, "")}B`;
  }
  return `${sign}$${Math.round(abs)}M`;
}

export function createGameState(playerConfigs) {
  const someoneHasOrganizer = playerConfigs.some((p) => p.careerId === "public_organizer");

  const players = playerConfigs.map((cfg, idx) => {
    const career = CAREER_MAP[cfg.careerId];
    const color = PLAYER_COLORS[idx % PLAYER_COLORS.length];
    return {
      id: `p${idx}`,
      index: idx,
      name: cfg.name?.trim() || `Candidate ${idx + 1}`,
      isAI: Boolean(cfg.isAI),
      color: color.hex,
      colorLight: color.light,
      careerId: career.id,
      careerName: career.name,
      careerIcon: career.icon,
      cash: 1500 + (career.extraCash || 0), // $1.5B Super PAC + career bonus
      networking: career.networking,
      approval: career.approval,
      position: 0,
      laps: 0,
      inJail: false,
      jailTurns: 0,
      skipTurns: 0,
      doublesStreak: 0,
      tradePermits: 3,
      tradedThisTurn: false,
      unplacedMilitaryBases: career.militaryBases || 0,
      protestCards: career.hasProtest ? 1 : 0,
      pardonCards: 0,
      inspireCards: career.isInspire ? 1 : 0,
      vpId: null,
      vpPromptShown: false,
      vpChosen: false,
      vpDiscountBuild: false,
      hasMilitaryVP: false,
      bankrupt: false,
      lastEv: 0,
      specialCardsLog: [],
    };
  });

  // Sort so Senator goes first if present; otherwise keep rolled/chosen order
  const senatorIdx = players.findIndex((p) => p.careerId === "senator");
  if (senatorIdx > 0) {
    const [sen] = players.splice(senatorIdx, 1);
    players.unshift(sen);
    players.forEach((p, i) => {
      p.index = i;
    });
  }

  // Property ownership & structures
  const ownership = {};
  for (const prop of PROPERTIES) {
    ownership[prop.id] = {
      ownerId: null,
      centers: 0, // 0..4
      hasHQ: false,
      militaryBase: false,
    };
  }

  // Filter out the 2 Protest cards if someone picked Public Organizer (per Rules.docx!)
  const specialPool = someoneHasOrganizer
    ? SPECIAL_ABILITY_CARDS.filter((c) => c.kind !== "protest")
    : SPECIAL_ABILITY_CARDS;

  const state = {
    players,
    ownership,
    donorBallPot: 200, // Replenished to $200M at start & after collection
    turnIndex: 0,
    round: 1,
    phase: "pregame", // "pregame" | "rolling" | "post_move" | "ended"
    rolledThisTurn: false,
    lastDice: [1, 1],
    lastRollSum: 2,
    pendingEvent: null,
    winnerId: null,
    availableVPs: [
      "vp_senator",
      "vp_representative",
      "vp_tech_mogul",
      "vp_public_organizer",
      "vp_populist",
      "vp_military_leader",
      "vp_governor",
      "vp_civil_rights",
    ],
    decks: {
      leaks: shuffle(LEAKS_DECK.map((c) => c.id)),
      october: shuffle(OCTOBER_SURPRISES_DECK.map((c) => c.id)),
      special: shuffle(specialPool.map((c) => c.id)),
    },
    pregameQueue: [], // queue of { playerId, type: "random_prop" | "choose_gov" | "place_bases" | "draw_special", count }
    logs: [],
    turnCount: 0,
    targetEV: ELECTORAL_VOTES_TO_WIN,
    lastCapturedState: null,
    inspireCardDef: INSPIRE_CARD,
  };

  // Populate pre-game queue
  for (const p of players) {
    const career = CAREER_MAP[p.careerId];
    if (career.startRandomProps > 0) {
      state.pregameQueue.push({ playerId: p.id, type: "random_prop", count: career.startRandomProps });
    }
    if (career.chooseGovernor) {
      state.pregameQueue.push({ playerId: p.id, type: "choose_gov", count: 1 });
    }
    if (career.startSpecialCards > 0) {
      state.pregameQueue.push({ playerId: p.id, type: "draw_special", count: career.startSpecialCards });
    }
    if (career.militaryBases > 0) {
      state.pregameQueue.push({ playerId: p.id, type: "place_bases", count: career.militaryBases });
    }
  }

  addLog(state, "The Race: 2016 Edition begins! First candidate to 270 Electoral Votes wins the Presidency.");
  if (senatorIdx >= 0) {
    addLog(state, `${players[0].name} (${players[0].careerName}) goes first!`);
  }
  return state;
}

export function addLog(state, message, category = "info") {
  state.logs.unshift({
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    round: state.round,
    message,
    category,
  });
  if (state.logs.length > 80) state.logs.length = 80;
}

export function getPlayerById(state, playerId) {
  return state.players.find((p) => p.id === playerId) || null;
}

export function getCurrentPlayer(state) {
  return state.players[state.turnIndex];
}

export function getPlayerProperties(state, playerId) {
  return PROPERTIES.filter((prop) => state.ownership[prop.id].ownerId === playerId);
}

export function ownsFullSet(state, playerId, setId) {
  const setProps = getSetProperties(setId);
  return setProps.length > 0 && setProps.every((prop) => state.ownership[prop.id].ownerId === playerId);
}

export function getCompletedSets(state, playerId) {
  const setIds = [...new Set(PROPERTIES.map((p) => p.setId))];
  return setIds.filter((setId) => ownsFullSet(state, playerId, setId));
}

export function getStateControl(state, stateCode) {
  const props = getStateProperties(stateCode);
  const owners = new Set(props.map((p) => state.ownership[p.id].ownerId));
  if (owners.size === 1) {
    const [only] = owners;
    return only; // playerId or null
  }
  return "mixed";
}

export function calculatePlayerEV(state, playerId) {
  let ev = 0;
  const statesWon = [];
  for (const [code, st] of Object.entries(STATES)) {
    if (getStateControl(state, code) === playerId) {
      ev += st.ev;
      statesWon.push(code);
    }
  }
  return { ev, statesWon };
}

export function getPropertyRent(state, propertyId) {
  const prop = PROPERTY_MAP[propertyId];
  const slot = state.ownership[propertyId];
  if (!slot || !slot.ownerId) return 0;
  const level = slot.hasHQ ? 5 : slot.centers;
  let rent = prop.rents[level];
  if (slot.militaryBase) {
    rent = Math.round(rent * 1.1);
  }
  return rent;
}

export function getBuildCost(state, playerId, propertyId, isHQ = false) {
  const prop = PROPERTY_MAP[propertyId];
  const player = getPlayerById(state, playerId);
  let cost = isHQ ? prop.hqCost : prop.centerCost;
  if (player?.vpDiscountBuild) {
    cost = Math.round(cost * 0.8);
  }
  return cost;
}

export function getNetworkingIncome(player) {
  return NETWORKING_INCOME[Math.min(3, Math.max(0, player.networking))] || 100;
}

export function checkVictory(state) {
  for (const p of state.players) {
    const { ev } = calculatePlayerEV(state, p.id);
    if (ev >= state.targetEV) {
      state.winnerId = p.id;
      state.phase = "ended";
      addLog(state, `🏆 ${p.name} reaches ${ev} Electoral Votes and WINS THE PRESIDENCY!`, "victory");
      return p;
    }
  }
  return null;
}

export function drawCardId(state, deckName) {
  const deck = state.decks[deckName];
  if (deck.length === 0) {
    const source =
      deckName === "leaks"
        ? LEAKS_DECK
        : deckName === "october"
        ? OCTOBER_SURPRISES_DECK
        : SPECIAL_ABILITY_CARDS;
    state.decks[deckName] = shuffle(source.map((c) => c.id));
  }
  return state.decks[deckName].pop();
}

export function getCardById(deckName, id) {
  const list =
    deckName === "leaks"
      ? LEAKS_DECK
      : deckName === "october"
      ? OCTOBER_SURPRISES_DECK
      : SPECIAL_ABILITY_CARDS;
  return list.find((c) => c.id === id) || null;
}

export function isMilitaryBeneficiary(player) {
  return player && (player.careerId === "military_leader" || player.hasMilitaryVP);
}
