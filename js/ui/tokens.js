// Board pieces, drawn as molded figures standing on round bases
const OUTLINE = "#0d1426";

// g: solid shapes, l: carved lines, d: dark inlays, w: highlights
const SHAPES = [
  { // Eagle
    g: ["M24 21C18 9 11 4 2 5C4 9 4 11 8 13C6 15 8 18 12 18C11 21 14 23 17 23L21 35H27L31 23C34 23 37 21 36 18C40 18 42 15 40 13C44 11 44 9 46 5C37 4 30 9 24 21Z", "M24 14C31 17 30 29 27 38L30 46H18L21 38C18 29 17 17 24 14Z", "M19 12C19 6 27 4 30 9L35 12C35 15 33 16 31 15C29 19 19 19 19 12Z"],
    l: "M22 25q2 2 4 0M21 30q3 2 6 0M9 9l7 8M39 9l-7 8", d: "M27 9.500a1.3 1.3 0 1 0 .1 0Z", w: "M6 7C12 7 17 11 20 17" },
  { // Fox
    g: ["M32 45C44 46 48 34 42 23C40 31 36 33 31 36Z", "M17 24C13 32 12 40 13 46H35C36 40 35 32 31 24Z", "M12 3L20 10H28L36 3L37 17L24 29L11 17Z"],
    l: "M24 33V45M19 40V45M29 40V45M43 28l-5 5", d: "M17 15l4 2-3 1ZM31 15l-4 2 3 1ZM22 25h4l-2 3Z", w: "M14 8L15 16L20 21" },
  { // Bison
    g: ["M4 30C2 19 9 9 19 10C26 11 28 17 35 18C43 19 46 25 45 33L44 46H38L37 37H27L26 46H19L18 38C16 43 12 45 9 43C5 41 5 35 4 30Z", "M11 20C5 20 3 15 5 10C7 14 10 14 14 16Z"],
    l: "M20 14C25 20 25 30 20 36M14 27C16 31 15 35 12 38M44 24C47 27 46 31 46 34", d: "M10 25a1.4 1.4 0 1 0 .1 0Z", w: "M12 14C16 11 21 12 25 16" },
  { // Bear
    g: ["M3 28C3 23 7 20 10 19C10 14 15 13 17 17C25 12 37 14 42 21C46 27 45 37 44 46H36L35 38H25L24 46H16L15 36C10 37 3 34 3 28Z"],
    l: "M17 20C20 24 20 30 17 35M36 24C40 28 40 34 36 38", d: "M10 24a1.4 1.4 0 1 0 .1 0ZM3 27l4-.5-3 3.500Z", w: "M20 18C27 15 35 16 40 22" },
  { // Rocket
    g: ["M16 23L7 36V45L18 37ZM32 23L41 36V45L30 37Z", "M19 35H29L32 46H16Z", "M24 1C34 10 35 23 32 37H16C13 23 14 10 24 1Z"],
    l: "M16.5 30H31.500M18 11H30", d: "M24 16a4 4 0 1 0 .1 0Z", w: "M20 9C17 15 17 24 18 32" },
  { // Liberty
    g: ["M29 25L35 11L39 13L34 29Z", "M33 10H42L40 15H35Z", "M37.5 1C43 6 41 10 37.5 10S32 6 37.5 1Z", "M17 46L18 25Q24 20 30 25L34 46Z", "M15 26L21 27L19 36L13 34Z", "M19 17a5 5.5 0 1 0 10 0a5 5.5 0 1 0-10 0Z", "M18 14L13 9L19 10L19 4L23 9L26 3L27.5 9L32 6L30 14Z"],
    l: "M22 27L20 45M26 27L29 45M24 31V45", d: "", w: "M20 27L19 38" },
  { // Top hat
    g: ["M4 38C4 33 13 32 24 32S44 33 44 38S35 46 24 46S4 43 4 38Z", "M12 7L15 36Q24 40 33 36L36 7Z", "M12 7C12 3 36 3 36 7S12 11 12 7Z"],
    l: "", d: "M14 27Q24 31 34 27L33.3 34Q24 38 14.7 34Z", w: "M17 13L18.5 25" },
  { // Train
    g: ["M7 33L0 44H10Z", "M9 21V12H6V6H19V12H16V21Z", "M5 20H31V38H5Z", "M28 10H45V38H28Z", "M25 5H48V11H25Z", "M20 20C20 14 27 14 27 20Z"],
    l: "M12 20V33M20 20V33M5 33H45", d: "M32 15H41V23H32Z", w: "M8 23H28", wheels: [[13, 40, 5.5], [25, 40, 5.5], [38, 40, 5.5]] },
  { // Capitol
    g: ["M22.5 11V5L24 0L25.5 5V11Z", "M12 26C12 7 36 7 36 26Z", "M9 25H39V31H9Z", "M3 31H45V46H3Z"],
    l: "M18 24C18 17 20 13 22 11M30 24C30 17 28 13 26 11M24 11V24", d: "M8 34.500H11V43H8ZM15 34.500H18V43H15ZM30 34.500H33V43H30ZM37 34.500H40V43H37ZM21.5 36H26.500V46H21.500Z", w: "M15 23C16 17 18 14 21 12" },
  { // Megaphone
    g: ["M15 29L19 46H29L23 28Z", "M3 18H11V31H3Z", "M10 18L37 4V42L10 31Z", "M37 3C43 3 45 13 45 23S43 43 37 43S31 33 31 23S33 3 37 3Z"],
    l: "M17 15V33", d: "M37.5 9C41 9 42 16 42 23S41 37 37.5 37S34 30 34 23S34.5 9 37.5 9Z", w: "M13 20L30 11" },
  { // Campaign bus
    g: ["M2 15Q2 9 8 9H41Q46 9 46 15V39H2Z"],
    l: "M2 30H46M9 9V6H38V9", d: "M6 14H14V23H6ZM17 14H25V23H17ZM28 14H36V23H28ZM39 14H46V26H39Z", w: "M7 11.500H40", wheels: [[13, 40, 6], [35, 40, 6]] },
  { // Boot
    g: ["M13 5Q18 9 23 6Q28 9 33 5L31 24C32 29 44 29 45 38V42H28L24 39L23 46H13L16 27Z"],
    l: "M15 11Q23 15 32 11M20 16Q23 20 20 25M27 16Q24 20 27 25M26 38C32 36 40 37 45 39", d: "", w: "M17 13L18.5 25" },
];

const mix = (hex, to, amount) =>
  "#" + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - amount) + to * amount).toString(16).padStart(2, "0")).join("");

let uid = 0;
export function token(piece, color = "#9aa3b2") {
  const shape = SHAPES[piece] || SHAPES[0];
  const id = `tk${++uid}`;
  const [light, mid, dark, deep] = [mix(color, 255, 0.62), mix(color, 255, 0.16), mix(color, 0, 0.3), mix(color, 0, 0.55)];
  const edge = `stroke="${OUTLINE}" stroke-width="1.5" stroke-linejoin="round"`;
  const wheels = (shape.wheels || []).map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${dark}" ${edge}/><circle cx="${x}" cy="${y}" r="${r * 0.36}" fill="${light}"/>`).join("");
  return `<svg class="piece-token" viewBox="-1 -2 50 62" aria-hidden="true">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2=".7"><stop offset="0" stop-color="${light}"/><stop offset=".42" stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
    <linearGradient id="${id}b" x1="0" x2="1"><stop offset="0" stop-color="${mid}"/><stop offset=".28" stop-color="${light}"/><stop offset=".6" stop-color="${dark}"/><stop offset="1" stop-color="${deep}"/></linearGradient></defs>
    <path d="M4 47V52C4 61 44 61 44 52V47Z" fill="url(#${id}b)" ${edge}/><ellipse cx="24" cy="47" rx="20" ry="6.5" fill="${mid}" ${edge}/><ellipse cx="24" cy="46.6" rx="15.5" ry="4.3" fill="${dark}"/>
    ${shape.g.map((d) => `<path d="${d}" fill="url(#${id})" ${edge}/>`).join("")}${wheels}
    <path d="${shape.l}" fill="none" stroke="${deep}" stroke-width="1.3" stroke-linecap="round"/>${shape.d ? `<path d="${shape.d}" fill="${deep}"/>` : ""}
    <path d="${shape.w}" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="1.7" stroke-linecap="round"/></svg>`;
}
