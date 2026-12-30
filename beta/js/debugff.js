// TEMPORARY test-page helper: ?ff=29 fast-forwards a resumed game with bot moves for everyone.
// ?last=you leaves the human in last place. Remove after the Super Tuesday check.
import * as S from "./engine/state.js";
import * as R from "./engine/rules.js";
import * as AI from "./engine/ai.js";
import * as T from "./engine/table.js";
import * as C from "./engine/contest.js";
import * as AU from "./engine/auction.js";

export function fastForward(s) {
  const q = new URLSearchParams(location.search);
  const target = Number(q.get("ff"));
  if (!target || s.phase === "ended") return false;
  const human = s.players.find((p) => !p.isAI);
  const wasAI = new Map(s.players.map((p) => [p.id, p.isAI]));
  for (const p of s.players) p.isAI = true;
  for (let t = 0; t < 3000 && s.phase !== "ended"; t++) {
    const p = S.getCurrentPlayer(s);
    if (s.round >= target && p.id === human?.id) break;
    if (p.inJail) { p.inJail = false; p.jailTurns = 0; }
    s.phase = "rolling";
    let n = R.rollMove(s).sum;
    T.campaignDie(s, p);
    n = T.botMove(s, p, n);
    R.movePlayerBy(s, p, n);
    const l = R.resolveLanding(s, p) || {};
    if (l.kind === "buy_property" && AI.aiShouldBuyProperty(s, p, l.propertyId)) R.buyProperty(s, p.id, l.propertyId, S.getPurchasePrice(s, p, l.propertyId));
    else if (l.kind === "buy_property" && AU.hasEligibleRivals(s, l.propertyId, p.id)) {
      const r = AU.finishBotBidding(s, l.propertyId, AU.getOpeningPrice(l.propertyId), null, p.id);
      if (r.leaderId) R.awardAuction(s, r.leaderId, l.propertyId, r.price);
    } else if (l.kind === "pay_rent") { const o = S.getPlayerById(s, l.ownerId), pay = Math.min(p.cash, l.rent); p.cash -= pay; o.cash += pay; }
    else if (l.kind === "audit") p.cash = Math.max(0, p.cash - l.fee);
    if (s.phase !== "ended") { s.phase = "rolling"; AI.aiDoPostMoveActions(s, p); const cid = AI.aiChooseContest(s, p); if (cid) C.contestProperty(s, p.id, cid); }
    S.checkVictory(s);
    if (s.phase !== "ended") R.advanceTurn(s);
  }
  for (const p of s.players) p.isAI = wasAI.get(p.id);
  if (human && q.get("last") === "you") {
    // Hand the human's endorsements back to the bank until they trail everyone
    const ev = (p) => S.calculatePlayerEV(s, p.id).ev;
    const others = s.players.filter((p) => p !== human);
    for (const slot of Object.values(s.ownership)) {
      if (Math.min(...others.map(ev)) > ev(human)) break;
      if (slot.ownerId === human.id) Object.assign(slot, { ownerId: null, centers: 0, hasHQ: false });
    }
  }
  s.phase = "rolling";
  s.rolledThisTurn = false;
  s.pendingEvent = null;
  return true;
}
