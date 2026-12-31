
// Secret goals: side missions that pay cash and approval when finished.
// progress() returns how far along a player is, and `need` finishes the goal.
// Goals with a `stat` count only what happens after the goal was picked.
// wants() marks the endorsements that help, so bots chase them.

import { REGIONS, REGION_OF } from "./regions.js";
import { STATES } from "./states.js";

export const GOAL_APPROVAL = 2;
export const GOAL_SWAP_COST = 50;

const isGiant = (code) => ["CA","TX","FL","NY","PA","IL"].includes(code);
const isSmall = (code) => STATES[code].ev <= 5;

export const GOALS = [
  {
    id: "coast",
    icon: "🌎",
    name: "Coast to Coast",
    text: "Win a state in all 4 regions.",
    need: 4,
    cash: 100,
    progress: ({ statesWon }) => new Set(statesWon.map((code) => REGION_OF[code])).size,
    wants: (code, { statesWon }) => !statesWon.some((won) => REGION_OF[won] === REGION_OF[code]),
  },
  {
    id: "regions",
    icon: "🧭",
    name: "Regional Power",
    text: "Lead 2 regions at once.",
    need: 2,
    cash: 150,
    progress: ({ regionsLed }) => regionsLed,
  },
  {
    id: "giants",
    icon: "🏙️",
    name: "Think Big",
    text: "Win 2 of the big six: CA, TX, FL, NY, PA and IL.",
    need: 2,
    cash: 200,
    progress: ({ statesWon }) => statesWon.filter(isGiant).length,
    wants: isGiant,
  },
  {
    id: "small",
    icon: "🚜",
    name: "Small-Town Tour",
    text: "Win 5 states worth 5 Electoral Votes or fewer.",
    need: 5,
    cash: 150,
    progress: ({ statesWon }) => statesWon.filter(isSmall).length,
    wants: isSmall,
  },
  {
    id: "home",
    icon: "🏡",
    name: "Home Turf",
    text: "Win 4 states in your home region, counting your home state.",
    need: 4,
    cash: 100,
    requires: "homeStart",
    progress: ({ player, statesWon }) => statesWon.filter((code) => REGIONS[player.homeRegion].states.includes(code)).length,
    wants: (code, { player }) => REGION_OF[code] === player.homeRegion,
  },
  {
    id: "sets",
    icon: "🎨",
    name: "Matching Colors",
    text: "Own 2 complete color sets at once.",
    need: 2,
    cash: 150,
    progress: ({ setsOwned }) => setsOwned,
  },
  {
    id: "build",
    icon: "🏗️",
    name: "Boots on the Ground",
    text: "Build 3 Campaign Centers or HQs.",
    need: 3,
    cash: 150,
    stat: "buildingsBuilt",
    traits: { build: 0.6 },
  },
  {
    id: "beloved",
    icon: "💖",
    name: "America's Sweetheart",
    text: "Reach 12 Public Approval.",
    need: 12,
    cash: 150,
    progress: ({ player }) => Math.max(0, player.approval),
  },
  {
    id: "network",
    icon: "📶",
    name: "Well Connected",
    text: "Reach Networking Level 3.",
    need: 3,
    cash: 100,
    progress: ({ player }) => player.networking,
  },
  {
    id: "debate",
    icon: "🎤",
    name: "Silver Tongue",
    text: "Win a debate.",
    need: 1,
    cash: 100,
    requires: "debates",
    stat: "debatesWon",
    traits: { debate: 1.25 },
  },
  {
    id: "contest",
    icon: "⚔️",
    name: "Flip Artist",
    text: "Win 2 contests.",
    need: 2,
    cash: 150,
    requires: "contests",
    stat: "contestsWon",
    traits: { contestChance: 1.4 },
  },
  {
    id: "trade",
    icon: "🤝",
    name: "Handshake Tour",
    text: "Make 2 trades.",
    need: 2,
    cash: 100,
    stat: "tradesCompleted",
    traits: { tradeChance: 1.5 },
  },
  {
    id: "fees",
    icon: "💸",
    name: "Toll Collector",
    text: "Collect $200M in fees from rivals.",
    need: 200,
    cash: 100,
    money: true,
    stat: "totalRentCollected",
  },
];

export const GOAL_MAP = Object.fromEntries(GOALS.map((g) => [g.id, g]));
