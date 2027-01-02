import { face, faceOf } from "./figures.js";
import { REGION_OF, REGIONS } from "../data/regions.js";
// Election Night broadcast: states are called one by one before the results screen

import { STATES } from "../data/states.js";
import { planElectionNight } from "../engine/electionnight.js";
import { getPlayerById } from "../engine/state.js";
import { applause, playCall, playSuspense, playVictory } from "./audio.js";
import { escapeHtml } from "./render.js";
import { renderUSMapSVG } from "./usmap.js";

export function runElectionNight(state, root, onDone) {
  const { calls, decisiveIndex, clinched, uncalled } = planElectionNight(state);
  const winner = getPlayerById(state, state.winnerId);
  const race=escapeHtml(state.summary?.title||'Election Night');
  const recount=state.summary?.margin<=5;

  const totals = Object.fromEntries(state.players.map((p) => [p.id, 0]));
  const pace = state.options?.speed === "fast" ? 0.5 : 1;
  const baseDelay = Math.min(600, Math.max(220, 16000 / Math.max(1, calls.length)));

  // Draw the map with every state blank, then color states in as they are called
  const blank = { ...state, ownership: Object.fromEntries(Object.keys(state.ownership).map((id) => [id, { ownerId: null }])) };

  root.innerHTML = `
    <div class="en-backdrop" role="dialog" aria-modal="true" aria-label="Election Night results">
      <div class="en-stage">
        <div class="en-top">
          <div class="en-live"><span></span>LIVE</div>
          <h2>${race}</h2>
          <button class="btn btn-sm en-skip" type="button">Skip →</button>
        </div>
        <div class="en-headline">The polls are closed. Results are coming in…</div>
        <div class="en-map">${renderUSMapSVG(blank, false)}</div>
        <div class="en-cards">
          ${state.players
            .filter((p) => !p.out)
            .map(
              (p) => `
            <div class="en-card" data-en-player="${p.id}" style="--p-color:${p.color}">
              <div class="en-name">${face(faceOf(p), p.color, 30)} ${escapeHtml(p.name)}</div>
              <div class="en-ev"><strong>0</strong> EV</div>
              <div class="en-bar"><span></span></div>
            </div>`
            )
            .join("")}
        </div>
        <div class="en-foot"></div>
      </div>
    </div>`;

  const stage = root.querySelector(".en-stage");
  const headline = stage.querySelector(".en-headline");
  const foot = stage.querySelector(".en-foot");
  const button = stage.querySelector(".en-skip");
  let timer = null;
  let finished = false;
  button.focus();

  const setHeadline = (html, cls = "") => {
    headline.className = `en-headline ${cls}`;
    headline.innerHTML = html;
  };
  const shapes = (code) => stage.querySelectorAll(`.us-state-path[data-state="${code}"], .us-state-callout[data-state="${code}"] rect`);
  const after = (ms, fn) => {
    timer = setTimeout(() => {
      if (stage.isConnected) fn();
    }, ms * pace);
  };

  const updateTotals = () => {
    const best = Math.max(...Object.values(totals));
    for (const p of state.players) {
      const card = stage.querySelector(`[data-en-player="${p.id}"]`);
      if (!card) continue;
      card.querySelector(".en-ev strong").textContent = totals[p.id];
      card.querySelector(".en-bar span").style.width = `${Math.min(100, (totals[p.id] / state.targetEV) * 100)}%`;
      card.classList.toggle("leading", best > 0 && totals[p.id] === best);
    }
    const left = calls.reduce((sum, c) => sum + c.ev, 0) - Object.values(totals).reduce((a, b) => a + b, 0);
    foot.textContent = left > 0 ? `${left} Electoral Votes still to be called` : "";
  };

  const colorState = (call) => {
    const p = getPlayerById(state, call.playerId);
    shapes(call.code).forEach((el) => {
      el.classList.remove("en-flashing");
      el.setAttribute("fill", p.color);
      el.setAttribute("stroke", "#0f172a");
    });
    stage.querySelectorAll(`[data-label="${call.code}"] text, .us-state-callout[data-state="${call.code}"] text`).forEach((el) => {
      el.setAttribute("fill", "#ffffff");
      el.setAttribute("stroke", "rgba(0,0,0,0.35)");
    });
    totals[call.playerId] += call.ev;
  };

  const announceCall = (call) => {
    const p = getPlayerById(state, call.playerId);
    setHeadline(`${REGIONS[REGION_OF[call.code]].name} · ${escapeHtml(STATES[call.code].name)} goes to <strong style="color:${p.colorLight}">${escapeHtml(p.name)}</strong> (+${call.ev})`);
  };

  const projectWinner = () => {
    setHeadline(`🏆 Projected winner: <strong>${escapeHtml(winner.name)}</strong>`, "winner");
    stage.querySelector(`[data-en-player="${winner.id}"]`).classList.add("winner");
    playVictory();
  };

  const finish = () => {
    if (finished) return;
    finished = true;
    applause();
    clearTimeout(timer);
    updateTotals();
    if (clinched) setHeadline(`🏆 <strong>${escapeHtml(winner.name)}</strong> ${winner.name === "You" ? "win" : "wins"} the election!`, "winner");
    else {
      const rival = state.players.find((p) => p.id !== winner.id && totals[p.id] === totals[winner.id]);
      const how = rival && rival.approval !== winner.approval ? "public approval" : "campaign cash";
      setHeadline(`⚖️ A tie at ${totals[winner.id]}! <strong>${escapeHtml(winner.name)}</strong> ${winner.name === "You" ? "win" : "wins"} on ${how}`, "winner");
      playVictory();
    }
    stage.querySelector(`[data-en-player="${winner.id}"]`).classList.add("winner");
    foot.textContent = uncalled.length ? `${uncalled.length} state${uncalled.length > 1 ? "s" : ""} went to no one` : "";
    if(!matchMedia("(prefers-reduced-motion: reduce)").matches){
      for(let i=0;i<55;i++){
        const chip=document.createElement("i");
        chip.className="confetti4";
        chip.style.cssText=`left:${i*37%98}%;background:${[winner.color,"#edbe59","white"][i%3]};animation-delay:${(i%9)*.09}s`;
        stage.append(chip);
      }
    }
    button.textContent = "See Full Results →";
    button.classList.add("btn-primary");
  };

  const step = (i) => {
    if (i >= calls.length) return finish();
    const call = calls[i];
    if (i === decisiveIndex) {
      setHeadline(`${recount?'Recount in progress':'Too close to call'} · <strong>${escapeHtml(STATES[call.code].name)}</strong> (${call.ev} EV)`, "suspense");
      shapes(call.code).forEach((el) => el.classList.add("en-flashing"));
      playSuspense();
      return after(3400, () => {
        colorState(call);
        updateTotals();
        if (clinched) projectWinner();
        else announceCall(call);
        after(2200, () => step(i + 1));
      });
    }
    colorState(call);
    updateTotals();
    if (i < decisiveIndex) announceCall(call); // afterwards the winner stays in the headline
    playCall();
    const nearDecision = i < decisiveIndex && decisiveIndex - i <= 4;
    after(nearDecision ? 1000 : i > decisiveIndex ? 220 : baseDelay, () => step(i + 1));
  };

  button.addEventListener("click", () => {
    if (finished) return onDone();
    clearTimeout(timer);
    const alreadyCalled = Object.values(totals).reduce((a, b) => a + b, 0);
    let seen = 0;
    for (const call of calls) {
      seen += call.ev;
      if (seen > alreadyCalled) colorState(call);
    }
    finish();
  });

  updateTotals();
  function countdown(n){
    if(!n)return step(0);
    setHeadline("Polls close in "+n);
    after(700,()=>countdown(n-1));
  }
  if(state.endReason==="election_day"&&state.options.speed!=="instant")countdown(3);
  else after(800,()=>step(0));
}
