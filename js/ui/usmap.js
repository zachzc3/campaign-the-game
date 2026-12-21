// Clean schematic US Electoral College tile-grid map (51 jurisdictions, every state + DC legible)

import { STATES } from "../data/states.js";
import { getStateProperties } from "../data/properties.js";
import { getPlayerById, getStateControl } from "../engine/state.js";

// [code, col, row] on a 12x8 grid
const US_GRID = [
  ["AK", 0, 0], ["ME", 11, 0],
  ["VT", 10, 1], ["NH", 11, 1],
  ["WA", 1, 2], ["ID", 2, 2], ["MT", 3, 2], ["ND", 4, 2], ["MN", 5, 2], ["WI", 6, 2], ["MI", 8, 2], ["NY", 9, 2], ["MA", 10, 2], ["RI", 11, 2],
  ["OR", 1, 3], ["NV", 2, 3], ["WY", 3, 3], ["SD", 4, 3], ["IA", 5, 3], ["IL", 6, 3], ["IN", 7, 3], ["OH", 8, 3], ["PA", 9, 3], ["NJ", 10, 3], ["CT", 11, 3],
  ["CA", 1, 4], ["UT", 2, 4], ["CO", 3, 4], ["NE", 4, 4], ["MO", 5, 4], ["KY", 6, 4], ["WV", 7, 4], ["VA", 8, 4], ["MD", 9, 4], ["DE", 10, 4],
  ["AZ", 2, 5], ["NM", 3, 5], ["KS", 4, 5], ["AR", 5, 5], ["TN", 6, 5], ["NC", 7, 5], ["SC", 8, 5], ["DC", 9, 5],
  ["OK", 4, 6], ["LA", 5, 6], ["MS", 6, 6], ["AL", 7, 6], ["GA", 8, 6],
  ["HI", 0, 7], ["TX", 4, 7], ["FL", 9, 7],
];

export function renderUSMapSVG(state, interactive = true) {
  const cell = 44;
  const gap = 3;
  const width = 12 * (cell + gap) + gap;
  const height = 8 * (cell + gap) + gap;

  const rects = US_GRID.map(([code, col, row]) => {
    const st = STATES[code];
    const x = gap + col * (cell + gap);
    const y = gap + row * (cell + gap);
    const control = getStateControl(state, code);
    const props = getStateProperties(code);
    const ownedCount = props.filter((p) => state.ownership[p.id].ownerId !== null).length;

    let fill = "#e9e2d0";
    let stroke = "#c2b69a";
    let textFill = "#1e293b";
    let statusLabel = "Unclaimed";

    if (control && control !== "mixed") {
      const p = getPlayerById(state, control);
      fill = p ? p.color : "#334155";
      stroke = "#0f172a";
      textFill = "#ffffff";
      statusLabel = `Won by ${p.name}`;
    } else if (control === "mixed" || ownedCount > 0) {
      fill = "#d6ccae";
      stroke = "#b45309";
      statusLabel = `Contested (${ownedCount}/${props.length})`;
    }

    const title = `${st.name} (${st.ev} EV) — ${statusLabel} [${ownedCount}/${props.length} props]`;
    return `
      <g class="us-state ${interactive ? "interactive" : ""}" data-state="${code}">
        <rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="6" ry="6" fill="${fill}" stroke="${stroke}" stroke-width="${control === "mixed" || (ownedCount > 0 && !control) ? 2 : 1.2}"></rect>
        <text x="${x + cell / 2}" y="${y + 18}" text-anchor="middle" font-size="11" font-weight="800" fill="${textFill}">${code}</text>
        <text x="${x + cell / 2}" y="${y + 34}" text-anchor="middle" font-size="11" font-weight="600" fill="${textFill}" opacity="0.92">${st.ev}</text>
        <title>${title}</title>
      </g>
    `;
  }).join("");

  return `
    <svg viewBox="0 0 ${width} ${height}" class="us-map-svg" role="img" aria-label="United States Electoral College Map">
      ${rects}
    </svg>
  `;
}
