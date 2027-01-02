import { votes } from "../data/table.js";
// Real geographic U.S. Electoral College SVG Map (50 states + D.C.)
// Uses Albers USA projection paths with split-color gradients for partially owned states
// and clean right-side clickable pills for compact East Coast jurisdictions.

import { STATES } from "../data/states.js";
import { STATE_PATHS, STATE_LABELS, CALLOUT_STATES } from "../data/uspaths.js";
import { getStateProperties } from "../data/properties.js";
import { getStoryIn } from "../engine/modifiers.js";
import { getPlayerById, getStateControl, getStateOwnershipBreakdown } from "../engine/state.js";

// The page can hold a desktop and a phone map at once. Each needs its own gradient ids, because a
// gradient inside a hidden map paints nothing.
let mapId = 0;

export function renderUSMapSVG(state, interactive = true) {
  mapId++;
  const defs = [];
  const statePaths = [];
  const labels = [];

  for (const [code, d] of Object.entries(STATE_PATHS)) {
    const st = STATES[code];
    if (!st) continue;
    const control = getStateControl(state, code);
    const props = getStateProperties(code);
    const { total, counts } = getStateOwnershipBreakdown(state, code);
    const ownedCount = props.filter((p) => state.ownership[p.id].ownerId !== null).length;

    let fill = "#e6deca";
    let stroke = "#a89c7f";
    let strokeWidth = 1.1;
    let labelFill = "#1e293b";
    let statusLabel = "Unclaimed";

    if (control && control !== "mixed") {
      const p = getPlayerById(state, control);
      fill = p ? p.color : "#334155";
      stroke = "#0f172a";
      strokeWidth = 1.3;
      labelFill = "#ffffff";
      statusLabel = `All ${st.ev} EV won by ${p.name}`;
    } else if (ownedCount > 0) {
      // Build a sharp horizontal split-color linearGradient showing exact share of endorsements!
      const gradId = `sg${mapId}_${code}`;
      const segments = [];
      let cursor = 0;
      const orderedOwners = Object.keys(counts).sort((a, b) => (a === "__none__" ? 1 : b === "__none__" ? -1 : a.localeCompare(b)));
      for (const oid of orderedOwners) {
        const share = (counts[oid] / total) * 100;
        const c = oid === "__none__" ? "#e6deca" : getPlayerById(state, oid)?.color || "#94a3b8";
        segments.push(`<stop offset="${cursor.toFixed(1)}%" stop-color="${c}"/>`);
        cursor += share;
        segments.push(`<stop offset="${cursor.toFixed(1)}%" stop-color="${c}"/>`);
      }
      defs.push(`<linearGradient id="${gradId}" x1="0%" y1="0%" x2="25%" y2="25%" spreadMethod="repeat">${segments.join("")}</linearGradient>`);
      fill = `url(#${gradId})`;
      stroke = "#92400e";
      strokeWidth = 1.6;
      labelFill = "#111827";
      statusLabel = `Contested (${ownedCount}/${props.length})`;
    }

    const viewer=state.players[state.turnIndex];
    const close=total>1 && ownedCount===total-1 && counts[viewer?.id] && (counts[viewer.id]===total-1 || state.options?.swingStates);
    if(close){stroke="#ffb200";strokeWidth=4}
    const story = getStoryIn(state, code);
    const title = `${st.name} (${st.ev} EV) — ${statusLabel}${close?" · One purchase from victory":""} [${ownedCount}/${props.length} props]${story ? `. ${story.icon} ${story.rule}` : ""}`;
    statePaths.push(
      `<path class="us-state-path ${interactive ? "interactive" : ""} ${story ? "in-news" : ""}" data-state="${code}" d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}"><title>${title}</title></path>`
    );

    const pos = STATE_LABELS[code];
    const isCallout = CALLOUT_STATES.some((c) => c.code === code);
    if (pos && !isCallout) {
      labels.push(
        `<g class="us-label" data-label="${code}" pointer-events="none">
          <text x="${pos[0]}" y="${pos[1]-2}" text-anchor="middle" font-size="17" font-weight="800" fill="${labelFill}" stroke="${labelFill === "#ffffff" ? "rgba(0,0,0,0.35)" : "rgba(255,255,255,0.65)"}" stroke-width="2" paint-order="stroke">${code}<tspan class="label-ev" x="${pos[0]}" dy="15" font-size="14" font-weight="700">${state.options?.tabletop && ownedCount ? votes(state,code) : st.ev}</tspan></text>
        </g>`
      );
    }
  }

  // East Coast callout pills so tiny states (RI, DE, DC, MD, CT, NJ, MA, NH, VT) are effortless to read & click
  const callouts = CALLOUT_STATES.map(({ code, x, y }) => {
    const st = STATES[code];
    const control = getStateControl(state, code);
    const props = getStateProperties(code);
    const ownedCount = props.filter((p) => state.ownership[p.id].ownerId !== null).length;
    let fill = "#e6deca";
    let stroke = "#9a8e72";
    let textFill = "#1e293b";
    if (control && control !== "mixed") {
      const p = getPlayerById(state, control);
      fill = p ? p.color : "#334155";
      stroke = "#0f172a";
      textFill = "#ffffff";
    } else if (ownedCount > 0) {
      fill = `url(#sg${mapId}_${code})`;
      stroke = "#92400e";
    }
    return `
      <g class="us-state-callout ${interactive ? "interactive" : ""} ${getStoryIn(state, code) ? "in-news" : ""}" data-state="${code}">
        <rect x="${x}" y="${y}" width="54" height="25" rx="5" fill="${fill}" stroke="${stroke}" stroke-width="1.2"></rect>
        <text x="${x + 27}" y="${y + 18}" text-anchor="middle" font-size="15" font-weight="800" fill="${textFill}" stroke="${textFill === "#ffffff" ? "rgba(0,0,0,0.28)" : "rgba(255,255,255,0.65)"}" stroke-width="1.8" paint-order="stroke">${code}<tspan class="label-ev"> ${state.options?.tabletop && ownedCount ? votes(state,code) : st.ev}</tspan></text>
        <title>${st.name} (${st.ev} EV) — ${ownedCount}/${props.length} props</title>
      </g>
    `;
  }).join("");

  return `
    <svg viewBox="0 0 976 595" class="us-map-svg" role="img" aria-label="Geographic United States Electoral College Map">
      <defs>${defs.join("")}</defs>
      <g>${statePaths.join("")}</g>
      <g>${labels.join("")}</g>
      <g>${callouts}</g>
    </svg>
  `;
}

// Render an Election Night EV race SVG line chart for the Victory modal
export function renderEvChartSVG(state) {
  const history = state.evHistory || [];
  if (history.length < 2) {
    return `<p style="font-size:12.5px;color:var(--muted);text-align:center">Play a few rounds to populate the Election Night EV race chart.</p>`;
  }

  const w = 520;
  const h = 190;
  const padL = 38;
  const padR = 16;
  const padT = 14;
  const padB = 28;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const maxRound = Math.max(2, history[history.length - 1].round);
  const maxY = Math.max(state.targetEV + 20, ...history.flatMap((hPt) => Object.values(hPt.values)));

  const xOf = (r) => padL + ((r - 1) / Math.max(1, maxRound - 1)) * plotW;
  const yOf = (v) => padT + plotH - (v / maxY) * plotH;

  const targetY = yOf(state.targetEV);
  const lines = state.players
    .map((p) => {
      const pts = history.map((pt) => `${xOf(pt.round).toFixed(1)},${yOf(pt.values[p.id] || 0).toFixed(1)}`).join(" ");
      return `<polyline fill="none" stroke="${p.color}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" points="${pts}" />`;
    })
    .join("");

  return `
    <svg viewBox="0 0 ${w} ${h}" class="ev-chart-svg" role="img" aria-label="Electoral Vote race over time">
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="#94a3b8" stroke-width="1" />
      <line x1="${padL}" y1="${padT + plotH}" x2="${w - padR}" y2="${padT + plotH}" stroke="#94a3b8" stroke-width="1" />
      <line x1="${padL}" y1="${targetY.toFixed(1)}" x2="${w - padR}" y2="${targetY.toFixed(1)}" stroke="#c9a227" stroke-width="1.5" stroke-dasharray="5 4" />
      <text x="${w - padR - 2}" y="${(targetY - 4).toFixed(1)}" text-anchor="end" font-size="9.5" font-weight="700" fill="#92400e">Target ${state.targetEV} EV</text>
      <text x="${padL - 5}" y="${(padT + 8).toFixed(1)}" text-anchor="end" font-size="9" fill="#64748b">${maxY}</text>
      <text x="${padL - 5}" y="${(padT + plotH).toFixed(1)}" text-anchor="end" font-size="9" fill="#64748b">0</text>
      <text x="${padL}" y="${h - 8}" font-size="9" fill="#64748b">R1</text>
      <text x="${w - padR}" y="${h - 8}" text-anchor="end" font-size="9" fill="#64748b">R${maxRound}</text>
      ${lines}
    </svg>
  `;
}
