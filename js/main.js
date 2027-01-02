import {stopState} from './data/table.js'
import {selectBoard} from './data/table.js'
import {campaignDie,botMove,upgrades,invest,airfields} from './engine/table.js'
import {bindTable,stop,junction,rulebook} from './ui/table.js'
import {configure,begin,formats,races,news} from './engine/advanced.js'
import {flight,polls,office,debate,localEvent,investigation} from './ui/advanced.js'
import {career,ladder,library,download,table,archive} from './library.js'
import {pauseMusic,settings,applyStyle} from './ui/studio.js'
import {preview,cover,lessons,edition,records,track} from './edition.js'
import {useStream,random} from './random.js'
// Main application controller for Campaign: The Game (v2)

import { BOARD_TILES } from "./data/board.js";
import { PROPERTIES, PROPERTY_MAP, PROPERTY_SETS, getStateProperties, getSetProperties } from "./data/properties.js";
import { REGIONS, REGION_OF } from "./data/regions.js";
import { STATES } from "./data/states.js";
import { GOALS, GOAL_APPROVAL, GOAL_MAP, GOAL_SWAP_COST } from "./data/goals.js";
import { NEWS_STORIES } from "./data/news.js";
import { PERSONALITIES } from "./data/personalities.js";
import { MATE_HOME_BONUS, MATE_MAP, NETWORKING_INCOME, NETWORKING_UPGRADE_COST, RUNNING_MATES } from "./data/careers.js";
import { LEAKS_DECK, OCTOBER_SURPRISES_DECK, SPECIAL_ABILITY_CARDS } from "./data/cards.js";
import {
  DEFAULT_OPTIONS,
  PLAYER_COLORS,
  GUIDED_OPTIONS,
  REGION_BONUS,
  addLog,
  clearSavedGame,
  createGameState,
  formatMoney,
  getCurrentPlayer,
  checkVictory,
  QUICK_PLAY_ROUNDS,
  drawStartingOffers,
  getApprovalTier,
  getNetworkingIncome,
  paydayMultiplier,
  getPlayerById,
  getPlayerProperties,
  getPropertyRent,
  getPurchasePrice,
  getStandings,
  getStateControl,
  hasSavedGame,
  isOpenTo,
  loadGameState,
  possessive,
  previewStateControl,
  saveGameState,
  verb,
} from "./engine/state.js";
import {
  advanceTurn,
  applyInstantCardEffect,
  awardAuction,
  buyProperty,
  buildStructure,
  chooseRoute,
  executeTrade,
  mortgageProperty,
  movePlayerBy,
  payToPot,
  placeMilitaryBase,
  resolveLanding,
  rollDice,
  rollMove,
  sellMilitaryBase,
  sellStructure,
  sendToJail,
  stepPlayer,
  unmortgageProperty,
  upgradeNetworking,
  useInspireCard,
} from "./engine/rules.js";
import { BID_STEP, finishBotBidding, getMaxBidRange, getOpeningPrice, hasEligibleRivals, raiseByBot, resolveMaxBid } from "./engine/auction.js";
import { contestProperty, getContestBlock } from "./engine/contest.js";
import { CONVENTION_ROUND, chooseMate, closeConvention } from "./engine/convention.js";
import { NEWS_EVERY, NEWS_FIRST_ROUND, NEWS_LENGTH, getHeadline } from "./engine/news.js";
import { newsEffect } from "./engine/modifiers.js";
import { aiDebateBid, holdDebate } from "./engine/debate.js";
import { aiChooseGoal, chooseGoal, dealGoals, getGoal, swapGoal } from "./engine/goals.js";
import { getLine, getPersonality } from "./engine/personality.js";
import { isUnlocked } from "./engine/opening.js";
import { cast, characterOf, pieces, powers, usePower, forecast, pathToWin } from "./engine/campaign.js";
import { tileAfter, forkAhead, getRouteOptions } from "./engine/routes.js";
import {
  aiBuyStartingOffers,
  aiChooseContest,
  aiChooseGovernor,
  aiChooseMilitaryBaseTargets,
  aiChooseRoute,
  aiChooseMate,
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
  renderContestBody,
  renderContestResult,
  renderDebateBidBody,
  renderDebateResult,
  renderDeedCard,
  renderGameShell,
  renderGoalChoices,
  renderGoalDone,
  renderHomeBody,
  renderMateChoices,
  renderMyPropertiesBody,
  renderNewsBody,
  renderQuote,
  renderRegionBody,
  renderRivalsBody,
  renderRouteBody,
  renderSetInspector,
  renderSetupScreen,
  renderOfficePhotos,
  renderStateInspector,
  renderTickets,
} from "./ui/render.js";
import { face, faceOf } from "./ui/figures.js";
import { openEditor } from "./ui/editor.js";
import { savedLook, saveLook } from "./data/looks.js";
import { renderUSMapSVG, renderEvChartSVG } from "./ui/usmap.js";
import { runElectionNight } from "./ui/electionnight.js";
import { shutter, playCard, playCash, playDice, playGavel, playStateWin, toggleMute } from "./ui/audio.js";

const appEl = document.getElementById("app");
const modalRoot = document.getElementById("modal-root");
const toastContainer = document.getElementById("toast-container");

// Bots left unnamed take their candidate's name when the race begins
const newBot = (careerId) => ({ name: "", isAI: true, careerId, personalityId: "random" });

// The next candidate nobody is running as, with a board piece nobody has
const nextCandidate = (isAI) => {
  const open = ["tech_mogul", "military_leader", "public_organizer", "governor", "civil_rights"].find((id) => !setupPlayers.some((p) => p.careerId === id));
  const used = setupPlayers.map((p, i) => p.color ?? i);
  return { ...newBot(open), isAI, color: PLAYER_COLORS.findIndex((_, i) => !used.includes(i)), ...castAs(open, setupPlayers.length) };
};
const castAs = (careerId, seat) => {
  const { name, piece } = characterOf(careerId);
  const taken = setupPlayers.filter((_, i) => i !== seat).map((p, i) => p.piece ?? i);
  return { careerId, name, piece: [piece, ...pieces.keys()].find((n) => !taken.includes(n)) };
};
// A name the player typed is kept when they switch candidates
const isStockName = (name) => !name.trim() || name === "You" || cast.some((c) => c[0] === name);

// Custom setup starts with just you. Everyone else is added there.
const soloSetup = () => [{ name: "You", isAI: false, careerId: "senator" }];
let setupPlayers = soloSetup();

let setupOptions = { ...DEFAULT_OPTIONS, disabledCards: [] };

let gameState = null;
let aiBusy = false;
let lastQuipTurn = 0;
let activeModalDismiss = null;
let uiState = {
  sidebarTab: "rivals",
  mobileTab: "map",
  diceRolling: false,
  hoppingPlayerId: null,
  moving: false,
  activePreset: "classic",
  advancedOpen: false,
};

function init() {
  bindKeyboardShortcuts();
  bindTopMenu();
  menu();
}
function menu(){
  if(document.querySelector(".room"))return location.reload();
  closeModal();
  gameState=null;
  uiState.lastLeader=null;
  selectBoard(false);
  edition();
  appEl.innerHTML=cover(hasSavedGame());
  preview(appEl.querySelector(".cover"));
  const button=(id,fn)=>appEl.querySelector('#'+id)?.addEventListener('click',fn);
  button('resume',()=>{renderSetup();document.querySelector('#btn-resume-save')?.click()});
  button('custom',()=>{if(setupOptions.career||setupOptions.series||setupOptions.guided){setupOptions={...DEFAULT_OPTIONS,advanced:true,format:'classic'};setupPlayers=soloSetup();uiState.activeSeat=0}renderSetup()});
  button('quick',()=>guidedCampaign('',true));
  button('daily',()=>guidedCampaign('daily-'+new Date().toISOString().slice(0,10)));
  button('learn',()=>lesson(0));
  button('online',async()=>{
    const {lobby}=await import('./room.js');
    lobby(showModal,()=>{
      setupPlayers=[{name:"Host",isAI:false,careerId:"senator"},{name:"Guest",isAI:false,careerId:"governor"}];
      setupOptions={...DEFAULT_OPTIONS,secretGoals:false,debates:false};
      renderSetup();
    });
  });
  button('records',()=>library(showModal,records()));
  button('career',()=>careerMenu(career()));
  settings(button,showModal);
}
function careerMenu(c){
 const finished=c.stage>=races.length;
 const play=(choice)=>{
   const next=structuredClone(c);
   if(choice==='allies')next.allies++;
   if(choice==='cash'){next.reserve+=150;next.scandals++}
   setupPlayers=[{name:'You',isAI:false,careerId:'senator'}, {...newBot('tech_mogul'),personalityId:'brawler'}, {...newBot('governor'),personalityId:'builder'}];
   setupOptions={...DEFAULT_OPTIONS,advanced:true,format:'classic',era:2016,career:next};
   startGame();
 };
 showModal({title:finished?'Two terms complete':'Next race · '+races[c.stage],body:ladder(c)+(finished?'':'<h3>Choose a campaign strategy</h3>'),buttons:finished?
  [{label:'Start a new career',onClick:()=>careerMenu({stage:0,allies:0,scandals:0,reserve:0,rivals:{},history:[]})}]:
  [{label:'Build trust · +1 ally',cls:'btn-primary',onClick:()=>play('allies')},{label:'Take donor cash · +$150M, +1 scandal',onClick:()=>play('cash')}]});
}
function guidedCampaign(seed='',compact=false){
  setupPlayers=[{name:'You',isAI:false,careerId:'senator'},newBot('tech_mogul'),newBot('military_leader')];
  setupOptions={...DEFAULT_OPTIONS,...GUIDED_OPTIONS,seed,guided:true,guidedHints:true};
  if(compact){
    setupPlayers.pop();
    Object.assign(setupOptions,{compact:true,tabletop:true,electionRound:QUICK_PLAY_ROUNDS,runningMates:false});
  }
  startGame();
}
function lesson(i){
  const [title,text,label]=lessons[i];
  if(i===2){
    const quiz=(retry=false)=>showModal({title:'Training · 3 / 5',body:`<progress value="3" max="5"></progress><h2>${title}</h2><p>You hold Connecticut (7 EV) and buy Maine + New Hampshire + Vermont (11 EV). What is your new vote total?</p>${retry?'<p>That counts only Maine’s 4 votes. One purchase wins all three states. Try again.</p>':''}`,buttons:[
      {label:'11 EV',onClick:()=>quiz(true)},
      {label:'18 EV',onClick:()=>showModal({title:'Correct!',body:`<p>${text}</p>`,buttons:[{label,cls:'btn-primary',onClick:()=>lesson(3)}]})}]});
    return quiz();
  }
  showModal({title:'Training · '+(i+1)+' / '+lessons.length,body:`<progress value="${i+1}" max="5"></progress><h2>${title}</h2><p>${text}</p>`,
    buttons:[{label,cls:'btn-primary',onClick:()=>i===4?guidedCampaign('',true):lesson(i+1)}]});
}

// On phones Rules, sound and New Game sit behind one Menu button. The open state
// lives in uiState so a rival's turn redrawing the page doesn't close it.
function setTopMenu(open) {
  uiState.menuOpen = open;
  document.getElementById("topbar-actions")?.classList.toggle("open", open);
  document.getElementById("btn-menu")?.setAttribute("aria-expanded", String(open));
}

function bindTopMenu() {
  // Runs before the buttons' own handlers, so any choice or outside tap closes the menu
  document.addEventListener("click", (e) => {
    if (uiState.menuOpen && !e.target.closest("#btn-menu")) setTopMenu(false);
  }, true);
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !uiState.menuOpen) return;
    setTopMenu(false);
    document.getElementById("btn-menu")?.focus();
  });
}

function bindKeyboardShortcuts() {
  document.addEventListener("keydown", (e) => {
    const tag = e.target?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

    if (modalRoot.querySelector(".info-layer")) {
      if (e.key === "Escape" || (e.key === "Enter" && !e.target.closest?.("a"))) {
        e.preventDefault();
        closeInfo();
      }
      return;
    }

    const modal = modalRoot.querySelector(".modal");
    if (modal) {
      if (e.key === "Escape" && activeModalDismiss) {
        e.preventDefault();
        activeModalDismiss();
      } else if (e.key === "Enter") {
        const footerBtns = modal.querySelectorAll(".modal-footer [data-modal-btn]:not(:disabled)");
        if (footerBtns.length === 1) {
          e.preventDefault();
          footerBtns[0].click();
        }
      }
      return;
    }

    if (e.code === "Space" && gameState && gameState.phase === "rolling" && !uiState.moving && !uiState.diceRolling) {
      const current = getCurrentPlayer(gameState);
      if (current?.isAI) return;
      if (tag === "BUTTON") return;
      e.preventDefault();
      if (!gameState.rolledThisTurn) onHumanRoll();
      else onHumanEndTurn();
    }
  });
}

// style: true or "state-win" for big news, "quip" for a bot talking
function showToast(msg, style = "") {
  if (!toastContainer) return;
  const el = document.createElement("div");
  el.className = `toast ${style === true ? "state-win" : style || ""}`;
  el.textContent = msg;
  toastContainer.appendChild(el);
  while (toastContainer.children.length > 2) toastContainer.firstChild.remove(); // keep the board clear
  setTimeout(() => el.remove(), style ? 3800 : 2800);
}

function persist() {
  if(gameState)track(gameState);
  if (gameState && gameState.phase !== "ended") saveGameState(gameState);
  else if (gameState?.phase === "ended") clearSavedGame();
}

function renderSetup() {
  closeModal();
  gameState = null;
  uiState = { ...uiState, diceRolling: false, moving: false, hoppingPlayerId: null };
  let savedMeta = null;
  if (hasSavedGame()) {
    const saved = loadGameState();
    if (saved) {
      savedMeta = { round: saved.round, players: saved.players.length, targetEV: saved.targetEV };
    }
  }
  uiState.activeSeat = Math.min(uiState.activeSeat || 0, setupPlayers.length - 1);
  appEl.innerHTML = renderSetupScreen(setupPlayers, setupOptions, savedMeta, uiState);
  uiState.justPicked = null;

  document.querySelector('#homeMenu').onclick=menu;
  document.querySelector('#board5').onchange=ev=>{setupOptions.tabletop=ev.target.value==='table';renderSetup()};
  const die=document.querySelector('#gold5');
  if(die)die.onchange=()=>setupOptions.gold=die.checked;
  if(setupOptions.tabletop!==false){
    for(const id of ['opt-swing','opt-home'])document.getElementById(id)?.closest('.opt-group')?.setAttribute('hidden','');
  }
  document.querySelector('#complexity').onchange=e=>{
    setupOptions.advanced=e.target.selectedIndex===1;
    setupOptions.format='classic';
    setupOptions.era=setupOptions.advanced?setupOptions.year||2016:undefined;
    renderSetup();
  };
  const format=document.querySelector('#format');
  if(format)format.onchange=e=>{
    setupOptions.format=e.target.value;
    if(e.target.value==='king')while(setupPlayers.length<4)setupPlayers.push(nextCandidate(true));
    renderSetup();
  };
  const era=document.querySelector('#era');
  if(era)era.onchange=e=>setupOptions.era=Number(e.target.value);
  document.querySelector('#year').onchange=e=>setupOptions.year=Number(e.target.value);
  document.querySelector('#seed').oninput=e=>setupOptions.seed=e.target.value.trim();
  const times=records().filter(r=>r.mode===setupOptions.mode&&r.minutes>0).map(r=>r.minutes).sort((a,b)=>a-b);
  if(times.length) document.querySelector('#duration').textContent='Typical on this device · '+times[Math.floor(times.length/2)]+' min';
  appEl.querySelectorAll("[data-piece]").forEach(btn => btn.onclick = () => {
    const seat = Number(btn.dataset.seat);
    setupPlayers[seat].piece = Number(btn.dataset.piece);
    renderSetup();
    appEl.querySelector(`[data-seat="${seat}"][aria-pressed=true]`).focus({preventScroll:true});
  });
  appEl.querySelectorAll("[data-color]").forEach((btn) => {
    btn.addEventListener("click", () => {
      // Taking another seat's color gives them yours
      setupPlayers.forEach((p, i) => (p.color ??= i));
      const me = setupPlayers[uiState.activeSeat];
      const color = Number(btn.dataset.color);
      const other = setupPlayers.find((p) => p !== me && p.color === color);
      if (other) other.color = me.color;
      me.color = color;
      renderSetup();
      appEl.querySelector(`[data-color="${color}"]`).focus({ preventScroll: true });
    });
  });
  appEl.querySelector("[data-edit-look]").addEventListener("click", () => {
    const seat = setupPlayers[uiState.activeSeat];
    openEditor({
      careerId: seat.careerId,
      look: savedLook(seat.careerId),
      color: PLAYER_COLORS[seat.color ?? uiState.activeSeat].hex,
      show: showModal,
      onSave: (look) => {
        saveLook(seat.careerId, look);
        seat.picked = true;
        renderSetup();
        appEl.querySelector("[data-edit-look]").focus({ preventScroll: true });
      },
    });
  });
  document.getElementById("btn-resume-save")?.addEventListener("click", () => {
    const saved = loadGameState();
    if (saved) {
      gameState = saved;
      edition(saved.options.year);
      selectBoard(saved.options.tabletop,saved.options.compact);
      useStream(saved.options);
      lastQuipTurn = -9;
      renderGame();
      showToast("Campaign resumed!");
      if (gameState.phase === "pregame") meetRivals(processPregameQueue);
      else startNextTurn();
    }
  });
  document.getElementById("btn-clear-save")?.addEventListener("click", () => {
    clearSavedGame();
    renderSetup();
  });

  appEl.querySelectorAll("[data-add-player]").forEach((btn) => {
    btn.addEventListener("click", () => {
      setupPlayers.push(nextCandidate(btn.dataset.addPlayer === "ai"));
      uiState.activeSeat = setupPlayers.length - 1;
      uiState.justPicked = setupPlayers.at(-1).careerId;
      renderSetup();
      appEl.querySelector(`[data-seat-pick="${uiState.activeSeat}"]`).focus({ preventScroll: true });
    });
  });
  appEl.querySelectorAll("[data-remove-player]").forEach((btn) => {
    btn.addEventListener("click", () => {
      // Everyone after this seat moves up one, so pin the pieces and colors they were shown with
      setupPlayers.forEach((p, i) => ((p.piece ??= i), (p.color ??= i)));
      const gone = Number(btn.dataset.removePlayer);
      setupPlayers.splice(gone, 1);
      if (uiState.activeSeat >= gone) uiState.activeSeat--;
      renderSetup();
      appEl.querySelector("[data-add-player]").focus({ preventScroll: true });
    });
  });

  appEl.querySelectorAll("[data-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const preset = btn.dataset.preset;
      const {year,seed,format,era,advanced,tabletop,gold}=setupOptions;
      uiState.activePreset = preset;
      const disabledCards = setupOptions.disabledCards;
      if (preset === "classic") {
        setupOptions = { ...DEFAULT_OPTIONS, disabledCards };
      } else if (preset === "blitz") {
        setupOptions = {
          ...DEFAULT_OPTIONS,
          mode: "blitz",
          targetEV: 270,
          startingPropsPerPlayer: 3,
          electionRound: 45,
          speed: "fast",
          disabledCards,
        };
      } else if (preset === "chaos") {
        setupOptions = {
          ...DEFAULT_OPTIONS,
          mode: "standard",
          targetEV: 270,
          startingPropsPerPlayer: 2,
          electionRound: 30,
          openNation: true,
          aiDifficulty: "cutthroat",
          speed: "fast",
          auctions: true,
          contests: true,
          debates: true,
          mapNews: true,
          frontrunnerScrutiny: true,
          disabledCards,
        };
      }
      Object.assign(setupOptions,{year,seed,format,era,advanced,tabletop,gold});
      renderSetup();
    });
  });

  document.getElementById("setup-advanced")?.addEventListener("toggle", (e) => {
    uiState.advancedOpen = e.target.open;
  });

  const chooseSeat = (seat, focus) => {
    uiState.activeSeat = seat;
    renderSetup();
    appEl.querySelector(focus).focus({ preventScroll: true });
  };
  appEl.querySelectorAll("[data-seat-pick]").forEach((btn) => {
    btn.addEventListener("click", () => chooseSeat(Number(btn.dataset.seatPick), `[data-seat-pick="${btn.dataset.seatPick}"]`));
  });
  appEl.querySelectorAll("[data-pick-career]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const careerId = btn.dataset.pickCareer;
      const seat = uiState.activeSeat;
      const holder = setupPlayers.findIndex((p) => p.careerId === careerId);
      // Someone already runs as this candidate, so switch to their seat instead
      if (holder >= 0 && setupPlayers[seat].careerId !== careerId) {
        uiState.justPicked = careerId;
        return chooseSeat(holder, `[data-pick-career="${careerId}"]`);
      }
      const player = setupPlayers[seat];
      const { name, ...rest } = castAs(careerId, seat);
      Object.assign(player, rest, { picked: true }, isStockName(player.name) ? { name } : {});
      uiState.justPicked = careerId;
      chooseSeat(seat, `[data-pick-career="${careerId}"]`);
    });
  });
  appEl.querySelectorAll("[data-setup-name]").forEach((inp) => {
    inp.addEventListener("input", () => {
      setupPlayers[Number(inp.dataset.setupName)].name = inp.value;
      appEl.querySelector(`[data-seat-pick="${inp.dataset.setupName}"] b`).textContent = inp.value || inp.placeholder;
    });
  });
  appEl.querySelectorAll("[data-setup-type]").forEach((sel) => {
    sel.addEventListener("change", () => {
      const p = setupPlayers[Number(sel.dataset.setupType)];
      p.isAI = sel.value === "ai";
      if (p.isAI) p.personalityId ||= "random";
      if (!p.name.trim() || (p.isAI && p.name === "You")) p.name = characterOf(p.careerId).name;
      renderSetup();
    });
  });
  appEl.querySelectorAll("[data-setup-personality]").forEach((sel) => {
    sel.addEventListener("change", () => {
      setupPlayers[Number(sel.dataset.setupPersonality)].personalityId = sel.value;
      renderSetup();
    });
  });
  document.getElementById("opt-mode")?.addEventListener("change", (e) => {
    uiState.activePreset = "";
    setupOptions.openNation = false;
    setupOptions.mode = e.target.value;
    setupOptions.targetEV = 270;
    setupOptions.startingPropsPerPlayer = e.target.value === "blitz" ? 3 : 0;
    setupOptions.electionRound = e.target.value === "blitz" ? 45 : 60;
    renderSetup();
  });
  document.getElementById("opt-ai-diff")?.addEventListener("change", (e) => {
    uiState.activePreset = "";
    setupOptions.aiDifficulty = e.target.value;
  });
  document.getElementById("opt-hints")?.addEventListener("change", (e) => {
    setupOptions.guidedHints = e.target.value === "on";
  });
  document.getElementById("opt-scrutiny")?.addEventListener("change", (e) => {
    uiState.activePreset = "";
    setupOptions.frontrunnerScrutiny = e.target.value === "on";
  });
  document.getElementById("opt-auctions")?.addEventListener("change", (e) => {
    uiState.activePreset = "";
    setupOptions.auctions = e.target.value === "on";
  });
  document.getElementById("opt-election")?.addEventListener("change", (e) => {
    uiState.activePreset = "";
    setupOptions.electionRound = Number(e.target.value);
  });
  document.getElementById("opt-home")?.addEventListener("change", (e) => {
    uiState.activePreset = "";
    setupOptions.homeStart = e.target.value === "on";
  });
  document.getElementById("opt-contests")?.addEventListener("change", (e) => {
    uiState.activePreset = "";
    setupOptions.contests = e.target.value === "on";
  });
  document.getElementById("opt-debates")?.addEventListener("change", (e) => {
    uiState.activePreset = "";
    setupOptions.debates = e.target.value === "on";
  });
  document.getElementById("opt-regions")?.addEventListener("change", (e) => {
    uiState.activePreset = "";
    setupOptions.regionBonus = e.target.value === "on";
  });
  document.getElementById("opt-goals")?.addEventListener("change", (e) => {
    uiState.activePreset = "";
    setupOptions.secretGoals = e.target.value === "on";
  });
  document.getElementById("opt-mates")?.addEventListener("change", (e) => {
    uiState.activePreset = "";
    setupOptions.runningMates = e.target.value === "on";
  });
  document.getElementById("opt-news")?.addEventListener("change", (e) => {
    uiState.activePreset = "";
    setupOptions.mapNews = e.target.value === "on";
  });
  document.getElementById("opt-swing")?.addEventListener("change", (e) => {
    uiState.activePreset = "";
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
  if(hasSavedGame()&&!confirm("Replace the saved campaign?"))return;
  clearSavedGame();
  const options=configure(structuredClone(setupOptions));
  options.tabletop??=true;
  uiState.zoom=false;
  uiState.mapLarge=false;
  if(options.advanced){
    options.era??=2016;
    options.year=({2020:2016,2028:2024})[options.era]||options.era;
    if(options.era===1992&&setupPlayers.length<3)setupPlayers.push(nextCandidate(true));
    if(options.format==='king')while(setupPlayers.length<4)setupPlayers.push(nextCandidate(true));
    if(['cup','marathon'].includes(options.format))options.series??={played:0,table:{},seats:structuredClone(setupPlayers)};
  }
  edition(options.year);
  delete options.cursor;
  useStream(options);
  lastQuipTurn = -9;
  gameState = createGameState(setupPlayers, options);
  begin(gameState);
  if(options.series&&!options.series.played){
    for(const p of gameState.players)Object.assign(options.series.seats[p.index],{name:p.name,personalityId:p.personalityId});
  }
  applyStyle(gameState);
  // A candidate picked on the stage keeps their own face over the studio portrait
  for (const p of gameState.players) if (p.brand?.face && setupPlayers[p.index].picked) p.brand.face = p.careerId;
  for (const p of gameState.players) p.look = savedLook(p.brand?.face || p.careerId);
  useStream(gameState.options);
  gameState.started=Date.now();
  uiState.seenCalls=0;
  persist();
  renderGame();
  window.scrollTo(0, 0);
  meetRivals(processPregameQueue);
}

// Introduce the bots, unless nobody is there to meet them
function meetRivals(onDone) {
  const rivals = gameState.players.filter((p) => getPersonality(p));
  if (!rivals.length || rivals.length === gameState.players.length) return onDone();
  if (gameState.options.gradual && gameState.options.homeStart) return onDone(); // named on the home screen instead
  showModal({
    title: rivals.length > 1 ? "Meet Your Rivals" : "Meet Your Rival",
    body: renderRivalsBody(rivals),
    wide: true,
    dismissible: false,
    buttons: [{ label: "Bring It On →", cls: "btn-primary", onClick: onDone }],
  });
}

// A bot speaks up. Lines are spaced out so they don't drown the news.
function say(player, event, vars) {
  const line = getLine(player, event, vars);
  if (!line || gameState.turnCount - lastQuipTurn < 2) return;
  lastQuipTurn = gameState.turnCount;
  showToast(`${getPersonality(player).icon} ${player.name}: “${line}”`, "quip");
}

// For replies to something the player just did
function sayNow(player, event) {
  lastQuipTurn = -9;
  say(player, event);
}

function renderGame() {
  if (!gameState) return;
  const before=uiState.seenCalls||0;
  track(gameState);
  uiState.seenCalls=gameState.calls.length;
  // Redrawing rebuilds every element, so carry over what the player had scrolled and opened
  const pane=appEl.querySelector(".sidebar-pane.active")?.className;
  const scrolled=[".sidebar-scroll-body",".board-wrap",".mobile-map-card"].map(q=>{const el=appEl.querySelector(q);return [q,el?.scrollLeft||0,el?.scrollTop||0]});
  const folds=[...appEl.querySelectorAll(".stats-fold")].map(el=>el.open);
  appEl.innerHTML = renderGameShell(gameState, uiState);
  appEl.querySelectorAll(".stats-fold").forEach((el,i)=>{el.open=Boolean(folds[i])});
  if(gameState.options.tabletop){
    bindTable(gameState,uiState,showModal,()=>{
      persist();renderGame();
      if(gameState.phase==='ended')openElectionNight();
    });
  }
  if(gameState.options.advanced){
    const player=getCurrentPlayer(gameState);
    const central=document.querySelector('#central');
    central.disabled=uiState.moving||uiState.diceRolling||player.isAI;
    central.onclick=()=>polls(gameState,showModal);
    const staff=document.querySelector('#office');
    staff.disabled=central.disabled||gameState.phase!=='rolling';
    staff.onclick=()=>office(gameState,showModal,()=>{persist();renderGame()});
    if(gameState.options.format==='grassroots'){
      const net=document.getElementById('btn-upgrade-net');
      if(net)net.disabled=true;
    }
  }

  const calls = gameState.calls.slice(before);
  for(const {code,id} of calls){
    appEl.querySelector('[data-score="'+id+'"]')?.classList.add('gained');
    appEl.querySelectorAll('.us-state-path[data-state="'+code+'"]').forEach(path=>path.classList.add('flipped'));
  }
  if (calls.length && gameState.phase === 'rolling') {
    const [leader] = getStandings(gameState);
    const gap = gameState.targetEV - leader.ev;
    if (gap > 0 && gap <= 20 && calls.some(c=>c.id===leader.p.id))
      showToast('FINAL PUSH · '+leader.p.name+' needs '+gap+' more votes',true);
    else if (uiState.lastLeader && leader.p.id !== uiState.lastLeader)
      showToast('NEW LEADER · '+leader.p.name+' takes first with '+leader.ev+' votes',true);
    uiState.lastLeader = leader.p.id;
  }
  const zoomMap = appEl.querySelector('#expand-map');
  zoomMap.onclick = () => {
    uiState.mapLarge = !uiState.mapLarge;
    zoomMap.setAttribute('aria-pressed', String(uiState.mapLarge));
    zoomMap.textContent = uiState.mapLarge ? '−' : '+';
  };
  appEl.querySelector('#round-news')?.addEventListener('click', () => {
    const [first,second] = getStandings(gameState);
    const headline = first.ev === second.ev ? `Dead heat at ${first.ev} votes` :
      `${escapeHtml(first.p.name)} ahead by ${first.ev-second.ev} votes`;
    const reports = [gameState.round,gameState.round-1].filter(r=>r>0).map(r=>{
      const items = gameState.logs.filter(l=>l.round===r).reverse();
      return items.length ? `<h3>Round ${r}</h3>${items.map(l=>`<p>${escapeHtml(l.message)}</p>`).join('')}` : '';
    });
    showModal({title:'Campaign news',body:`<div class="masthead">The Campaign Times</div><h2>${headline}</h2>${reports.join('')}`});
  });
  document.querySelector('#motion').onclick=()=>{
    gameState.options.speed=gameState.options.speed==='instant'?'normal':'instant';
    persist();renderGame();
  };
  document.getElementById("travel")?.addEventListener("click", () => {
    getCurrentPlayer(gameState).planTravel = true;
    onHumanRoll();
  });
  document.getElementById("strategy")?.addEventListener("click", openHQ);
  document.getElementById("path-win")?.addEventListener("click", openPath);

  document.getElementById("btn-menu")?.addEventListener("click", () => setTopMenu(!uiState.menuOpen));
  document.getElementById("btn-open-rules")?.addEventListener("click", openRulesModal);
  document.getElementById("btn-toggle-mute")?.addEventListener("click", () => {
    toggleMute();pauseMusic();
    renderGame();
  });
  document.getElementById("btn-new-game")?.addEventListener("click", () => {
    if (confirm("Leave current game and return to setup? (Saved game stays available until you start a new one.)")) {
      menu();
    }
  });

  appEl.querySelectorAll("[data-sidebar-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      uiState.sidebarTab = btn.dataset.sidebarTab;
      renderGame();
    });
  });

  appEl.querySelectorAll("[data-mobile-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      uiState.mobileTab = btn.dataset.mobileTab;
      if (uiState.mobileTab === "wire" && uiState.sidebarTab === "rivals") {
        uiState.sidebarTab = "wire";
      }
      renderGame();
    });
  });

  appEl.querySelectorAll("[data-dismiss-hint]").forEach((btn) => {
    btn.addEventListener("click", () => {
      gameState.hintsShown = { ...(gameState.hintsShown || {}), [btn.dataset.dismissHint]: gameState.round };
      persist();
      renderGame();
    });
  });

  appEl.querySelectorAll("[data-turn-action]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const action = btn.dataset.turnAction;
      if (action === "roll") onHumanRoll();
      else if (action === "end-turn") onHumanEndTurn();
      else if (action === "show-victory") openVictoryModal();
      else if (action === "replay-night") openElectionNight();
      else if (action === "jail-pay") {
        const p = getCurrentPlayer(gameState);
        if (p.cash >= 50) {
          payToPot(gameState, p, 50, "Bail");
          p.inJail = false;
          p.jailTurns = 0;
          playCash();
          persist();
          renderGame();
        }
      } else if (action === "jail-pardon") {
        const p = getCurrentPlayer(gameState);
        if (p.pardonCards > 0) {
          p.pardonCards -= 1;
          p.inJail = false;
          p.jailTurns = 0;
          addLog(gameState, `🪪 ${p.name} ${verb(p, "uses", "use")} a Presidential Pardon to walk free!`, "special");
          persist();
          renderGame();
        }
      }
    });
  });

  document.getElementById("btn-open-build")?.addEventListener("click", openBuildModal);
  document.getElementById("btn-upgrade-net")?.addEventListener("click", openNetworkingConfirmModal);
  document.getElementById("btn-open-contest")?.addEventListener("click", () => openContestModal());
  appEl.querySelectorAll("[data-contest-tip]").forEach((btn) => {
    btn.addEventListener("click", () => openContestModal(btn.dataset.contestTip));
  });
  document.getElementById("btn-open-trade")?.addEventListener("click", openTradeModal);
  document.getElementById("btn-open-props")?.addEventListener("click", () => openMyPropertiesModal());
  document.getElementById("btn-use-inspire")?.addEventListener("click", () => {
    const p = getCurrentPlayer(gameState);
    if (useInspireCard(gameState, p.id).ok) {
      playStateWin();
      showToast("✊ Inspire! +3 Approval & +$50M!");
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
  document.getElementById("btn-swap-goal")?.addEventListener("click", () => {
    const p = getCurrentPlayer(gameState);
    if (!swapGoal(gameState, p).ok) return;
    playCash();
    persist();
    renderGame();
    openGoalChoice(p, renderGame);
  });

  // Interactive Sets tab: hover highlights tiles & states on the board/map, click opens Set Inspector
  const clearSetHighlight = () => {
    appEl.querySelectorAll(".tile.set-highlight").forEach((el) => el.classList.remove("set-highlight"));
    appEl.querySelectorAll(".us-map-svg.focus-set").forEach((m) => m.classList.remove("focus-set"));
    appEl.querySelectorAll(".in-set").forEach((el) => el.classList.remove("in-set"));
  };
  appEl.querySelectorAll("[data-set-id]").forEach((row) => {
    const setId = row.dataset.setId;
    const setStates = new Set(getSetProperties(setId).map((p) => p.state));
    row.addEventListener("mouseenter", () => {
      appEl.querySelectorAll(`[data-tile-set="${setId}"]`).forEach((el) => el.classList.add("set-highlight"));
      appEl.querySelectorAll(".us-map-svg").forEach((m) => {
        m.classList.add("focus-set");
        m.querySelectorAll("[data-state]").forEach((el) => el.classList.toggle("in-set", setStates.has(el.dataset.state)));
      });
    });
    row.addEventListener("mouseleave", clearSetHighlight);
    row.addEventListener("click", () => {
      clearSetHighlight();
      showModal({
        title: `🎨 ${PROPERTY_SETS[setId].name}`,
        body: renderSetInspector(gameState, setId),
        wide: true,
        buttons: [{ label: "Close", cls: "btn-navy" }],
      });
    });
  });

  appEl.querySelectorAll("[data-news]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const live = btn.dataset.news === "live";
      showNews(live ? gameState.news.active : gameState.news.next, live ? "🗞️ In the News" : "📡 Coming Next Round");
    });
  });

  popClaimedTiles();
  for(const [q,left,top] of scrolled){
    const el=appEl.querySelector(q);
    if(!el||(q===".sidebar-scroll-body"&&pane!==appEl.querySelector(".sidebar-pane.active")?.className))continue;
    el.scrollLeft=left;el.scrollTop=top;
  }
  followPlayer();

  const lens = document.getElementById("hover-lens");
  const showLens = (html) => {
    if (!lens) return;
    lens.innerHTML = html;
    lens.classList.add("visible");
  };
  const hideLens = () => {
    lens?.classList.remove("visible");
    appEl.querySelectorAll(".linked-state").forEach(el=>el.classList.remove("linked-state"));
  };
  function linkState(code) {
    appEl.querySelectorAll('.us-state-path[data-state="'+code+'"], [data-office="'+code+'"]').forEach(el=>el.classList.add("linked-state"));
  }

  // Board tile hover & click
  appEl.querySelectorAll("[data-tile-index]").forEach((el) => {
    el.addEventListener("mouseenter", () => {
      const idx = Number(el.dataset.tileIndex);
      const tile = BOARD_TILES[idx];
      if (tile.type === "property") {
        const prop = PROPERTY_MAP[tile.propertyId];
        linkState(prop.state);
        const set = PROPERTY_SETS[prop.setId];
        const st = stopState(prop);
        const setProps = getSetProperties(prop.setId);
        const slot = gameState.ownership[tile.propertyId];
        const owner = slot.ownerId ? getPlayerById(gameState, slot.ownerId) : null;
        showLens(`
          <div class="hover-lens-title">${escapeHtml(prop.name)}</div>
          <div class="hover-lens-bar" style="background:${set.color}"></div>
          <div>${st.name}: <strong>${st.ev} EV</strong> (${st.propsRequired} tile${st.propsRequired > 1 ? "s" : ""})</div>
          <div>${set.name}: ${setProps.length} tiles (for Centers)</div>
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
        showInfo({
          title: tile.fullName,
          body: `<div class="card-info">${renderOfficePhotos([tile.propertyId])}${renderDeedCard(gameState, tile.propertyId)}</div>`,
          wide: true,
        });
      } else {
        showInfo({
          title: tile.fullName,
          body: `<p style="font-size:14px">${getTileHelp(tile)}</p>`,
        });
      }
    });
  });

  // Region cards light up their states on the map
  const maps = appEl.querySelectorAll(".us-map-svg");
  appEl.querySelectorAll("[data-region]").forEach((el) => {
    const regionId = el.dataset.region;
    el.addEventListener("mouseenter", () => {
      maps.forEach((map) => {
        map.classList.add("focus-region");
        map.querySelectorAll(".us-state-path").forEach((path) => path.classList.toggle("in-region", REGION_OF[path.dataset.state] === regionId));
      });
    });
    el.addEventListener("mouseleave", () => maps.forEach((map) => map.classList.remove("focus-region")));
    el.addEventListener("click", () => {
      showInfo({
        title: `The ${REGIONS[regionId].name}`,
        body: renderRegionBody(gameState, regionId),
      });
    });
  });

  // US Map state hover & click
  appEl.querySelectorAll("[data-state]").forEach((el) => {
    el.addEventListener("mouseenter", () => {
      const code = el.dataset.state;
      linkState(code);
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
      showInfo({
        title: `State Overview: ${STATES[code].name}`,
        body: renderStateInspector(gameState, code) + renderOfficePhotos(getStateProperties(code).map((prop) => prop.id)),
        wide: true,
      });
    });
  });
}

// Pop a tile when it changes hands. The board redraws often, so pick the animation up where it left off.
const POP_MS = 700;
let popGame = null;
let popOwners = {};
let popTimes = {};
function popClaimedTiles() {
  const fresh = popGame !== gameState;
  popGame = gameState;
  if (fresh) popTimes = {};
  const now = performance.now();
  BOARD_TILES.forEach((tile, index) => {
    if (tile.type !== "property") return;
    const { ownerId } = gameState.ownership[tile.propertyId];
    if (!fresh && ownerId && popOwners[index] !== ownerId) popTimes[index] = now;
    popOwners[index] = ownerId;
    const elapsed = now - popTimes[index];
    if (!(elapsed < POP_MS)) return;
    const el = appEl.querySelector(`[data-tile-index="${index}"]`);
    el.classList.add("just-claimed");
    el.style.animationDelay = `-${Math.round(elapsed)}ms`;
  });
}

// On small screens the board scrolls sideways, so keep the current candidate in view
function followPlayer() {
  const wrap = appEl.querySelector(".board-wrap");
  const tile = appEl.querySelector(".tile.active-pos");
  if (!tile || wrap.scrollWidth <= wrap.clientWidth) return;
  const offset = tile.getBoundingClientRect().left - wrap.getBoundingClientRect().left + wrap.scrollLeft;
  if(wrap.classList.contains("wood5") && wrap.clientHeight) wrap.scrollTop += tile.getBoundingClientRect().top-wrap.getBoundingClientRect().top-(wrap.clientHeight-tile.offsetHeight)/2;
  wrap.scrollLeft = offset - (wrap.clientWidth - tile.offsetWidth) / 2;
}

function getTileHelp(tile) {
  if(gameState.options.tabletop){
    if(tile.type==='airport')return 'Fly to any other airport for $100M, $75M, $50M or free with the presidential jet.';
    if(tile.type==='news')return 'Draw a Breaking News card. Your finances or approval may change.';
    if(tile.type==='corner'){
      if(tile.corner==='fec')return `Campaign HQ. Pass or land here for Networking payday (${formatMoney(NETWORKING_INCOME[0] * paydayMultiplier(gameState))} to ${formatMoney(NETWORKING_INCOME.at(-1) * paydayMultiplier(gameState))}). Build on any complete set.`;
      if(tile.corner==='donor')return `National Donor Gala! Collect the entire Donor Ball pot (currently ${formatMoney(gameState.donorBallPot)}); the banker then refills it to $200M.`;
      if(tile.corner==='jail')return 'Congressional Investigation. Visiting? Build freely. Under investigation? Hire counsel ($50M), testify (−2 approval), use a Pardon, or roll doubles to clear it.';
      if(tile.corner==='audit')return 'National Convention! Pick a bonus: Rally (+3 approval), Organize (+2 trade permits), or Coalition support (+1 Protest card).';
    }
  }
  if (tile.type === "corner") {
    if (tile.corner === "fec") return `FEC Quarter. Collect Networking income (${formatMoney(NETWORKING_INCOME[0] * paydayMultiplier(gameState))} to ${formatMoney(NETWORKING_INCOME.at(-1) * paydayMultiplier(gameState))}). Build on any complete set.`;
    if (tile.corner === "donor") return "Donor Ball! Collect the entire pot; banker refills it to $200M.";
    if (tile.corner === "jail") return "Fork: Midwest or Sun Belt. Federal Detention. Visiting? Build freely. Indicted? Pay $50M, use Pardon, or roll doubles.";
    if (tile.corner === "audit") return "Fork: Northeast or West. FEC Audit. Pay compliance fee to the Donor Ball pot (lower if approval is high).";
  }
  if (tile.type === "leak") return "Draw a mandatory Leak card! Public Approval shifts your dice odds.";
  if (tile.type === "october") return "Draw an October Surprise! Choose risk/reward or play it safe.";
  if (tile.type === "special") return "Draw a Special Ability card (Protest, Military Bases, Pardons, Buyout, etc.).";
  return "";
}

// ==================== FORKS ====================
// Ask for a route if this roll passes a fork with a real choice, then carry on
function withRoute(player, steps, onReady) {
  if(gameState.options.compact) return onReady();
  if(gameState.options.tabletop){
    if(player.tripPicked){delete player.tripPicked;return onReady();}
    return junction(gameState,player,steps,showModal,()=>onReady(),tile=>tripSummary(tile,player));
  }
  const fork = forkAhead(player, steps);
  if (!fork) return onReady();
  const options = getRouteOptions(player, fork);
  if (options.length === 1) {
    chooseRoute(gameState, player, fork, options[0].id);
    if (!player.isAI) {
      showToast(`🧭 Home Loop: auto-routed onto ${options[0].name} (${REGIONS[player.homeRegion].name} home region)`);
    }
    return onReady();
  }
  uiState.moving = true;
  renderGame();
  const clearPreview = () => {
    modalRoot.querySelector(".route-backdrop")?.classList.remove("route-previewing");
    appEl.querySelectorAll(".route-preview").forEach((el) => el.classList.remove("route-preview"));
    appEl.querySelectorAll(".route-landing-preview").forEach((el) => el.classList.remove("route-landing-preview"));
  };
  showModal({
    title: `🧭 ${escapeHtml(player.name)}: Pick Your Route`,
    body: renderRouteBody(gameState, player, fork, steps),
    backdropCls: "route-backdrop",
    dismissible: false,
    onMount: (el) => {
      el.querySelectorAll("[data-route]").forEach((btn) => {
        const preview = () => {
          clearPreview();
          el.classList.add("route-previewing");
          appEl.querySelector(`[data-route-strip="${btn.dataset.route}"]`)?.classList.add("route-preview");
          appEl.querySelector(`[data-tile-index="${btn.dataset.landing}"]`)?.classList.add("route-landing-preview");
        };
        btn.addEventListener("mouseenter", preview);
        btn.addEventListener("focus", preview);
        btn.addEventListener("mouseleave", clearPreview);
        btn.addEventListener("blur", clearPreview);
        btn.addEventListener("click", () => {
          clearPreview();
          uiState.moving = false;
          closeModal();
          chooseRoute(gameState, player, fork, btn.dataset.route);
          onReady();
        });
      });
    },
  });
}

// ==================== STEP-BY-STEP HOP ANIMATION ====================
function animateMovePlayer(player, steps, onComplete) {
  const fast = gameState.options?.speed === "fast";
  if (gameState.options.speed==="instant" || (fast && player.isAI) || matchMedia("(prefers-reduced-motion: reduce)").matches || steps <= 0) {
    movePlayerBy(gameState, player, steps);
    renderGame();
    onComplete();
    return;
  }

  const game = gameState;
  uiState.moving = true;
  uiState.hoppingPlayerId = null;
  let remaining = steps;
  const stepMs = fast ? 78 : 150;
  const pawn = () => appEl.querySelector(`[data-pawn="${player.id}"]`);

  const tick = () => {
    if (gameState !== game) return;
    const from = pawn()?.getBoundingClientRect();
    stepPlayer(gameState, player);
    remaining -= 1;
    renderGame();
    const target = pawn();
    const to = target?.getBoundingClientRect();
    if (from && to && to.width) {
      const ghost = target.cloneNode(true);
      ghost.className = "token piece flight-piece";
      ghost.style.cssText += `;width:${to.width}px;height:${to.height}px;left:${to.left}px;top:${to.top}px;--dx:${from.left-to.left}px;--dy:${from.top-to.top}px;--duration:${stepMs}ms`;
      target.style.visibility = "hidden";
      document.body.append(ghost);
      setTimeout(() => { ghost.remove(); target.style.visibility = ""; }, stepMs);
    }
    if (remaining > 0) {
      setTimeout(tick, stepMs);
    } else setTimeout(() => {
      if (gameState !== game) return;
      uiState.moving = false;
      uiState.hoppingPlayerId = null;
      renderGame();
      onComplete();
    }, stepMs);
  };
  tick();
}

// ==================== PRE-GAME CAREER BONUSES ====================
function processPregameQueue() {
  if (!gameState) return;
  if (gameState.pregameQueue.length === 0) {
    gameState.phase = "rolling";
    if(gameState.options.advanced&&checkVictory(gameState)){
      persist();renderGame();return openElectionNight();
    }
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

  if (item.type === "choose_goal") {
    const offers = dealGoals(gameState, player);
    if (player.isAI) aiChooseGoal(gameState, player);
    if (player.isAI || !offers.length) return processPregameQueue();
    return passDevice(player, "🤫 Secret Goals", () => openGoalChoice(player, processPregameQueue));
  }

  if (item.type === "home_offers") {
    const offers = drawStartingOffers(gameState, item.count);
    if (player.isAI) {
      aiBuyStartingOffers(gameState, player, offers);
      renderGame();
      return setTimeout(processPregameQueue, 260);
    }
    return openHomeModal(player, offers);
  }

  if (item.type === "random_prop") {
    const remaining = item.count;
    const unowned = PROPERTIES.filter((p) => !gameState.ownership[p.id].ownerId);
    if (unowned.length === 0) return processPregameQueue();
    const pick = unowned[Math.floor(random() * unowned.length)];

    if (player.isAI) {
      if (aiShouldBuyProperty(gameState, player, pick.id)) buyProperty(gameState, player.id, pick.id);
      if (remaining > 1) gameState.pregameQueue.unshift({ ...item, count: remaining - 1 });
      renderGame();
      return setTimeout(processPregameQueue, 260);
    }

    showModal({
      title: `${escapeHtml(player.name)}: Starting Endorsement Offer`,
      body: `<p style="margin-top:0">Your <strong>${player.careerName}</strong> career lets you optionally buy this random property before turn 1:</p>${renderDeedCard(gameState, pick.id)}${approvalPriceNote(player, pick)}`,
      dismissible: false,
      buttons: [
        {
          label: `Buy for ${formatMoney(getPurchasePrice(gameState, player, pick.id))}`,
          cls: "btn-emerald",
          disabled: player.cash < getPurchasePrice(gameState, player, pick.id),
          onClick: () => {
            const res = buyProperty(gameState, player.id, pick.id);
            if (res.gainedEV > 0) { playStateWin(); showToast(`⭐ ${player.name} won ${stopState(pick).name}!`, true); }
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
            <span>Cost: ${formatMoney(getPurchasePrice(gameState, player, g.id))}</span>
            <button class="btn btn-sm btn-emerald" data-pick-gov="${g.id}" ${player.cash < getPurchasePrice(gameState, player, g.id) ? "disabled" : ""}>Buy</button>
          </div>`
          )
          .join("")}
      </div>
    `;
    showModal({
      title: `${escapeHtml(player.name)}: Choose Home Governor's Mansion`,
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

function openHomeModal(player, offers, ready=false) {
  const quick = gameState.options.compact;
  const bought = offers.some(id => gameState.ownership[id].ownerId === player.id);
  if (quick && !ready && !bought && gameState.options.guidedHints !== false) {
    const home = stopState(getStateProperties(player.homeState)[0]);
    const rival = gameState.players.find(p=>p.id!==player.id);
    return showModal({
      title: "Your first campaign stop", dismissible:false, backdropCls:"briefing",
      body: `<div class="intro">${face(faceOf(player),player.color,78)}
        <h2>${escapeHtml(player.name)} · ${escapeHtml(player.careerName)}</h2>
        <p>You're running against ${escapeHtml(rival.name)}. Reach 270 electoral votes${gameState.options.electionRound?' or lead after round '+gameState.options.electionRound:''} to win.</p>
        <strong>${home.name}</strong><p>You start with ${home.ev} electoral votes for free. Next, buy one endorsement or keep your cash for the road.</p></div>`,
      buttons:[{label:'Skip tips',onClick:()=>{gameState.options.guidedHints=false;openHomeModal(player,offers,true)}},
        {label:'See endorsements →',cls:'btn-primary',onClick:()=>openHomeModal(player,offers,true)}]
    });
  }
  showModal({
    title: quick ? (bought ? "Endorsement secured" : "Choose an endorsement") : `${escapeHtml(player.name)}: Welcome Home`,
    backdropCls: quick ? "briefing" : "",
    body: renderHomeBody(gameState, player, offers),
    wide: true,
    dismissible: false,
    buttons: [{ label: bought ? "Continue →" : "Save cash →", cls: "btn-primary", onClick: processPregameQueue }],
    onMount: (el) => {
      el.querySelectorAll("[data-offer]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const res = buyProperty(gameState, player.id, btn.dataset.offer);
          if (res.gainedEV > 0) playStateWin();
          else playCash();
          renderGame();
          openHomeModal(player, offers);
        });
      });
    },
  });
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
    title: `${escapeHtml(player.name)}: Station Military Bases`,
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
function settleAuction(propertyId, price, leaderId) {
  const prop = PROPERTY_MAP[propertyId];
  if (!leaderId) {
    addLog(gameState, `🔨 Auction ended with no buyer for ${prop.name}.`);
    return `No one bid on ${prop.shortName}`;
  }
  const winner = getPlayerById(gameState, leaderId);
  const res = awardAuction(gameState, leaderId, propertyId, price);
  toastRivalWin(res, prop);
  if (res.gainedEV > 0) {
    playStateWin();
    showToast(`⭐ ${winner.name} won ${stopState(prop).name} at auction!`, true);
    say(winner, "stateWin", { state: stopState(prop).name });
  } else {
    playCash();
    say(winner, "auctionWin");
  }
  return `🔨 ${winner.name} won ${prop.shortName} at auction for ${formatMoney(price)}`;
}

function getHumanBidders(propertyId, excludeId = null) {
  return gameState.players.filter((p) => !p.isAI && !p.out && p.id !== excludeId && isOpenTo(gameState, p, propertyId));
}

function openAuctionModal(propertyId, onDone, { intro = "", passerId = null, excludePasser = false } = {}) {
  const prop = PROPERTY_MAP[propertyId];
  const permanentExclude = excludePasser ? passerId : null;
  // If no human is eligible to bid (e.g. solo human voluntarily passed), let bots settle immediately
  if (!getHumanBidders(propertyId, permanentExclude).some((p) => p.cash >= getOpeningPrice(propertyId) + BID_STEP)) {
    const { price, leaderId } = finishBotBidding(gameState, propertyId, getOpeningPrice(propertyId), null, permanentExclude);
    const summary = settleAuction(propertyId, price, leaderId);
    showToast(summary);
    persist();
    onDone();
    return;
  }
  // Bots answer every bid, so a human left leading has outbid them all
  let price = getOpeningPrice(propertyId);
  let leaderId = null;
  const letBotAnswer = (extraExclude = null) => {
    const raise = raiseByBot(gameState, propertyId, price, leaderId, extraExclude || permanentExclude);
    if (raise) ({ price, leaderId } = raise);
  };
  // Never let the passing candidate place the opening bid before others even see the auction
  letBotAnswer(passerId);

  const finish = (result) => {
    showToast(settleAuction(propertyId, result.price, result.leaderId));
    persist();
    onDone();
  };
  const bidders = getHumanBidders(propertyId, permanentExclude);
  const canRaise = bidders.some((p) => p.cash >= price + BID_STEP);
  if (!canRaise) return finish(finishBotBidding(gameState, propertyId, price, leaderId, permanentExclude));
  if (bidders.length === 1) return openMaxBid(bidders[0], propertyId, { price, leaderId, intro, exclude: permanentExclude }, finish);

  // Several people share this device: they take turns raising
  const renderAuction = () => {
    const leader = leaderId ? getPlayerById(gameState, leaderId) : null;
    const humanLeads = Boolean(leader && !leader.isAI);
    const humanBidders = getHumanBidders(propertyId, permanentExclude).filter((hp) => hp.id !== leaderId);
    const body = `
      ${intro ? `<p style="margin-top:0;text-align:center">${escapeHtml(intro)}</p>` : ""}
      ${renderDeedCard(gameState, propertyId)}
      <div style="text-align:center;margin:10px 0 4px">
        <div style="font-size:13px;color:var(--muted)">${leader ? "Highest bid" : "No bids yet. Bidding starts from"}</div>
        <div style="font-size:28px;font-weight:900;color:var(--navy)">${formatMoney(price)}</div>
        ${leader ? `<div style="font-size:13px;font-weight:700;color:${leader.color}">${escapeHtml(leader.name)}</div>` : ""}
      </div>
    `;

    const buttons = [
      ...humanBidders.map((hp) => ({
        label: `${escapeHtml(hp.name)}: Bid ${formatMoney(price + BID_STEP)}`,
        cls: "btn-emerald",
        disabled: hp.cash < price + BID_STEP,
        onClick: () => {
          leaderId = hp.id;
          price += BID_STEP;
          playCash();
          letBotAnswer();
          renderAuction();
        },
      })),
      {
        label: humanLeads ? `${leader.name === "You" ? "Claim" : `${escapeHtml(leader.name)}: Claim`} for ${formatMoney(price)}` : "Stop Bidding",
        cls: humanLeads ? "btn-primary" : "btn-ghost",
        onClick: () => {
          // Once the humans drop out, the bots settle it between themselves
          if (!humanLeads) ({ price, leaderId } = finishBotBidding(gameState, propertyId, price, leaderId, permanentExclude));
          const summary = settleAuction(propertyId, price, leaderId);
          if (!humanLeads) showToast(summary);
          persist();
          onDone();
        },
      },
    ];

    showModal({
      title: `🔨 Auction: ${prop.name}`,
      body,
      dismissible: false,
      buttons,
    });
  };

  renderAuction();
}

// The few facts a quick choice needs, with the full card a tap away
function propertySummary(prop) {
  const set = PROPERTY_SETS[prop.setId];
  return `<p><span class="set-dot" style="background:${set.color}"></span>${set.name} · charges visitors ${formatMoney(prop.rents[0])}</p>`;
}
const foldedDeed = (propertyId) => `<details><summary>Full endorsement card</summary>${renderOfficePhotos([propertyId])}${renderDeedCard(gameState, propertyId)}</details>`;

// One person bidding: a single choice instead of a new window for every counter-bid
function openMaxBid(player, propertyId, { price, leaderId, intro, exclude }, finish) {
  const prop = PROPERTY_MAP[propertyId];
  const listPrice = getPurchasePrice(gameState, player, propertyId);
  const leader = leaderId ? getPlayerById(gameState, leaderId) : null;
  const { min, max, value } = getMaxBidRange(player, propertyId, price, listPrice);
  showModal({
    title: `🔨 Auction: ${prop.name}`,
    body: `
      <p class="bid-intro">${escapeHtml(intro)}</p>
      <p><strong>${forecast(gameState, player, prop)}</strong><br>${leader ? `${escapeHtml(leader.name)} bids ${formatMoney(price)}` : `Bidding starts at ${formatMoney(min)}`} · list price ${formatMoney(listPrice)}</p>
      <label class="bid-max">${escapeHtml(possessive(player))} top bid <output>${formatMoney(value)}</output>
        <input type="range" min="${min}" max="${max}" step="${BID_STEP}" value="${value}" aria-valuetext="${formatMoney(value)}"></label>
      <p class="bid-note">You pay only enough to beat the other bids. You have ${formatMoney(player.cash)}.</p>
      ${propertySummary(prop)}${foldedDeed(propertyId)}`,
    backdropCls: "docked",
    dismissible: false,
    onMount: (el) => {
      const input = el.querySelector(".bid-max input");
      input.addEventListener("input", () => {
        const text = formatMoney(Number(input.value));
        el.querySelector(".bid-max output").textContent = text;
        el.querySelector('[data-modal-btn="0"]').textContent = `Bid up to ${text}`;
        input.setAttribute("aria-valuetext", text);
      });
    },
    buttons: [
      {
        label: `Bid up to ${formatMoney(value)}`,
        cls: "btn-emerald",
        onClick: (el) => finish(resolveMaxBid(gameState, propertyId, price, leaderId, player.id, Number(el.querySelector(".bid-max input").value), exclude)),
      },
      { label: "Let it go", cls: "btn-ghost", onClick: () => finish(finishBotBidding(gameState, propertyId, price, leaderId, exclude)) },
    ],
  });
}

// A bot passed on this one. Only run an auction if at least one rival is eligible to bid.
function auctionAfterBotPass(player, propertyId, onDone) {
  if (!hasEligibleRivals(gameState, propertyId, player.id)) {
    addLog(gameState, `${player.name} passes on ${PROPERTY_MAP[propertyId].name}.`);
    return onDone(`${player.name} passed on ${PROPERTY_MAP[propertyId].shortName}`);
  }
  const listPrice = getPurchasePrice(gameState, player, propertyId);
  const couldAfford = player.cash >= listPrice;
  const excludePasser = couldAfford;
  const intro = couldAfford
    ? `${player.name} passed on this endorsement — sent to auction.`
    : `${player.name} couldn't afford ${formatMoney(listPrice)} — sent to auction.`;
  if (getHumanBidders(propertyId, excludePasser ? player.id : null).some((p) => p.cash >= getOpeningPrice(propertyId) + BID_STEP)) {
    renderGame();
    return openAuctionModal(propertyId, () => onDone(null), { intro, passerId: player.id, excludePasser });
  }
  const { price, leaderId } = finishBotBidding(gameState, propertyId, getOpeningPrice(propertyId), null, excludePasser ? player.id : null);
  onDone(settleAuction(propertyId, price, leaderId));
}

// ==================== HUMAN TURN ====================
function onHumanRoll() {
  if (!gameState || gameState.phase !== "rolling" || gameState.rolledThisTurn || uiState.moving || uiState.diceRolling) return;
  const player = getCurrentPlayer(gameState);
  if (player.isAI) return;
  const game = gameState;

  const { dice, sum, isDoubles } = rollMove(gameState);
  const [d1, d2] = dice;
  gameState.lastDice = dice;
  gameState.lastRollSum = sum;
  campaignDie(gameState,player);
  uiState.diceRolling = true;
  playDice();
  renderGame();

  setTimeout(() => {
    if (gameState !== game) return; // left for another game mid-roll
    uiState.diceRolling = false;
    if (player.inJail) {
      if (isDoubles) {
        player.inJail = false;
        player.jailTurns = 0;
        addLog(gameState, `🎲 ${player.name} ${verb(player, "rolls", "roll")} doubles (${d1}+${d2}) and ${verb(player, "escapes", "escape")} Jail!`, "jail");
      } else {
        player.jailTurns += 1;
        if (player.jailTurns >= 3) {
          payToPot(gameState, player, 50, "Forced Bail after 3 attempts");
          player.inJail = false;
          player.jailTurns = 0;
        } else {
          addLog(gameState, `🎲 ${player.name} rolled ${d1}+${d2} (no doubles) and ${verb(player, "stays", "stay")} in Jail (${player.jailTurns}/3).`, "jail");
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
      addLog(gameState, `🎲 ${player.name} ${verb(player, "rolls", "roll")} DOUBLES (${dice.join("+")}=${sum})! Roll again after resolving.`);
    } else {
      player.doublesStreak = 0;
      addLog(gameState, `🎲 ${player.name} ${verb(player, "rolls", "roll")} ${dice.join("+")}=${sum}.`);
    }

    renderGame();
    chooseTravel(player, sum, steps => withRoute(player, steps, () => {
      animateMovePlayer(player, steps, () => {
        gameState.rolledThisTurn = !isDoubles || player.inJail;
        const landing = resolveLanding(gameState, player);
        renderGame();

        const afterLanding = () => {
          persist();
          renderGame(); // before Election Night, so the final board shows the winning purchase
          if (gameState.phase === "ended") return openElectionNight();
        };

        presentLandingModal(player, landing, ()=>localEvent(gameState,player,showModal,afterLanding));
      });
    }));
  }, gameState.options.speed==="instant"?0:gameState.options?.speed === "fast" ? 90 : 320);
}

function presentLandingModal(player, landing, onDone) {
  if(gameState.options.tabletop&&stop(gameState,player,landing,showModal,onDone))return;
  if (landing.kind === "info") {
    // Nothing to decide, so it doesn't stop the game. The Donor Ball jackpot is worth a moment.
    if (!landing.big) {
      showToast(landing.nonBlocking ? landing.text : `${landing.title} • ${landing.text}`, "notice");
      onDone();
      return;
    }
    showModal({
      title: landing.title,
      body: `<p style="font-size:14.5px">${escapeHtml(landing.text)}</p>`,
      onDismiss: onDone,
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
          addLog(gameState, `📢 ${player.name} ${verb(player, "protests", "protest")} the FEC Audit!`, "special");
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
    const listPrice = getPurchasePrice(gameState, player, landing.propertyId);
    const canAfford = player.cash >= listPrice;
    const canAuction = Boolean(gameState.options?.auctions) && hasEligibleRivals(gameState, landing.propertyId, player.id);
    const minAuctionBid = getOpeningPrice(landing.propertyId) + BID_STEP;
    const passLabel = canAuction
      ? "Pass (Send to Auction)"
      : gameState.options?.auctions
      ? "Pass (No eligible rival bidders)"
      : "Pass";
    const auctionNote = canAuction
      ? `<p class="bid-note">${
          canAfford
            ? `Passing sends this to auction for rivals from ${formatMoney(minAuctionBid)} — you cannot bid.`
            : `Passing sends this to auction starting at ${formatMoney(minAuctionBid)}.`
        }</p>`
      : "";
    showModal({
      title: `Available: ${landing.prop.name}`,
      backdropCls: "docked",
      dismissible: false, // buying or passing is what finishes the move
      body: `<p><strong>${forecast(gameState,player,landing.prop)}</strong> · ${canAfford?formatMoney(player.cash-listPrice)+" remaining":"Insufficient cash"}</p>` + propertySummary(landing.prop) + approvalPriceNote(player, landing.prop) + rivalWinWarning(player, landing.prop) + auctionNote + foldedDeed(landing.propertyId),
      buttons: [
        {
          label: `Buy for ${formatMoney(listPrice)}`,
          cls: "btn-emerald",
          disabled: !canAfford,
          onClick: () => {
            const res = buyProperty(gameState, player.id, landing.propertyId);
            toastRivalWin(res, landing.prop);
            if (res.gainedEV > 0) {
              playStateWin();
              showToast(`⭐ ${player.name} won ${stopState(landing.prop).name} (+${res.gainedEV} EV)${res.byTiebreaker ? " via Governor tiebreaker" : ""}!`, true);
            } else {
              playCash();
            }
            onDone();
          },
        },
        {
          label: passLabel,
          cls: "btn-ghost",
          onClick: () => {
            if (canAuction) {
              const intro = canAfford
                ? `${player.name} passed at list price — rivals now bid.`
                : `${player.name} couldn't afford ${formatMoney(listPrice)} — sent to auction.`;
              openAuctionModal(landing.propertyId, onDone, {
                intro,
                passerId: player.id,
                excludePasser: canAfford,
              });
            } else {
              onDone();
            }
          },
        },
      ],
    });
    return;
  }

  if (landing.kind === "own_property") {
    if (!landing.canBuildAny) {
      showToast(`🏛️ Landed on your own endorsement (${landing.prop.shortName}).`);
      onDone();
      return;
    }
    const buttons = [
      {
        label: "🏗️ Open Build Manager",
        cls: "btn-emerald",
        onClick: () => { onDone(); openBuildModal(); },
      },
      { label: "Continue", cls: "btn-navy", onClick: onDone },
    ];
    showModal({
      title: `Your Endorsement: ${landing.prop.name}`,
      body: `${renderDeedCard(gameState, landing.propertyId)}<p style="text-align:center;font-size:13px">You own the entire color set — you can build Campaign Centers right now!</p>`,
      onDismiss: onDone,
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
          addLog(gameState, `📢 ${player.name} ${verb(player, "plays", "play")} PROTEST to block ${formatMoney(landing.rent)} rent owed to ${landing.ownerName}!`, "special");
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
        addLog(gameState, `💸 ${player.name} ${verb(player, "pays", "pay")} ${formatMoney(paid)} to ${owner.name} (${landing.prop.name}).`, "money");
        onDone();
      },
    });
    if(buttons.length===1){
      showToast(landing.prop.name+' · '+buttons[0].label);
      return buttons[0].onClick();
    }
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
          addLog(gameState, `📢 ${player.name} ${verb(player, "protests", "protest")} and ${verb(player, "blocks", "block")} Leak: ${card.title}!`, "special");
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
            onDismiss: onDone,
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
          addLog(gameState, `📢 ${player.name} ${verb(player, "protests", "protest")} October Surprise: ${card.title}!`, "special");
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
          onDismiss: onDone,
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
    const isHostile =
      card.kind === "instant" && Boolean(card.effect?.cashToPot || card.effect?.approval < 0 || card.effect?.skipTurns);
    const buttons = [];
    if (player.protestCards > 0 && isHostile) {
      buttons.push({
        label: "📢 Protest! (Block Penalty)",
        cls: "btn-emerald",
        onClick: () => {
          player.protestCards -= 1;
          addLog(gameState, `📢 ${player.name} ${verb(player, "protests", "protest")} Special Ability: ${card.name}!`, "special");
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
        addLog(gameState, `⚡ ${player.name} ${verb(player, "draws", "draw")} Special Ability: ${card.name}.`, "special");
        onDone();
      },
    });
    showModal({
      title: `⚡ SPECIAL ABILITY: ${card.name}`,
      body: `<p style="font-size:14.5px">${escapeHtml(card.text)}</p>${isHostile ? `<p style="font-size:12px;color:var(--muted)">Hostile Special Ability cards cannot be declined (unless blocked with a Protest card).</p>` : ""}`,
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
  startNextTurn();
}

// Finished goals come first, then any news, convention or debate that's due, then the next turn
function startNextTurn() {
  announceDropout(() => announceGoals(() => announceNews(() => openConvention(() => {
    if (!gameState.pendingDebate) return maybeRunAITurn();
    openDebate(() => {
      persist();
      renderGame();
      maybeRunAITurn();
    });
  }))));
}

// Super Tuesday: tell everyone who dropped out, once
function announceDropout(onDone) {
  const d = gameState.dropout;
  if (!d || d.shown) return onDone();
  d.shown = true;
  persist();
  const player = getPlayerById(gameState, d.playerId);
  const names = d.remaining.map((n) => (n === "You" ? "you" : escapeHtml(n)));
  const field = names.length === 2 ? `It's a two-way race to ${gameState.targetEV} between ${names[0]} and ${names[1]}.` : `${names.length} campaigns are left.`;
  const reopen = `${d.released} endorsement${d.released === 1 ? "" : "s"} ${d.released === 1 ? "is" : "are"} open again`;
  const cash = d.share ? `, and each remaining campaign gets ${formatMoney(d.share)} from the donors` : "";
  if (!player.isAI) {
    return showModal({
      title: "🗳️ Super Tuesday: Your Campaign Ends",
      body: `<p>You were in last place with ${d.ev} EV, so you drop out here. ${reopen}${cash}.</p><p>${field}</p>`,
      dismissible: false,
      buttons: [
        { label: "New Game", cls: "btn-ghost", onClick: () => menu() },
        { label: "Watch the finish", cls: "btn-primary", onClick: onDone },
      ],
    });
  }
  if (!hasHuman()) {
    showToast(`🗳️ Super Tuesday: ${player.name} drops out`);
    return onDone();
  }
  playCard();
  showModal({
    title: "🗳️ Super Tuesday",
    body: `<p>${escapeHtml(player.name)} drops out in last place with ${d.ev} EV. ${reopen}${cash}.</p><p>${field}</p>`,
    dismissible: false,
    buttons: [{ label: "Continue", cls: "btn-primary", onClick: onDone }],
  });
}

const hasHuman = () => gameState.players.some((p) => !p.isAI && !p.out);

// ==================== BREAKING NEWS ====================
function showNews(item, title, onDone) {
  showModal({
    title,
    body: renderNewsBody(gameState, item),
    dismissible: !onDone,
    buttons: [{ label: "Continue", cls: "btn-primary", onClick: onDone }],
  });
}

function announceNews(onDone) {
  const news = gameState.news;
  if (!news?.flash) return onDone();
  const done = () => {
    news.flash = false;
    persist();
    onDone();
  };
  if (!news.active || !hasHuman()) {
    if (news.active) showToast(`🗞️ ${getHeadline(news.active)}`);
    return done();
  }
  playCard();
  showNews(news.active, "🗞️ Breaking News", done);
}

// ==================== CONVENTION ====================
// Candidates pick one at a time. Each pick is saved, so a reload carries on from the same spot.
function openConvention(onDone) {
  const { convention } = gameState;
  if (!convention) return onDone();
  const finish = () => {
    closeConvention(gameState);
    persist();
    renderGame();
    onDone();
  };

  if (!convention.order.length) {
    if (!hasHuman() || !convention.choices.some((c) => c.takenBy)) return finish();
    return showModal({
      title: "🎪 The Tickets Are Set",
      body: renderTickets(gameState),
      dismissible: false,
      buttons: [{ label: "Continue", cls: "btn-primary", onClick: finish }],
    });
  }

  const player = getPlayerById(gameState, convention.order[0]);
  const pick = (mateId) => {
    if (!chooseMate(gameState, player.id, mateId).ok) return;
    persist();
    renderGame();
    openConvention(onDone);
  };
  if (player.isAI) {
    const mateId = aiChooseMate(gameState, player);
    showToast(`🤝 ${player.name} picks ${MATE_MAP[mateId].name}`);
    say(player, "mate", { mate: MATE_MAP[mateId].name });
    return pick(mateId);
  }
  showModal({
    title: `🎪 ${escapeHtml(player.name)}: Pick a Running Mate`,
    body: renderMateChoices(gameState, player),
    wide: true,
    dismissible: false,
    onMount: (el) => {
      el.querySelectorAll("[data-mate]").forEach((btn) => {
        btn.addEventListener("click", () => {
          playStateWin();
          closeModal();
          pick(btn.dataset.mate);
        });
      });
    },
  });
}

// ==================== SECRET GOALS ====================
// Bots get a pop-up message. Humans see their reward and then pick a new goal.
function announceGoals(onDone) {
  const news = gameState.goalNews?.shift();
  if (news) {
    const player = getPlayerById(gameState, news.playerId);
    if (player.isAI) {
      showToast(`🎯 ${player.name} finished a secret goal: ${GOAL_MAP[news.goalId].name}`, true);
      say(player, "goalDone");
      return announceGoals(onDone);
    }
    playStateWin();
    return showModal({
      title: `🎯 ${escapeHtml(player.name)}: Goal Complete!`,
      body: renderGoalDone(news.goalId),
      dismissible: false,
      buttons: [{ label: "Continue", cls: "btn-primary", onClick: () => announceGoals(onDone) }],
    });
  }
  const waiting = gameState.players.find((p) => !p.isAI && !p.out && !getGoal(p) && p.goalOffers?.length);
  if (waiting) return passDevice(waiting, "🤫 A New Secret Goal", () => openGoalChoice(waiting, () => announceGoals(onDone)));
  persist();
  onDone();
}

function openGoalChoice(player, onDone) {
  showModal({
    title: `🤫 ${escapeHtml(player.name)}: Pick a Secret Goal`,
    body: renderGoalChoices(player),
    dismissible: false,
    onMount: (el) => {
      el.querySelectorAll("[data-goal]").forEach((btn) => {
        btn.addEventListener("click", () => {
          chooseGoal(gameState, player, btn.dataset.goal);
          closeModal();
          if (gameState.phase !== "pregame") persist(); // before turn 1, a reload replays the setup steps
          renderGame();
          onDone();
        });
      });
    },
  });
}

// Before showing something private, hand the device over. Skipped when only one human is playing.
function passDevice(player, title, onReady) {
  if (gameState.players.filter((p) => !p.isAI && !p.out).length <= 1) return onReady();
  showModal({
    title,
    body: `<p style="font-size:15px;text-align:center">Pass the device to <strong>${escapeHtml(player.name)}</strong>. No peeking!</p>`,
    dismissible: false,
    buttons: [{ label: `I'm ${escapeHtml(player.name)}`, cls: "btn-navy", onClick: onReady }],
  });
}

function openDebate(onDone) {
  gameState.debatesHeld=(gameState.debatesHeld||0)+1;
  if(gameState.options.advanced){shutter();return debate(gameState,showModal,onDone);}
  const bids = {};
  gameState.players.filter((p) => p.isAI && !p.out).forEach((p) => { bids[p.id] = aiDebateBid(gameState, p); });
  const humans = gameState.players.filter((p) => !p.isAI && !p.out);

  const reveal = () => {
    const result = holdDebate(gameState, bids);
    persist();
    renderGame();
    if (!humans.length) {
      const winner = result.winnerId ? getPlayerById(gameState, result.winnerId).name : "Nobody";
      showToast(`🎤 ${winner} wins the debate`);
      return onDone();
    }
    playGavel();
    showModal({
      title: `🎤 Debate ${result.number}: The Reveal`,
      body: renderDebateResult(gameState, result) + debateQuote(result),
      dismissible: false,
      buttons: [{ label: "Continue", cls: "btn-primary", onClick: onDone }],
    });
  };

  const askBid = (index) => {
    const player = humans[index];
    if (!player) return reveal();
    const ask = () => {
      let bid = 0;
      showModal({
        title: `🎤 Debate ${gameState.pendingDebate.number}: ${escapeHtml(player.name)}`,
        body: renderDebateBidBody(gameState, player),
        dismissible: false,
        buttons: [{ label: "Lock In Bid", cls: "btn-primary", onClick: () => { bids[player.id] = bid; askBid(index + 1); } }],
        onMount: (el) => {
          el.querySelector("#debate-bid").addEventListener("input", (e) => {
            bid = Number(e.target.value);
            el.querySelector("#debate-bid-amount").textContent = formatMoney(bid);
          });
        },
      });
    };
    passDevice(player, "🎤 Debate Night", ask); // bids are secret
  };
  askBid(0);
}

// The winner gloats if it's a bot. Otherwise a bot that came last makes excuses.
function debateQuote(result) {
  const winner = result.winnerId && getPlayerById(gameState, result.winnerId);
  const last = result.entries.at(-1);
  const loser = last.approvalChange < 0 && getPlayerById(gameState, last.playerId);
  if (winner && getPersonality(winner)) return renderQuote(winner, getLine(winner, "debateWin"));
  return loser ? renderQuote(loser, getLine(loser, "debateLast")) : "";
}

// Claiming a state's last endorsement can swing it to a rival, so say so
function toastRivalWin(res, prop) {
  if (!res?.rivalWinnerId) return;
  const rival = getPlayerById(gameState, res.rivalWinnerId);
  showToast(`⭐ ${rival.name} ${verb(rival, "takes", "take")} ${stopState(prop).name} (+${stopState(prop).ev} EV)${res.byTiebreaker ? " via Governor tiebreaker" : ""}!`, true);
}

function approvalPriceNote(player, prop) {
  const price = getPurchasePrice(gameState, player, prop.id);
  const diff = price - prop.cost;
  if (!diff) return "";
  const reasons = [
    getApprovalTier(player.approval).price !== 1 && gameState.options.approvalPrices ? `${getApprovalTier(player.approval).name} approval` : "",
    newsEffect(gameState, prop.state, "price", 1) !== 1 ? "in the news" : "",
  ].filter(Boolean).join(", ");
  return `<p style="text-align:center;font-size:13px;font-weight:700;color:var(${diff < 0 ? "--emerald" : "--crimson"})">📊 ${reasons.charAt(0).toUpperCase()}${reasons.slice(1)}: ${formatMoney(Math.abs(diff))} ${diff < 0 ? "off the list price" : "over the list price"}</p>`;
}

function rivalWinWarning(player, prop) {
  const control = previewStateControl(gameState, prop.id, player.id);
  if (!control || control === "mixed" || control === player.id) return "";
  const rival = getPlayerById(gameState, control);
  return `<p style="text-align:center;font-size:13px;font-weight:700;color:var(--crimson)">⚠️ This is the last endorsement in ${stopState(prop).name}. Buying it gives ${escapeHtml(rival.name)} the state (+${stopState(prop).ev} EV).</p>`;
}

// ==================== AI TURN ====================
function maybeRunAITurn() {
  if(gameState?.options.advanced&&gameState.phase==='rolling'){
    const s=gameState;
    return investigation(s,getCurrentPlayer(s),showModal,()=>{if(s!==gameState)return;persist();renderGame();continueTurn()});
  }
  continueTurn();
}
function continueTurn() {
  if (!gameState || gameState.phase !== "rolling" || aiBusy) return;
  const player = getCurrentPlayer(gameState);
  if (!player.isAI) {
    if(gameState.recap?.length) showToast(gameState.recap.splice(0).join(" • "));
    return;
  }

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

  if (gameState.options.advanced && gameState.options.tabletop && isUnlocked(gameState,"hq") && player.hqTurn!==gameState.turnCount && (player.training||0)<2) {
    const held=getStandings(gameState).find(row=>row.p===player).statesWon.length;
    if(held>=3*((player.training||0)+1)){
      player.training=(player.training||0)+1;
      player.skills??={};
      const skill=player.cash<500?'finance':'field';
      player.skills[skill]=(player.skills[skill]||0)+1;
      player.hqTurn=gameState.turnCount;
      addLog(gameState,player.name+' trained the '+skill+' team.');
    }
  }
  if (player.hqTurn!==gameState.turnCount && isUnlocked(gameState, "hq") && usePower(gameState, player)) addLog(gameState, player.name + " • " + powers[player.careerId][0]);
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

  const { dice, sum, isDoubles } = rollMove(gameState);
  const [d1, d2] = dice;
  gameState.lastDice = dice;
  gameState.lastRollSum = sum;
  campaignDie(gameState,player);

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
    addLog(gameState, `🎲 ${player.name} rolls DOUBLES (${dice.join("+")}=${sum})!`);
  } else {
    player.doublesStreak = 0;
    addLog(gameState, `🎲 ${player.name} rolls ${dice.join("+")}=${sum}.`);
  }

  const fork = forkAhead(player, sum);
  if (fork) chooseRoute(gameState, player, fork, aiChooseRoute(gameState, player, fork, sum));
  movePlayerBy(gameState, player, gameState.options.tabletop?botMove(gameState,player,sum):sum);

  const landing = resolveLanding(gameState, player);
  if(landing.kind==='airport'&&gameState.options.format!=='grassroots'&&player.cash>400&&random()<.5){
    const ports=airfields(player),port=ports[Math.floor(random()*ports.length)];
    player.position=port.index;player.cash-=port.cost;
  }
  let recap = `${player.name} rolled ${sum} → ${BOARD_TILES[player.position].label}`;

  if (landing.kind === "buy_property") {
    if (aiShouldBuyProperty(gameState, player, landing.propertyId)) {
      const res = buyProperty(gameState, player.id, landing.propertyId);
      recap = `${player.name} bought ${landing.prop.shortName} (${formatMoney(getPurchasePrice(gameState, player, landing.propertyId))})`;
      toastRivalWin(res, landing.prop);
      if (res.gainedEV > 0) showToast(`⭐ ${player.name} captured ${stopState(landing.prop).name} (+${res.gainedEV} EV)!`, true);
      if (res.gainedEV > 0) say(player, "stateWin", { state: STATES[landing.prop.state].name });
    } else if (gameState.options?.auctions) {
      return auctionAfterBotPass(player, landing.propertyId, (summary) => finishBotRoll(player, isDoubles, summary));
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

  finishBotRoll(player, isDoubles, recap);
}

// Everything a bot does once its landing is settled
function finishBotRoll(player, isDoubles, recap) {
  if (recap) (gameState.recap??=[]).push(recap);

  if (gameState.phase === "ended") {
    persist();
    renderGame();
    return openElectionNight();
  }

  aiDoPostMoveActions(gameState, player);

  // Trades and turn hand-off run after any contest result has been shown
  const finishAIMove = () => {
    if (gameState.phase === "ended") {
      persist();
      renderGame();
      return openElectionNight();
    }

    // Check if AI wants to propose a smart trade (bots settle between themselves)
    const tradeOffer = isUnlocked(gameState, "trade") ? aiFindProactiveTrade(gameState, player) : null;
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
  };

  const contestId = aiChooseContest(gameState, player);
  if (!contestId) return finishAIMove();
  const result = contestProperty(gameState, player.id, contestId);
  const defender = getPlayerById(gameState, result.defenderId);
  if (!defender.isAI) {
    renderGame();
    return presentContestResult(result, finishAIMove);
  }
  const contested = PROPERTY_MAP[contestId].shortName;
  showToast(result.won ? `⚔️ ${player.name} takes ${contested} from ${defender.name}!` : `⚔️ ${defender.name} holds ${contested} against ${player.name}`, result.won);
  say(result.won ? defender : player, result.won ? "robbed" : "contestLoss", { rival: result.won ? player.name : defender.name });
  finishAIMove();
}

// ==================== CONTESTS ====================
// firstId: an endorsement to list first, such as the one a tip suggested
function openContestModal(firstId = null) {
  const player = getCurrentPlayer(gameState);
  showModal({
    title: "⚔️ Contest an Endorsement",
    body: renderContestBody(gameState, player, firstId),
    wide: true,
    buttons: [{ label: "Cancel", cls: "btn-ghost" }],
    onMount: (el) => {
      el.querySelectorAll("[data-contest]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const result = contestProperty(gameState, player.id, btn.dataset.contest);
          if (!result.ok) return;
          persist();
          renderGame();
          presentContestResult(result, () => {
            if (gameState.phase === "ended") openElectionNight();
          });
        });
      });
    },
  });
}

function presentContestResult(result, onDone) {
  playDice();
  if (result.won) playStateWin();
  else playGavel();
  showModal({
    title: `⚔️ The Fight for ${PROPERTY_MAP[result.propertyId].name}`,
    body: renderContestResult(gameState, result) + contestQuote(result),
    dismissible: false,
    buttons: [{ label: "Continue", cls: "btn-primary", onClick: onDone }],
  });
}

// Whichever bot was in the fight has something to say. If both were, the defender does.
function contestQuote({ won, attackerId, defenderId }) {
  const attacker = getPlayerById(gameState, attackerId);
  const defender = getPlayerById(gameState, defenderId);
  if (getPersonality(defender)) return renderQuote(defender, getLine(defender, won ? "robbed" : "defended", { rival: attacker.name }));
  return renderQuote(attacker, getLine(attacker, won ? "contestWin" : "contestLoss", { rival: defender.name }));
}

function presentIncomingTradeModal(offer, onDone) {
  const from = getPlayerById(gameState, offer.fromId);
  const prop = PROPERTY_MAP[offer.receiveProps[0]];
  showModal({
    title: `🤝 Trade Offer from ${escapeHtml(from.name)}`,
    body: `
      <p style="margin-top:0"><strong>${escapeHtml(from.name)}</strong> wants to buy <strong>${prop.name}</strong> from you for <strong>${formatMoney(offer.cashDelta)}</strong> (face value: ${formatMoney(prop.cost)}).</p>
      ${renderQuote(from, getLine(from, "tradeOffer"))}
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

function openNetworkingConfirmModal() {
  const p = getCurrentPlayer(gameState);
  if (!p || p.isAI || p.laps < 1 || p.networking >= 3) return;
  const cost = NETWORKING_UPGRADE_COST[p.networking];
  if (p.cash < cost) return;
  const curIncome = getNetworkingIncome(p, gameState);
  const nextIncome = NETWORKING_INCOME[p.networking + 1] * paydayMultiplier(gameState);
  showModal({
    title: "📶 Upgrade Networking Level",
    body: `
      <p style="margin-top:0;font-size:14.5px">
        Upgrade your Networking from <strong>Level ${p.networking} (${formatMoney(curIncome)}/payday)</strong>
        to <strong>Level ${p.networking + 1} (${formatMoney(nextIncome)}/payday)</strong>?
      </p>
      <div class="region-row"><b>Upgrade Cost</b><span>${formatMoney(cost)}</span></div>
      <div class="region-row"><b>Cash After Upgrade</b><span>${formatMoney(p.cash - cost)}</span></div>
    `,
    buttons: [
      { label: "Cancel", cls: "btn-ghost" },
      {
        label: `Upgrade for ${formatMoney(cost)}`,
        cls: "btn-emerald",
        onClick: () => {
          if (upgradeNetworking(gameState, p.id).ok) {
            playCash();
            showToast(`📈 Networking upgraded to Level ${p.networking} (${formatMoney(nextIncome)}/payday)!`);
            persist();
          }
          renderGame();
        },
      },
    ],
  });
}

function openMyPropertiesModal(onClose) {
  const done = typeof onClose === "function" ? onClose : null;
  const cur = getCurrentPlayer(gameState);
  const player = cur.isAI ? gameState.players.find((p) => !p.isAI && !p.out) || cur : cur;
  showModal({
    title: `📋 ${possessive(player)} Endorsements`,
    body: renderMyPropertiesBody(gameState, player),
    wide: true,
    onDismiss: done,
    buttons: [{ label: "Close", cls: "btn-navy", onClick: () => done && done() }],
    onMount: (el) => {
      el.querySelectorAll("[data-sell-base]").forEach((btn) => {
        btn.addEventListener("click", () => {
          sellMilitaryBase(gameState, player.id, btn.dataset.sellBase);
          playCash();
          persist();
          renderGame();
          openMyPropertiesModal(done);
        });
      });
      el.querySelectorAll("[data-mortgage]").forEach((btn) => {
        btn.addEventListener("click", () => {
          mortgageProperty(gameState, player.id, btn.dataset.mortgage);
          playCash();
          persist();
          renderGame();
          openMyPropertiesModal(done);
        });
      });
      el.querySelectorAll("[data-unmortgage]").forEach((btn) => {
        btn.addEventListener("click", () => {
          unmortgageProperty(gameState, player.id, btn.dataset.unmortgage);
          playCash();
          persist();
          renderGame();
          openMyPropertiesModal(done);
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
        onClick: (el) => {
          const target = getPlayerById(gameState, targetId);
          const giveProps = [...el.querySelectorAll("[data-give]:checked")].map((x) => x.dataset.give);
          const recvProps = [...el.querySelectorAll("[data-recv]:checked")].map((x) => x.dataset.recv);
          const cashGive = Number(el.querySelector("#trade-cash-give")?.value || 0);
          const cashRecv = Number(el.querySelector("#trade-cash-recv")?.value || 0);
          const cashDelta = cashGive - cashRecv;

          if (!giveProps.length && !recvProps.length) return showToast("Pick at least one endorsement to trade.");
          if (giveProps.length + recvProps.length > 5) return alert("Rule violation: max 5 total properties in one trade.");
          if (Math.abs(cashDelta) > 1000) return alert("Rule violation: cash cannot exceed $1B.");

          if (target.isAI) {
            if (aiEvaluateTrade(gameState, target, giveProps, recvProps, cashDelta)) {
              const res = executeTrade(gameState, from.id, target.id, giveProps, recvProps, cashDelta);
              if (res.ok) { playCash(); showToast(`🤝 ${target.name} accepted your trade!`); sayNow(target, "tradeYes"); }
              else alert(res.error);
            } else {
              addLog(gameState, `🤝 ${target.name} ${verb(target, "declines", "decline")} ${possessive(from)} trade proposal.`, "trade");
              showToast(`${target.name} declined your offer.`);
              sayNow(target, "tradeNo");
            }
          } else {
            return askHumanTrade(from, target, giveProps, recvProps, cashDelta);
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

// Another human has to agree before anything changes hands
function askHumanTrade(from, target, giveProps, recvProps, cashDelta) {
  const list = (ids, cash) => [...ids.map((id) => PROPERTY_MAP[id].name), ...(cash > 0 ? [formatMoney(cash)] : [])].join(", ") || "Nothing";
  const finish = () => {
    persist();
    renderGame();
    if (gameState.phase === "ended") openElectionNight();
  };
  showModal({
    title: `🤝 ${escapeHtml(target.name)}: Trade Offer`,
    body: `
      <p style="margin-top:0">${escapeHtml(from.name)} is offering you a trade. You each spend 1 Trade Permit if you accept.</p>
      <div class="region-row"><b>You get</b><span>${list(giveProps, cashDelta)}</span></div>
      <div class="region-row"><b>You give</b><span>${list(recvProps, -cashDelta)}</span></div>`,
    dismissible: false,
    buttons: [
      {
        label: "Decline",
        cls: "btn-ghost",
        onClick: () => {
          addLog(gameState, `🤝 ${target.name} declines ${from.name}'s trade proposal.`, "trade");
          finish();
        },
      },
      {
        label: "Accept Trade",
        cls: "btn-emerald",
        onClick: () => {
          const res = executeTrade(gameState, from.id, target.id, giveProps, recvProps, cashDelta);
          if (res.ok) playCash();
          else alert(res.error);
          finish();
        },
      },
    ],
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
        onClick: (el) => {
          const unchecked = [...el.querySelectorAll("[data-deck-card]")].filter((x) => !x.checked).map((x) => x.dataset.deckCard);
          setupOptions.disabledCards = unchecked;
          renderSetup();
        },
      },
    ],
  });
}

function openElectionNight() {
  track(gameState);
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

  const summary=gameState.summary;
  const wStats = winner?.stats || {};
  const runnerUp = standings.find((s) => s.p.id !== winner?.id && getPersonality(s.p))?.p;
  const lastWord = getPersonality(winner) ? renderQuote(winner, getLine(winner, "win")) : runnerUp ? renderQuote(runnerUp, getLine(runnerUp, "concede")) : "";

  showModal({
    title: byElectionDay ? "Election Day: The Polls Are Closed!" : "Election Night Called!",
    wide: true,
    body: `
      <div class="victory-box">
        <div class="masthead">The Campaign Times</div>
        <small>FINAL EDITION · ROUND ${gameState.round}</small>
        <div class="trophy">${winner ? face(faceOf(winner), winner.color, 104) : ""}<span>🏆</span></div>
        <h2>${escapeHtml(winner?.name || "")} ${winner?.name === "You" ? "Win" : "Wins"} · ${escapeHtml(summary.title)}!</h2>
        <div class="final-tally">${standings.map(({p,ev})=>`<strong style="border-color:${p.color}">${escapeHtml(p.name)} · ${ev} EV</strong>`).join("")}</div>
        <p><strong>${howWon}</strong></p>
        <p>${winner?.careerIcon} ${winner?.careerName} • Final cash: ${formatMoney(winner?.cash || 0)} • ${gameState.round} rounds</p>
        ${lastWord||'<blockquote>“Tomorrow we get to work. Tonight we thank everyone who brought us here.”</blockquote>'}
        <details><summary>Regional results</summary>${Object.values(REGIONS).map(region=>`<p><strong>${region.name}</strong> · ${standings.map(({p,statesWon})=>escapeHtml(p.name)+' '+statesWon.filter(code=>region.states.includes(code)).reduce((n,code)=>n+STATES[code].ev,0)+' EV').join(' · ')}</p>`).join('')}</details>
        <details><summary>Campaign timeline</summary>${gameState.calls.map(c=>`<p>Round ${c.round} · ${STATES[c.code].name} → ${escapeHtml(getPlayerById(gameState,c.id).name)}</p>`).join('')}</details>
        ${summary.warning||''}${table(summary.series)}
        ${summary.badges.length?`<div class="ladder">${summary.badges.map(b=>`<span>★ ${escapeHtml(b)}</span>`).join("")}</div>`:""}
        ${(gameState.withdrawn||[]).map(p=>`<small>${escapeHtml(p.name)} withdrew with ${p.finalVotes} EV</small>`).join("")}
        <div class="result-map">${renderUSMapSVG(gameState,false)}</div>
        <button class="btn btn-primary" id="save-result">Download election map ↓</button>
        ${renderEvChartSVG(gameState)}
        ${[["debatesWon","🎤 Best debater"],["tradesCompleted","🤝 Top negotiator"],["statesCaptured","🗺️ Most state captures"],["contestsWon","⚔️ Most contests won"]].map(([key,title])=>{
          const best = Math.max(...gameState.players.map(p=>p.stats?.[key] || 0));
          if (!best) return "";
          const names = gameState.players.filter(p=>p.stats?.[key] === best).map(p=>escapeHtml(p.name));
          return `<p><b>${title}</b> · ${names.join(", ")} (${best})</p>`;
        }).join("")}
        <div class="stats-grid">
          <div class="stat-card"><strong>${wStats.statesCaptured || 0}</strong>States Captured</div>
          <div class="stat-card"><strong>${wStats.buildingsBuilt || 0}</strong>Centers/HQs Built</div>
          <div class="stat-card"><strong>${wStats.auctionsWon || 0}</strong>Auctions Won</div>
          <div class="stat-card"><strong>${wStats.contestsWon || 0}</strong>Contests Won</div>
          <div class="stat-card"><strong>${wStats.tradesCompleted || 0}</strong>Trades Made</div>
          <div class="stat-card"><strong>${formatMoney(wStats.totalRentCollected || 0)}</strong>Fees Collected</div>
          ${gameState.options.secretGoals ? `<div class="stat-card"><strong>${winner?.goalsDone?.length || 0}</strong>Secret Goals</div>` : ""}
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
      ...(gameState.options.compact ? [{label:"Quick Play rematch",cls:"btn-primary",onClick:()=>{
        setupPlayers=gameState.players.map(({name,isAI,careerId,personalityId,color})=>({name,isAI,careerId,personalityId,color}));
        setupOptions={...gameState.options};
        startGame();
      }}] : []),
      ...(summary.next?[{label:'Career progress',cls:'btn-primary',onClick:()=>careerMenu(summary.next)}]:[]),
      ...(summary.series?.played<3?[{label:'Next heat',cls:'btn-primary',onClick:()=>{
        setupPlayers=structuredClone(summary.series.seats);
        setupOptions={...gameState.options,series:summary.series,seed:gameState.options.seed?gameState.options.seed+'-'+summary.series.played:''};
        startGame();
      }}]:[]),
      { label: "Main menu", cls: "btn-primary", onClick: menu },
      { label: "View Final Board", cls: "btn-navy" },
    ],onMount:el=>el.querySelector("#save-result").onclick=()=>download(summary),
  });
}

function openRulesModal() {
  if(gameState?.options.tabletop||(!gameState&&setupOptions.tabletop!==false)){
    const opts = gameState?.options || setupOptions;
    return showModal({
      title: "Tabletop · Rulebook",
      wide: true,
      body: `<div class="rules-sections">
        ${rulebook(opts)}
        <details open><summary>🎲 Gold Campaign Die</summary>
          <ul>
            <li><strong>$ Fundraiser:</strong> Collect +$50M immediately.</li>
            <li><strong>↗ Momentum:</strong> Gain +2 Public Approval.</li>
            <li><strong>✈ Charter:</strong> Free ±3 movement adjustment on this roll.</li>
            <li><strong>⬟ Shield / Protection:</strong> Blocks the next harmful News card, Scandal, or rival charge.</li>
            <li><strong>✷ Breaking News:</strong> Triggers a national news draw.</li>
            <li><strong>★ Career Power:</strong> Fires your candidate archetype’s special ability immediately.</li>
          </ul>
        </details>
        <details><summary>🔨 Auctions, Networking &amp; Donor Gala</summary>
          <p><strong>Auctions:</strong> Passing on an open endorsement sends it to a second-price auction among eligible rivals (you pay just enough to beat the next highest bid). If you could afford list price and choose to pass, you sit out that auction.</p>
          <p><strong>Networking (Payday):</strong> Pass or land on <strong>Campaign HQ</strong> to collect Networking income (${NETWORKING_INCOME.map((income, level) => `Lv.${level} = ${formatMoney(income * paydayMultiplier(gameState))}`).join(", ")}). Upgrade Networking after your first payday ($250M / $500M / $1B).</p>
          <p><strong>Donor Ball / Donor Gala:</strong> Fees, penalties, and debate bids feed the Donor Ball pot (shown in the top bar). Landing on <strong>✦ Donor Gala</strong> collects the entire pot, after which the banker refills it to $200M.</p>
        </details>
        <details><summary>⚔️ Contests, Coalitions &amp; Approval</summary>
          <p><strong>Contests:</strong> Once unlocked, contest one rival endorsement per turn by paying 2× list price + 2 Approval. Both sides roll two dice; defenders add bonuses for Campaign Centers (+1 each), HQ (+5), Military Base (+1), Home State (+1), and Regional Support (+1 for 3+ states in that region). Ties go to the defender.</p>
          <p><strong>Coalitions (Color Sets):</strong> Own every stop in a color set for 20% cheaper buildings, 25% higher rival charges, and +1 Contest defense. Build while standing on that set or any corner square.</p>
          <p><strong>Public Approval:</strong> High approval (8+) discounts open endorsements by 10–20% and adds +1/+2 to Contest rolls; negative approval (−8 or lower) increases prices and penalizes rolls.</p>
        </details>
        <details><summary>🏛️ Advanced Play &amp; Shortcuts</summary>
          <p>In <strong>Advanced</strong> play, hire up to 3 staff (paid each round) in <em>Staff &amp; travel</em>, upgrade aircraft for free movement adjustments, check Monte Carlo projections in <em>Election Central</em>, and face timed debates and ethics inquiries.</p>
          <p><strong>Keyboard Shortcuts:</strong> <kbd class="keycap dark">Space</kbd> rolls dice or ends turn, <kbd class="keycap dark">Enter</kbd> confirms single-button prompts, and <kbd class="keycap dark">Esc</kbd> closes modals.</p>
        </details>
      </div>`,
    });
  }
  showModal({
    title: "Campaign: The Game — Rulebook",
    wide: true,
    body: `
      <details><summary>Advanced rules and career progression</summary>
      <p>Choose Advanced under Custom Campaign. Visit Staff &amp; travel before rolling to hire up to three staff. Payroll is due at the start of each round. If funds run short, the newest hire leaves first.</p>
      <p>Choose one of five answers in a 30-second debate. High scores earn five approval. Investigations resolve two rounds later. The event deck rotates every five rounds. Visit Election Central for a forecast or the Wire for recent plays.</p>
      <p>Career races use electoral votes as a support score. Each victory advances you one office. A loss lets you retry. Twenty percent of remaining cash carries forward up to $500M, along with relationships and scandals. Tournament and Marathon rank three games by wins, then votes.</p></details>
      <div style="font-size:13.5px;line-height:1.55">
        <p><strong>Goal:</strong> Be the first candidate to secure <strong>270 Electoral Votes</strong> across 50 states + D.C. (538 EV total). Even with $1 left, hitting the target wins immediately!</p>
        <p><strong>Election Day:</strong> If nobody hits the target, the polls close after the last round (60 in Standard, 45 in Blitz, or whatever you pick at setup). The candidate with the most Electoral Votes wins. Ties go to the higher Public Approval, then the most cash. Election Night then calls the states one by one.</p>
        <p><strong>Home State:</strong> Each candidate draws a home state worth 7 to 12 Electoral Votes, each from a different region. You get it for free and start on its space. Guided play allows one starting purchase. In full campaigns you may buy multiple opening offers.</p>
        <p><strong>First Lap:</strong> Chaos opens nationwide immediately. Blitz opens by round 4. Otherwise, until you get back around to your home state, you can only buy endorsements in your home region (Northeast, South, Midwest or West). That includes auctions. Endorsements you can't buy yet are faded on the board.</p>
        <p><strong>Campaign Actions</strong> · Roll with travel options to adjust movement by one stop for $50M. Path to Victory ranks open states. Campaign HQ allows one action per turn, including your career power every five rounds. AI rivals automatically use their powers.</p>
        <p><strong>Routes:</strong> The board forks twice each lap. At Jail, go through the <strong>Midwest</strong> (13 spaces) or the <strong>Sun Belt</strong> (17). At the FEC Audit, go through the <strong>Northeast</strong> (9) or the <strong>West</strong> (14). You pick after you roll, when your move passes the fork. If your home region is on one of the routes during your first lap, you have to take it.</p>
        <p><strong>States vs. Property Sets:</strong></p>
        <ul>
          <li><strong>States (51)</strong> grant Electoral Votes once you own all endorsements in that state (63 in total: three each in CA, TX, FL, NY, PA and IL, and one everywhere else). Contested states show split-color shading on the U.S. map!</li>
          <li><strong>Swing States:</strong> once every endorsement in a state is claimed, whoever holds the most wins its Electoral Votes. The governor breaks ties. Trades can flip a state at any time. (Can be turned off at setup.)</li>
          <li><strong>Property Sets (25)</strong> share a color band. Own the full set to build Campaign Centers (1–4) and a Campaign HQ while standing on that set <em>or</em> any corner square.</li>
        </ul>
        <p><strong>Auctions &amp; Mortgages:</strong> If anyone passes on an open endorsement and at least one rival is eligible to bid, it goes to auction (when enabled; candidates who voluntarily pass despite affording list price sit out that auction). Bots answer each bid, and if you stop bidding they settle it among themselves. Raise emergency cash by mortgaging unbuilt endorsements (50% value; unmortgage for 55%) or selling buildings (50% value).</p>
        <p><strong>Networking (FEC Quarter Income):</strong> ${NETWORKING_INCOME.map((income, level) => `Lv.${level} = ${formatMoney(income * paydayMultiplier(gameState))}`).join(", ")} per lap. Upgrade after your 1st lap ($250M / $500M / $1B).</p>
        <p><strong>Region Bonus:</strong> Whoever holds the most Electoral Votes in a region (Northeast, South, Midwest or West) collects an extra ${formatMoney(REGION_BONUS)} each time they pass FEC Quarter. A tie pays nobody. The cards under the map show who leads.</p>
        <p><strong>Debates:</strong> Every 10 rounds, everyone secretly bids up to $300M on debate prep. The highest bid gains 5 Approval and the lowest loses 2 (unless it's a tie for last). Every bid is spent and goes to the Donor Ball. If the top bids tie, the candidate with fewer Electoral Votes wins. There's no debate in the final round.</p>
        <p><strong>Contests:</strong> Once nationwide campaigning opens, you can contest one rival endorsement per turn. It costs twice the list price plus 2 Public Approval, win or lose. Both sides roll two dice and the higher total takes it (ties go to the defender). The defender adds +1 per Campaign Center, +5 for an HQ, +1 for a Military Base, and +1 on their Home State. If you win, its buildings are torn down and the loser gains 1 Approval. A contested endorsement is then safe for 3 rounds.</p>
        <p><strong>Secret Goals:</strong> Before turn 1, everyone picks one of two hidden goals. Finish it and you collect cash and +${GOAL_APPROVAL} Approval, everyone finds out what it was, and you pick another. Goals are checked at the end of every turn. Don't like yours? Swap it on your turn for ${formatMoney(GOAL_SWAP_COST)}. No new goals are dealt in the last 2 rounds. (Can be turned off at setup.)</p>
        <ul>${GOALS.map((g) => `<li>${g.icon} <strong>${g.name}:</strong> ${g.text} (${formatMoney(g.cash)})</li>`).join("")}</ul>
        <p><strong>Rival Personalities:</strong> Each bot has a style you can pick at setup, or leave to chance: ${PERSONALITIES.map((x) => `${x.icon} <strong>${x.title}</strong> (${x.summary.charAt(0).toLowerCase()}${x.summary.slice(1, -1)})`).join(", ")}.</p>
        <p><strong>Grudges:</strong> Contest a bot's endorsement and it holds a grudge against you, especially if you win a state from it. An angry bot is likelier to contest you and asks more for trades. Grudges cool off over time.</p>
        <p><strong>Public Approval:</strong> Your standing changes what you pay for open endorsements and adds to your contest rolls:</p>
        <ul>
          <li><strong>Beloved</strong> (15 or more): 20% off, +2 to rolls</li>
          <li><strong>Popular</strong> (8 to 14): 10% off, +1 to rolls</li>
          <li><strong>Steady</strong> (-7 to 7): list price, no change</li>
          <li><strong>Unpopular</strong> (-8 to -14): 10% more, -1 to rolls</li>
          <li><strong>Toxic</strong> (-15 or less): 20% more, -2 to rolls</li>
        </ul>
        <p>Auction bids and trades aren't affected. Approval also sways Leaks, October Surprises, the FEC Audit and Election Day ties.</p>
        <p><strong>Running Mates:</strong> In round ${CONVENTION_ROUND} everyone picks a running mate at the convention. Whoever has the fewest Electoral Votes picks first, and nobody can pick the same one. Each brings a perk and a drawback, and comes from a random state. In that state you never pay campaign fees and you get +${MATE_HOME_BONUS} on contest rolls, attacking or defending. (Can be turned off at setup.)</p>
        <ul>${RUNNING_MATES.map((m) => `<li>${m.icon} <strong>${m.name}</strong> (${m.role}): ${m.perk} ${m.drawback}</li>`).join("")}</ul>
        <p><strong>Breaking News:</strong> A headline changes the rules in part of the country every ${NEWS_EVERY} rounds, starting in round ${NEWS_FIRST_ROUND}, and lasts ${NEWS_LENGTH} rounds. You see it coming one round early. Affected states glow orange on the map. (Can be turned off at setup.)</p>
        <ul>${NEWS_STORIES.map((n) => `<li>${n.icon} <strong>${n.headline.replace("the {area}", "a Region")}:</strong> ${n.rule}</li>`).join("")}</ul>
        <p><strong>Trading:</strong> Start with 3 Trade Permits. Max 5 properties changing hands, max $1B cash, 1 trade per turn. Both players spend 1 permit. AI candidates also trade with each other.</p>
        <p><strong>Frontrunner Scrutiny:</strong> Once a candidate reaches 70% of the target EV and leads second place by at least 35 EV, challengers gain <strong>+1</strong> on Contest rolls against the frontrunner (can be toggled off in Custom Match Rules).</p>
        <p><strong>Keyboard Shortcuts:</strong> Press <kbd class="keycap dark">Space</kbd> to roll dice or end your turn, <kbd class="keycap dark">Enter</kbd> to confirm single-button prompts, and <kbd class="keycap dark">Esc</kbd> to close inspection modals.</p>
      </div>
    `,
    buttons: [{ label: "Got It!", cls: "btn-primary" }],
  });
}

function showModal({ title, body, buttons = [], wide = false, dismissible = true, backdropCls = "", onDismiss = null, onMount }) {
  closeModal();
  const backdrop = document.createElement("div");
  if(gameState?.options.tabletop&&/LEAK:|OCTOBER SURPRISE:|SPECIAL ABILITY:|Breaking News ·/.test(title)){
    const deck=title.includes('LEAK:')?'leak':title.includes('OCTOBER')?'october':title.includes('SPECIAL')?'special':'news';
    title=title.replace('LEAK:','SCANDAL ·').replace('SPECIAL ABILITY:','POLITICAL INFLUENCE ·');
    body='<div class="draw5 '+deck+'">★ &nbsp; '+title+'</div>'+body;
  }else if(/LEAK:|OCTOBER SURPRISE:/.test(title))body='<div class="dispatch">'+(/LEAK:/.test(title)?'THE DAILY WIRE':'OCTOBER • SPECIAL REPORT')+'</div>'+body;
  backdrop.className = `modal-backdrop ${backdropCls}`.trim();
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
  // Routine choices sit over the sidebar on wide screens, leaving the whole board in view.
  // Online rooms copy this markup to guests' screens, where the host's pixel positions wouldn't fit.
  const side = backdrop.classList.contains("docked") && innerWidth > 1060 && !document.querySelector(".room") && appEl.querySelector(".sidebar")?.getBoundingClientRect();
  if (side) {
    const topbarBottom = appEl.querySelector(".topbar")?.getBoundingClientRect().bottom || 0;
    const dockTop = Math.max(12, Math.ceil(topbarBottom) + 8, side.top);
    backdrop.classList.add("beside");
    backdrop.style.setProperty("--dock-left", `${side.left}px`);
    backdrop.style.setProperty("--dock-top", `${dockTop}px`);
    backdrop.style.setProperty("--dock-width", `${side.width}px`);
  }

  const dismiss = () => {
    const fn = onDismiss;
    closeModal();
    if (typeof fn === "function") fn();
  };

  if (dismissible) {
    activeModalDismiss = dismiss;
    backdrop.querySelector(".modal-close")?.addEventListener("click", dismiss);
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) dismiss();
    });
  } else {
    activeModalDismiss = null;
  }

  backdrop.querySelectorAll("[data-modal-btn]").forEach((btn) => {
    const idx = Number(btn.dataset.modalBtn);
    btn.addEventListener("click", () => {
      const fn = buttons[idx].onClick;
      if (buttons[idx].stay) return fn(backdrop);
      closeModal();
      if (fn) fn(backdrop); // the closed window, so handlers can still read its fields
    });
  });

  // A docked choice leaves the board in view, so its cards and map can still be looked up
  if (backdrop.classList.contains("docked")) {
    const under = (e) =>
      e.target !== backdrop ? null : document.elementsFromPoint(e.clientX, e.clientY).map((el) => el.closest("#app [data-tile-index], #app [data-state]")).find(Boolean);
    backdrop.addEventListener("click", (e) => {
      under(e)?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    backdrop.addEventListener("mousemove", (e) => {
      backdrop.style.cursor = under(e) ? "pointer" : "";
    });
  }

  if (onMount) onMount(backdrop);
}

// Reference windows open above whatever is showing, so looking something up never cancels a pending choice
function showInfo({ title, body, wide = false }) {
  closeInfo();
  const layer = document.createElement("div");
  layer.className = "modal-backdrop info-layer";
  layer.innerHTML = `
    <div class="modal ${wide ? "wide" : ""}" role="dialog" aria-modal="true">
      <div class="modal-header"><h2>${title}</h2><button class="modal-close" aria-label="Close">×</button></div>
      <div class="modal-body">${body}</div>
      <div class="modal-footer"><button class="btn btn-navy" data-info-close>Close</button></div>
    </div>`;
  layer.addEventListener("click", (e) => {
    if (e.target === layer || e.target.closest(".modal-close, [data-info-close]")) closeInfo();
  });
  modalRoot.appendChild(layer);
}

function closeInfo() {
  modalRoot.querySelector(".info-layer")?.remove();
}

function closeModal() {
  activeModalDismiss = null;
  modalRoot.innerHTML = "";
}

init();

function openPath() {
  const p = getCurrentPlayer(gameState);
  const {needed, picks, total} = pathToWin(gameState, p);
  showModal({
    title: "Path to " + gameState.targetEV,
    body: `<p><strong>${needed} EV to go</strong> · This route adds ${total} EV if you collect every open endorsement listed. States are ranked by votes per open endorsement, including future stops outside your home region.</p>
      <div class="path-list">${picks.map(st => `<button class="btn btn-navy btn-sm" data-plan="${st.code}">${st.name} · +${st.ev} EV (${st.count} open)</button>`).join("")}</div>
      ${total < needed ? "<p>You’ll also need to trade or contest rival holdings.</p>" : ""}
      <div id="plan-detail"></div>`,
    onMount: el => el.querySelectorAll("[data-plan]").forEach(btn => {
      btn.onclick = () => {
        const detail = el.querySelector("#plan-detail");
        detail.innerHTML = renderStateInspector(gameState, btn.dataset.plan);
        detail.scrollIntoView({block:"nearest"});
      };
    })
  });
}

function openHQ() {
  const p = getCurrentPlayer(gameState);
  const [name, benefit] = powers[p.careerId];
  const waiting = p.powerReady > gameState.round;
  const actions = [];
  function reg(label, disabled, apply, cls = "btn-navy") {
    const id = actions.length;
    actions.push({
      label,
      disabled,
      cls,
      run: () => {
        apply();
        if (p.team?.includes("manager") && gameState.round % 5 === 0 && p.extraHQ !== gameState.round) p.extraHQ = gameState.round;
        else p.hqTurn = gameState.turnCount;
        addLog(gameState, p.name + " • " + label);
        persist();
        renderGame();
        showToast(label);
      },
    });
    return `<button type="button" class="btn btn-sm ${cls}" data-hq-action="${id}" ${disabled ? "disabled" : ""}>${escapeHtml(label)}</button>`;
  }

  const powerBtn = reg(name + (waiting ? " · round " + p.powerReady : " · free"), waiting, () => usePower(gameState, p), "btn-primary");
  const tvBtn = reg("TV ads · $100M for +3 Approval", p.cash < 100, () => { p.cash -= 100; p.approval += 3; }, "btn-emerald");
  const fundAmt = p.team?.includes("finance") ? 120 : 100;
  const fundBtn = reg(`Fundraiser · +$${fundAmt}M for −2 Approval`, false, () => { p.cash += fundAmt; p.approval -= 2; }, "btn-navy");

  let editionBtns = "";
  if (!p.editionEvent && gameState.options.year === 2008) {
    editionBtns += reg("Economic forum · $50M for +2 Approval", p.cash < 50, () => { p.editionEvent = true; p.cash -= 50; p.approval += 2; }, "btn-emerald");
  }
  if (!p.editionEvent && gameState.options.year === 2024) {
    editionBtns += reg("Small-dollar livestream · +$75M", false, () => { p.editionEvent = true; p.cash += 75; }, "btn-emerald");
  }

  let attackSection = "";
  if (gameState.options.tabletop && !getContestBlock(gameState, p)) {
    const attackBtns = gameState.players
      .filter((x) => x !== p && !x.out)
      .map((rival) => {
        const label = "Attack ads vs. " + rival.name + " · $75M (+2 contests this turn)";
        return reg(label, p.cash < 75 || p.adsTurn === gameState.turnCount, () => {
          p.cash -= 75;
          p.adsTurn = gameState.turnCount;
          p.adsTarget = rival.id;
        }, "btn-crimson");
      })
      .join("");
    if (attackBtns) {
      attackSection = `<div class="hq-section"><h4>⚔️ Attack Ads</h4><p>Boost your Contest rolls by +2 against one rival for the rest of this turn.</p><div class="hq-actions">${attackBtns}</div></div>`;
    }
  }

  const held = getStandings(gameState).find((row) => row.p.id === p.id).statesWon;
  const regions = Object.values(REGIONS).map((region) => {
    const n = held.filter((code) => region.states.includes(code)).length;
    return region.name + " " + n + (n >= 3 ? " ★" : "");
  });

  let trainSection = "";
  if (gameState.options.tabletop && gameState.options.advanced) {
    const canTrain = held.length >= 3 * ((p.training || 0) + 1) && (p.training || 0) < 2;
    const trainBtns = canTrain
      ? [["field", "Field team · 5% off endorsements"], ["finance", "Donor network · +$40M per payday"]]
          .map(([key, label]) => reg("Train " + label, false, () => {
            p.training = (p.training || 0) + 1;
            p.skills ??= {};
            p.skills[key] = (p.skills[key] || 0) + 1;
          }, "btn-emerald"))
          .join("")
      : "";
    trainSection = `<div class="hq-section"><h4>🎓 Staff Training</h4><p>Train at 3 and 6 states. Field team Lv.${p.skills?.field || 0} · Donor network Lv.${p.skills?.finance || 0}. Bonuses stack.</p>${trainBtns ? `<div class="hq-actions">${trainBtns}</div>` : ""}</div>`;
  }

  const promiseBtns = !p.pledge
    ? ["Heartland", "Big Tent", ...(!p.builtHQ ? ["Grassroots"] : [])]
        .map((pledge) => reg("Promise · " + pledge, false, () => { p.pledge = pledge; }, "btn-navy"))
        .join("")
    : "";
  const promiseStatus = p.pledge
    ? `<strong>${escapeHtml(p.pledge)}</strong>${p.fulfilled ? " · fulfilled" : p.builtHQ && p.pledge === "Grassroots" ? " · missed" : " · in progress"}`
    : "Make one campaign promise for a $150M bonus:";
  const promiseSection = `<div class="hq-section"><h4>📜 Campaign Promise</h4><p>${promiseStatus} Hold 5 Midwest states (Heartland), 1 in each region (Big Tent), or win 10 states before building an HQ (Grassroots).</p>${promiseBtns ? `<div class="hq-actions">${promiseBtns}</div>` : ""}</div>`;

  let donorSection = "";
  if (!p.donorDecision && gameState.options.format !== "grassroots") {
    const decide = (cash, approval, secret = false) => {
      p.donorDecision = true;
      p.cash += cash;
      p.approval += approval;
      if (secret && random() < 0.5) p.inquiryRound = gameState.round + 3;
    };
    const donorBtns =
      reg("Disclose · +$300M, −4 Approval", false, () => decide(300, -4), "btn-navy") +
      reg("Accept privately · +$200M", false, () => decide(200, 0, true), "btn-navy") +
      reg("Negotiate · 50% chance of $100M", false, () => decide(random() < 0.5 ? 100 : 0, 0), "btn-navy") +
      reg("Decline · +3 Approval", false, () => decide(0, 3), "btn-emerald");
    donorSection = `<div class="hq-section"><h4>📞 Controversial Donor Call</h4><p>Answer once per campaign. Accepting privately has a 50% chance of leaking in 3 rounds (−5 Approval).</p><div class="hq-actions">${donorBtns}</div></div>`;
  }

  showModal({
    title: "Campaign HQ",
    wide: true,
    body: `<p style="margin-top:0">Choose one action per turn. You have <strong>${formatMoney(p.cash)}</strong> and <strong>${p.approval} Approval</strong>.</p>
      ${gameState.options.tabletop ? `<div class="hq-section hq-meta"><strong>Regional support:</strong> ${regions.join(" · ")} <span class="muted">(3+ states in a region grants +1 on attacks &amp; defense there)</span></div>` : ""}
      <div class="hq-section"><h4>⭐ ${escapeHtml(name)} &amp; Campaign Operations</h4><p>${escapeHtml(benefit)}. Career power recharges every 5 rounds.</p><div class="hq-actions">${powerBtn}${tvBtn}${fundBtn}${editionBtns}</div></div>
      ${attackSection}${trainSection}${promiseSection}${donorSection}`,
    buttons: [{ label: "Close", cls: "btn-ghost" }],
    onMount: (el) => {
      el.querySelectorAll("[data-hq-action]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = Number(btn.dataset.hqAction);
          closeModal();
          actions[idx]?.run();
        });
      });
    },
  });
}

function tripSummary(tile, player) {
  const name = '<strong>'+escapeHtml(tile.fullName)+'</strong>';
  const prop = PROPERTY_MAP[tile.propertyId];
  if (!prop) return name;
  const slot = gameState.ownership[prop.id];
  let note;
  if (slot.ownerId === player.id) note = 'Your office';
  else if (slot.ownerId) {
    const owner = getPlayerById(gameState,slot.ownerId);
    note = escapeHtml(owner.name)+' · '+(slot.mortgaged ? 'mortgaged' : formatMoney(getPropertyRent(gameState,prop.id))+' base charge');
  } else if (!isOpenTo(gameState,player,prop.id)) note = 'Outside your region';
  else {
    const completes = getSetProperties(prop.setId).every(x=>x.id===prop.id || gameState.ownership[x.id].ownerId===player.id);
    note = formatMoney(getPurchasePrice(gameState,player,prop.id))+' · '+forecast(gameState,player,prop)+(completes?' · completes set':'');
  }
  return name+'<small>'+note+'</small>';
}

function chooseTravel(player, sum, move) {
  if(gameState.options.compact) return move(sum);
  const charter=gameState.options.tabletop&&gameState.goldFace==='Charter';
  if(!charter&&(gameState.options.format==="grassroots"||(!player.planTravel&&!player.transport)))return move(sum);
  delete player.planTravel;
  const buttons = [sum, sum - 1, sum + 1,...(charter||player.transport>=2?[sum-2,sum+2]:[]),...(charter?[sum-3,sum+3]:[])].filter(n=>n>0).map(steps => {
    const fork = forkAhead(player, steps);
    const routes = fork ? getRouteOptions(player, fork) : [null];
    const destinations = routes.map(route => {
      const routes = route ? {...player.routes, [fork.id]:route.id} : player.routes;
      return tripSummary(BOARD_TILES[tileAfter({...player,routes},steps)], player);
    });
    const cost = steps === sum||player.transport||charter ? 0 : 50;
    return {label:`<span>${steps} stops · ${cost ? "$50M travel" : "free travel"}</span>${destinations.join("<br>")}`,
      disabled:player.cash < cost, onClick:()=>{
        player.cash -= cost;
        if (cost) addLog(gameState, player.name + " • Charter to move " + steps + " stops (−$50M)");
        // The trip already named where this move ends, so the corner doesn't ask for a route again
        if (gameState.options.tabletop) player.tripPicked = true;
        move(steps);
      }};
  });
  const direct=player.transport===3&&!player.firstLap&&(player.flightReady||0)<=gameState.round;
  if(direct)buttons.push({label:"Direct flight",onClick:()=>showModal({title:"Select a destination",dismissible:false,body:'<p class="flights4">No lap income on direct flights.</p>',wide:true,buttons:BOARD_TILES.flatMap((t,i)=>t.propertyId&&i!==player.position?[{label:tripSummary(t,player),onClick:()=>{
    player.flightReady=gameState.round+5;
    const currentGame=gameState;
    uiState.moving=true;
    renderGame();
    flight(gameState,player,i,()=>{
      if(currentGame!==gameState)return;
      uiState.moving=false;
      player.position=i;
      renderGame();
      move(0);
    });
  }}]:[])})});
  showModal({title:"Plan your trip", body:`You rolled ${sum}. ${charter||player.transport?'Flight adjustments are free.':'Pay $50M for a charter.'} Doubles still count. Prices reflect current conditions.`,dismissible:false,backdropCls:"docked trips",buttons});
}
