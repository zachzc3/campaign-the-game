import {stopState,selectBoard,votes} from '../data/table.js'
import {random} from "../random.js";
// Game state factory, persistence, and pure query helpers

import { STATES, ELECTORAL_VOTES_TO_WIN } from "../data/states.js";
import { PROPERTIES, PROPERTY_MAP, getSetProperties, getStateProperties } from "../data/properties.js";
import { BOARD_TILES, CORNER_INDICES } from "../data/board.js";
import { REGIONS, REGION_OF, getHomeStatePool } from "../data/regions.js";
import { characterOf } from "./campaign.js";
import { assignPersonalities } from "./personality.js";
import { isMateHome, mateEffect, newsEffect } from "./modifiers.js";
import { isUnlocked } from "./opening.js";
import { CAREER_MAP, NETWORKING_INCOME } from "../data/careers.js";
import { LEAKS_DECK, OCTOBER_SURPRISES_DECK, SPECIAL_ABILITY_CARDS, INSPIRE_CARD } from "../data/cards.js";

// Daily Challenge and the tutorial use the full campaign rules.
export const GUIDED_OPTIONS = {
  aiDifficulty: "casual",
  gradual: true, // actions arrive over the first four rounds, see opening.js
  speed: "fast",
};

export const SAVE_KEY = "campaign_the_game_save_v5" /* v5: 80-space Tabletop board with mayors, so v4 saves no longer fit */;

export const MAX_SEATS = 4;
export const PLAYER_COLORS = [
  { id: "dem", name: "Royal Blue", hex: "#1d4ed8", light: "#dbeafe" },
  { id: "rep", name: "Crimson Red", hex: "#b91c1c", light: "#fee2e2" },
  { id: "ind", name: "Campaign Gold", hex: "#b45309", light: "#fef3c7" },
  { id: "grn", name: "Emerald Green", hex: "#047857", light: "#d1fae5" },
  { id: "purple", name: "Purple", hex: "#7e22ce", light: "#f3e8ff" },
  { id: "pink", name: "Magenta", hex: "#be185d", light: "#fce7f3" },
  { id: "teal", name: "Teal", hex: "#0e7490", light: "#cffafe" },
  { id: "olive", name: "Olive", hex: "#4d7c0f", light: "#ecfccb" },
  { id: "slate", name: "Slate", hex: "#475569", light: "#e2e8f0" },
  { id: "cocoa", name: "Cocoa", hex: "#713f12", light: "#f0e2d0" },
];

export const DEFAULT_OPTIONS = {
  mode: "standard",       // "standard" | "blitz"
  targetEV: ELECTORAL_VOTES_TO_WIN,
  startingPropsPerPlayer: 0,
  auctions: true,
  electionRound: 60,      // Election Day: most EV wins after this round (0 = no limit)
  homeStart: true,        // draw a free home state, start there, buy only in its region on lap one
  contests: true,         // spend cash + approval on a dice-off for a rival endorsement
  debates: true,          // every 10 rounds, bid cash in secret for approval
  regionBonus: true,      // lead a region on Electoral Votes for extra lap income
  secretGoals: true,      // pick a hidden side mission that pays cash and approval
  runningMates: true,     // everyone picks a running mate at the convention
  mapNews: true,          // headlines change the rules in part of the country for a few rounds
  approvalPrices: true,   // approval changes what endorsements cost
  swingStates: true,      // split states go to whoever holds the most endorsements
  frontrunnerScrutiny: true, // challengers get +1 contest roll bonus vs. a runaway frontrunner
  guidedHints: true,      // contextual one-time tips during a campaign
  aiDifficulty: "competitive", // "casual" | "competitive" | "cutthroat"
  speed: "normal",        // "normal" | "fast"
  disabledCards: [],      // card IDs excluded from decks
};

export function isYou(playerOrName) {
  const name = typeof playerOrName === "string" ? playerOrName : playerOrName?.name;
  return (name || "").trim().toLowerCase() === "you";
}

export function verb(playerOrName, singular, plural) {
  return isYou(playerOrName) ? plural : singular;
}

export function possessive(playerOrName) {
  const name = typeof playerOrName === "string" ? playerOrName : playerOrName?.name || "";
  return isYou(name) ? "Your" : `${name}'s`;
}

export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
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

function specialCards(options) {
  return options.compact ? SPECIAL_ABILITY_CARDS.filter(card => !card.effect?.moveToCorner) : SPECIAL_ABILITY_CARDS;
}

export function createGameState(playerConfigs, rawOptions = {}) {
  const options = { ...DEFAULT_OPTIONS, ...rawOptions };
  selectBoard(options.tabletop,options.compact);
  if(options.tabletop){options.swingStates=true;options.openNation=true}
  if (!options.career) options.targetEV = ELECTORAL_VOTES_TO_WIN;
  if (options.mode === "blitz" && rawOptions.startingPropsPerPlayer === undefined) {
    options.startingPropsPerPlayer = 3;
  }

  const someoneHasOrganizer = playerConfigs.some((p) => p.careerId === "public_organizer");

  const personalityIds = assignPersonalities(playerConfigs, shuffle);
  const usedNames = new Set();

  const players = playerConfigs.map((cfg, idx) => {
    const career = CAREER_MAP[cfg.careerId];
    const color = PLAYER_COLORS[cfg.color ?? idx] || PLAYER_COLORS[idx];
    const character = cfg.isAI && characterOf(career.id).name;
    let name = cfg.name?.trim() || character || `Candidate ${idx + 1}`;
    if (usedNames.has(name)) name += ` ${idx + 1}`;
    usedNames.add(name);
    return {
      id: `p${idx}`,
      direction:options.tabletop?1:0,
      index: idx,
      name,
      isAI: Boolean(cfg.isAI),
      personalityId: personalityIds[idx], // bots only
      grudges: {}, // rival id -> 0 to 5
      goal: null, // { id, base, round }, see goals.js
      goalOffers: [], // goals waiting to be picked from
      goalsDone: [],
      color: color.hex,
      colorLight: color.light,
      careerId: career.id,
      careerName: career.name,
      careerIcon: career.icon,
      piece: cfg.piece ?? idx,
      cash: 1500 + (career.extraCash || 0), // $1.5B Super PAC + career bonus
      networking: career.networking,
      approval: career.approval,
      position: options.tabletop?CORNER_INDICES.fec:0,
      laps: 0,
      homeState: null,
      homeRegion: null,
      homeIndex: null,
      routes: {}, // fork id -> route id last chosen
      firstLap: false,
      inJail: false,
      jailTurns: 0,
      skipTurns: 0,
      doublesStreak: 0,
      tradePermits: 3,
      tradedThisTurn: false,
      contestedThisTurn: false,
      unplacedMilitaryBases: career.militaryBases || 0,
      protestCards: career.hasProtest ? 1 : 0,
      pardonCards: 0,
      inspireCards: career.isInspire ? 1 : 0,
      vpId: null,
      vpChosen: false,
      ticket: null, // { id, homeState } once a running mate is picked
      vpDiscountBuild: false,
      hasMilitaryVP: false,
      bankrupt: false,
      stats: {
        biggestRentPaid: 0,
        leaksSurvived: 0,
        octoberWins: 0,
        statesCaptured: 0,
        auctionsWon: 0,
        contestsWon: 0,
        debatesWon: 0,
        tradesCompleted: 0,
        buildingsBuilt: 0,
        totalRentCollected: 0,
      },
    };
  });

  // Sort so Senator goes first if present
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
      mortgaged: false,
    };
  }

  const disabled = new Set(options.disabledCards || []);
  const specialPool = specialCards(options).filter(
    (c) => (!someoneHasOrganizer || c.kind !== "protest") && !disabled.has(c.id)
  );
  const leaksPool = LEAKS_DECK.filter((c) => !disabled.has(c.id));
  const octPool = OCTOBER_SURPRISES_DECK.filter((c) => !disabled.has(c.id));

  const state = {
    version: 4,
    options,
    players,
    ownership,
    donorBallPot: 200,
    turnIndex: 0,
    round: 1,
    phase: "pregame", // "pregame" | "rolling" | "post_move" | "ended"
    rolledThisTurn: false,
    lastDice: [1, 1],
    lastRollSum: 2,
    pendingEvent: null,
    winnerId: null,
    endReason: null, // "electoral" (hit the target) | "election_day" (time ran out)
    decks: {
      leaks: shuffle((leaksPool.length ? leaksPool : LEAKS_DECK).map((c) => c.id)),
      october: shuffle((octPool.length ? octPool : OCTOBER_SURPRISES_DECK).map((c) => c.id)),
      special: shuffle((specialPool.length ? specialPool : specialCards(options)).map((c) => c.id)),
    },
    pregameQueue: [],
    pendingDebate: null, // { number, topic } while a debate is waiting to be held
    convention: null, // { order, choices } while running mates are being picked
    conventionHeld: false,
    news: { active: null, next: null, seen: [], flash: false }, // see news.js
    goalNews: [], // finished goals waiting to be announced
    logs: [],
    turnCount: 0,
    targetEV: options.targetEV,
    lastCapturedState: null,
    lastTurnRecap: null,
    evHistory: [],
    inspireCardDef: INSPIRE_CARD,
    aiTradeCooldown: 0,
    hintsShown: {},
  };

  // Home states come from different regions, so candidates start spread across the country
  if (options.homeStart) {
    const regionIds = shuffle(Object.keys(REGIONS));
    players.forEach((p, i) => {
      p.homeRegion = regionIds[i];
      const homes = options.compact
        ? REGIONS[p.homeRegion].states.filter(code => {
            const prop = getStateProperties(code)[0];
            return prop.state === code && stopState(prop).ev <= 17;
          })
        : getHomeStatePool(p.homeRegion);
      p.homeState = shuffle(homes)[0];
      const homeProps = getStateProperties(p.homeState).map((prop) => prop.id);
      homeProps.forEach((id) => { state.ownership[id].ownerId = p.id; });
      p.homeIndex = BOARD_TILES.findIndex((t) => homeProps.includes(t.propertyId));
      p.position = p.homeIndex;
      p.firstLap = !options.openNation;
      const st = options.compact ? stopState(PROPERTY_MAP[homeProps[0]]) : STATES[p.homeState];
      addLog(state, `🏠 ${p.name}: home state is ${st.name} (+${st.ev} EV) in the ${REGIONS[p.homeRegion].name}.`, "state_win");
      state.pregameQueue.push({ playerId: p.id, type: "home_offers", count: 3 + (CAREER_MAP[p.careerId].startRandomProps || 0) });
    });
  }

  // Optional Blitz / quick-start random properties dealt evenly at start
  if (options.startingPropsPerPlayer > 0) {
    const deck = shuffle(PROPERTIES.map((p) => p.id).filter((id) => !state.ownership[id].ownerId));
    for (let k = 0; k < options.startingPropsPerPlayer; k++) {
      for (const p of players) {
        const pid = deck.pop();
        if (!pid) break;
        state.ownership[pid].ownerId = p.id;
      }
    }
    addLog(
      state,
      `⚡ Quick Start: Each candidate begins with ${options.startingPropsPerPlayer} random endorsement(s)!`,
      "state_win"
    );
  }

  // Populate pre-game career queue
  for (const p of players) {
    const career = CAREER_MAP[p.careerId];
    if (career.startRandomProps > 0 && !options.homeStart) {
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

  if (options.secretGoals && isUnlocked(state, "goals")) players.forEach((p) => state.pregameQueue.push({ playerId: p.id, type: "choose_goal", count: 1 }));

  recordEvSnapshot(state);
  addLog(
    state,
    `The Race: ${options.year || 2016} Edition (${options.mode === "blitz" ? "Blitz" : "Standard"} — target ${options.targetEV} EV) begins!`
  );
  if (senatorIdx >= 0) {
    addLog(state, `${players[0].name} (${players[0].careerName}) ${verb(players[0], "goes", "go")} first!`);
  }
  return state;
}

export function recordEvSnapshot(state) {
  const values = {};
  for (const p of state.players) {
    values[p.id] = calculatePlayerEV(state, p.id).ev;
  }
  const existing = state.evHistory.find((h) => h.round === state.round);
  if (existing) existing.values = values;
  else state.evHistory.push({ round: state.round, values });
  if (state.evHistory.length > 60) state.evHistory.shift();
}

export function addLog(state, message, category = "info") {
  if(state.options.tabletop)message=message.replaceAll('Federal Detention','Congressional Investigation').replaceAll('Jail','Investigation').replaceAll('FEC Quarter','Campaign HQ').replaceAll('Donor Ball','Donor Gala')
  state.logs.unshift({
    id: `${Date.now()}_${random().toString(36).slice(2, 6)}`,
    round: state.round,
    message,
    category,
  });
  if (state.logs.length > 100) state.logs.length = 100;
}

export function getPlayerById(state, playerId) {
  return state.players.find((p) => p.id === playerId) || state.withdrawn?.find(p=>p.id===playerId) || null;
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

export function getStateControlDetail(state, stateCode) {
  const props = getStateProperties(stateCode);
  const owners = new Set(props.map((p) => state.ownership[p.id].ownerId));
  if (owners.size === 1) {
    const [only] = owners;
    return { ownerId: only, byTiebreaker: false }; // playerId or null
  }
  // Tabletop: in the governor-and-two-mayors states, holding a majority of the offices wins at once
  if (state.options?.tabletop && props.length > 1) {
    const held = {};
    for (const p of props) {
      const oid = state.ownership[p.id].ownerId;
      if (oid) held[oid] = (held[oid] || 0) + 1;
    }
    const leader = Object.keys(held).find((id) => held[id] * 2 > props.length);
    if (leader) return { ownerId: leader, byTiebreaker: false };
  }
  if (state.options?.swingStates && !owners.has(null)) {
    // Swing state: most endorsements wins, and holding the governor breaks ties
    const rawCounts = {};
    const weighted = {};
    for (const p of props) {
      const oid = state.ownership[p.id].ownerId;
      rawCounts[oid] = (rawCounts[oid] || 0) + 1;
      weighted[oid] = (weighted[oid] || 0) + (p.role === "governor" ? 1.5 : 1);
    }
    const ranked = Object.keys(weighted).sort((a, b) => weighted[b] - weighted[a]);
    const winnerId = ranked[0];
    const byTiebreaker = ranked.length > 1 && rawCounts[winnerId] === rawCounts[ranked[1]];
    return { ownerId: winnerId, byTiebreaker };
  }
  // Super Tuesday: a state stays with the campaign that won it while the dropped-out office sits empty,
  // as long as nobody holds more offices there. Buying the reopened office (a majority) still takes it.
  const keeper = state.stKeepers?.[stateCode];
  if (keeper && owners.has(keeper)) {
    const held = {};
    for (const p of props) {
      const oid = state.ownership[p.id].ownerId;
      if (oid) held[oid] = (held[oid] || 0) + 1;
    }
    if (Object.keys(held).every((id) => held[id] <= held[keeper])) return { ownerId: keeper, byTiebreaker: true };
  }
  return { ownerId: "mixed", byTiebreaker: false };
}

export function getStateControl(state, stateCode) {
  return getStateControlDetail(state, stateCode).ownerId;
}

// Frontrunner scrutiny activates once the leader crosses 70% of the target EV and leads #2 by 35+ EV
export function getFrontrunnerId(state) {
  if (state.options?.frontrunnerScrutiny === false || state.players.length < 2) return null;
  const standings = getStandings(state);
  const threshold = Math.round(state.targetEV * 0.7);
  if (standings[0].ev >= threshold && standings[0].ev - standings[1].ev >= 35) {
    return standings[0].p.id;
  }
  return null;
}

// Who would control a property's state if playerId owned that property?
export function previewStateControl(state, propertyId, playerId) {
  const slot = state.ownership[propertyId];
  const original = slot.ownerId;
  slot.ownerId = playerId;
  const control = getStateControl(state, PROPERTY_MAP[propertyId].state);
  slot.ownerId = original;
  return control;
}

// Quick Play holds Election Day after this round if nobody has reached 270
export const QUICK_PLAY_ROUNDS = 30;

// Rounds still to play before Election Day, counting the current one (Infinity when off)
export function getRoundsLeft(state) {
  const limit = state.options?.electionRound || 0;
  return limit > 0 ? Math.max(0, limit - state.round + 1) : Infinity;
}

export function getStateOwnershipBreakdown(state, stateCode) {
  const props = getStateProperties(stateCode);
  const counts = {};
  for (const prop of props) {
    const oid = state.ownership[prop.id].ownerId || "__none__";
    counts[oid] = (counts[oid] || 0) + 1;
  }
  return { total: props.length, counts };
}

export function calculatePlayerEV(state, playerId) {
  let ev = 0;
  const statesWon = [];
  for (const [code, st] of Object.entries(STATES)) {
    if (getStateControl(state, code) === playerId) {
      ev += votes(state,code);
      statesWon.push(code);
    }
  }
  return { ev, statesWon };
}

export function getPropertyRent(state, propertyId) {
  const prop = PROPERTY_MAP[propertyId];
  const slot = state.ownership[propertyId];
  if (!slot || !slot.ownerId || slot.mortgaged) return 0;
  const level = slot.hasHQ ? 5 : slot.centers;
  let rent = prop.rents[level];
  if(state.options.tabletop&&ownsFullSet(state,slot.ownerId,prop.setId))rent=Math.round(rent*1.25);
  if (slot.militaryBase) {
    rent = Math.round(rent * 1.1);
  }
  return Math.round(rent * newsEffect(state, prop.state, "fee", 1));
}

// What this player would owe for landing here. A running mate's home state never charges.
export function getFeeFor(state, player, propertyId) {
  return isMateHome(player, PROPERTY_MAP[propertyId].state) ? 0 : getPropertyRent(state, propertyId);
}

// What a player's approval is worth: endorsement prices and contest dice
export function getApprovalTier(approval) {
  if (approval <= -15) return { name: "Toxic", price: 1.2, contest: -2 };
  if (approval <= -8) return { name: "Unpopular", price: 1.1, contest: -1 };
  if (approval <= 7) return { name: "Steady", price: 1, contest: 0 };
  if (approval <= 14) return { name: "Popular", price: 0.9, contest: 1 };
  return { name: "Beloved", price: 0.8, contest: 2 };
}

export function getPurchasePrice(state, player, propertyId) {
  const { cost, state: code } = PROPERTY_MAP[propertyId];
  const approval = state.options?.approvalPrices ? getApprovalTier(player.approval).price : 1;
  return Math.round(cost * approval * (1 - 0.05*(player.skills?.field||0)) * newsEffect(state, code, "price", 1));
}

// On the first lap from home, only endorsements in the home region can be bought
export function isOpenTo(state, player, propertyId) {
  if (!player.firstLap || state.phase === "pregame") return true;
  return REGION_OF[PROPERTY_MAP[propertyId].state] === player.homeRegion;
}

export function drawStartingOffers(state, count) {
  const deck = shuffle(PROPERTIES.filter(p => !state.ownership[p.id].ownerId));
  if (!state.options.tabletop) return deck.slice(0,count).map(p=>p.id);
  // Keep seeded order within each band and deal only one office per state.
  const unique = deck.filter((p,i) => deck.findIndex(x=>x.state===p.state)===i);
  const mid = unique.find(p => STATES[p.state].propsRequired===1 && STATES[p.state].ev>=8 && STATES[p.state].ev<=12);
  const major = unique.find(p => STATES[p.state].propsRequired>1);
  return [...new Set([mid,major,...unique].filter(Boolean))].slice(0,count).map(p=>p.id);
}

export function getMortgageValue(propertyId) {
  return Math.round(PROPERTY_MAP[propertyId].cost * 0.5);
}

export function getUnmortgageCost(propertyId) {
  return Math.round(PROPERTY_MAP[propertyId].cost * 0.55);
}

export function getBuildCost(state, playerId, propertyId, isHQ = false) {
  const prop = PROPERTY_MAP[propertyId];
  const player = getPlayerById(state, playerId);
  let cost = isHQ ? prop.hqCost : prop.centerCost;
  if (player?.vpDiscountBuild) {
    cost = Math.round(cost * 0.8); // only in saves from before conventions
  }
  if(state.options.tabletop&&ownsFullSet(state,playerId,prop.setId))cost*=.8;
  return Math.round(cost * mateEffect(player, "build", 1) * (player.team?.includes("field") ? 0.8 : 1));
}

// The long Tabletop board pays double so campaigns can keep buying through the late game
export function paydayMultiplier(state) {
  return state?.options?.tabletop && state.options.doublePaydays !== false ? 2 : 1;
}
export function getNetworkingIncome(player, state) {
  return 40*(player.skills?.finance||0) + (NETWORKING_INCOME[Math.min(3, Math.max(0, player.networking))] || NETWORKING_INCOME[0]) * paydayMultiplier(state);
}

// Standings order: most EV, then highest approval, then most cash
export function getStandings(state) {
  return state.players
    .map((p) => ({ p, ...calculatePlayerEV(state, p.id) }))
    .sort((a, b) => b.ev - a.ev || b.p.approval - a.p.approval || b.p.cash - a.p.cash);
}

export function checkVictory(state) {
  if (state.phase === "pregame" && state.options.advanced) return null;
  if (state.phase === "ended") return getPlayerById(state, state.winnerId);
  const { p, ev } = getStandings(state)[0];
  if (ev < state.targetEV) return null;
  state.winnerId = p.id;
  state.endReason = "electoral";
  state.phase = "ended";
  recordEvSnapshot(state);
  addLog(state, `🏆 ${p.name} ${verb(p, "reaches", "reach")} ${ev} Electoral Votes and ${verb(p, "WINS", "WIN")} THE ELECTION!`, "victory");
  return p;
}

// Time is up: whoever leads the electoral count wins
export function holdElection(state) {
  const { p, ev } = getStandings(state)[0];
  state.winnerId = p.id;
  state.endReason = "election_day";
  state.phase = "ended";
  recordEvSnapshot(state);
  addLog(state, `🗳️ ELECTION DAY! The polls close and ${p.name} ${verb(p, "WINS", "WIN")} THE PRESIDENCY with ${ev} Electoral Votes!`, "victory");
  return p;
}

export function drawCardId(state, deckName) {
  const deck = state.decks[deckName];
  const disabled = new Set(state.options?.disabledCards || []);
  if (deck.length === 0) {
    const source =
      deckName === "leaks"
        ? LEAKS_DECK
        : deckName === "october"
        ? OCTOBER_SURPRISES_DECK
        : specialCards(state.options);
    const filtered = source.filter((c) => !disabled.has(c.id));
    state.decks[deckName] = shuffle((filtered.length ? filtered : source).map((c) => c.id));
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

// ==================== PERSISTENCE (localStorage) ====================
export const REGION_BONUS = 40; // $M per lap for each region led

// Electoral Votes each candidate holds in each region. A tie for first means nobody leads.
export function getRegionStandings(state) {
  return Object.entries(REGIONS).map(([id, region]) => {
    const totals = Object.fromEntries(state.players.map((p) => [p.id, 0]));
    for (const code of region.states) {
      const control = getStateControl(state, code);
      if (control in totals) totals[control] += votes(state,code);
    }
    const [first, second] = Object.entries(totals).sort((a, b) => b[1] - a[1]);
    const leaderId = first[1] > 0 && first[1] > (second?.[1] ?? 0) ? first[0] : null;
    return { id, name: region.name, totals, leaderId, totalEV: region.states.reduce((sum, code) => sum + STATES[code].ev, 0) };
  });
}

export function getRegionIncome(state, playerId) {
  if (!state.options?.regionBonus) return 0;
  return getRegionStandings(state)
    .filter((r) => r.leaderId === playerId)
    .reduce((sum, r) => sum + getRegionBonus(state, r.id), 0);
}

// What leading a region pays right now
export function getRegionBonus(state, regionId) {
  return REGION_BONUS * newsEffect(state, REGIONS[regionId].states[0], "leadBonus", 1);
}

// Extra lap income from a headline that pays for states won
export function getNewsIncome(state, playerId) {
  if (!state.news?.active) return 0;
  return calculatePlayerEV(state, playerId).statesWon.reduce((sum, code) => sum + newsEffect(state, code, "lapCash", 0), 0);
}

export function getLapIncome(state, player) {
  return getNetworkingIncome(player, state) + getRegionIncome(state, player.id) + getNewsIncome(state, player.id) + mateEffect(player, "lap", 0);
}

export function saveGameState(state) {
  try {
    if (!state || typeof localStorage === "undefined") return false;
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function loadGameState() {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.players || !parsed.ownership) return null;
    if (parsed.options?.mode === "blitz" && !parsed.options.career && parsed.targetEV === 180) {
      parsed.targetEV = parsed.options.targetEV = ELECTORAL_VOTES_TO_WIN;
      if (parsed.options.quick) {
        parsed.options.electionRound = DEFAULT_OPTIONS.electionRound;
        parsed.options.mode = "standard";
      }
    }
    if (parsed.options?.compact) {
      // Older Quick Play saves could be heading backwards or awaiting a turn.
      for (const player of parsed.players) {
        player.direction = 1;
        delete player.turnAt;
        delete player.planTravel;
        delete player.tripPicked;
      }
      const allowed = new Set(specialCards(parsed.options).map(card => card.id));
      parsed.decks.special = parsed.decks.special.filter(id => allowed.has(id));
    }
    return parsed;
  } catch {
    return null;
  }
}

export function hasSavedGame() {
  try {
    return typeof localStorage !== "undefined" && Boolean(localStorage.getItem(SAVE_KEY));
  } catch {
    return false;
  }
}

export function clearSavedGame() {
  try {
    if (typeof localStorage !== "undefined") localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
}
