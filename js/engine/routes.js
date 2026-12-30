
// Moving around the forked board (pure, no logging)

import { BOARD_TILES, FORKS } from "../data/board.js";

const FORK_AT = Object.fromEntries(FORKS.map((f) => [f.at, f]));
const ROUTE_EXIT = Object.fromEntries(FORKS.flatMap((f) => f.routes.map((r) => [r.start + r.length - 1, f.exit])));

// Routes a player may take at a fork. The first lap must go through the home region.
export function getRouteOptions(player, fork) {
  const homeRoute = player.firstLap && fork.routes.find((r) => r.region === player.homeRegion);
  return homeRoute ? [homeRoute] : fork.routes;
}

export function nextTile(player, index) {
  if(player.direction)return (index+player.direction+BOARD_TILES.length)%BOARD_TILES.length;
  const fork = FORK_AT[index];
  if (fork) {
    const options = getRouteOptions(player, fork);
    return (options.find((r) => r.id === player.routes?.[fork.id]) || options[0]).start;
  }
  return ROUTE_EXIT[index] ?? (index + 1) % BOARD_TILES.length;
}

export function tileAfter(player, steps) {
  let index = player.position;
  for (let i = 0; i < steps; i++) index = nextTile(player, index);
  return index;
}

// The fork this roll would travel through, or null. No roll is long enough to reach two.
export function forkAhead(player, steps) {
  if(player.direction)return null;
  let index = player.position;
  for (let i = 0; i < steps; i++) {
    if (FORK_AT[index]) return FORK_AT[index];
    index = nextTile(player, index);
  }
  return null;
}

export function landingOnRoute(player, steps, fork, routeId) {
  return tileAfter({ ...player, routes: { ...player.routes, [fork.id]: routeId } }, steps);
}

// Would travelling forward to this space take the player past home?
export function passesHome(player, target) {
  let index = player.position;
  do {
    index = nextTile(player, index);
    if (index === player.homeIndex) return true;
  } while (index !== target);
  return false;
}

// Spaces forward until this player circles back to their home state during the first lap
export function stopsUntilHome(player) {
  if (!player?.firstLap || player.homeIndex === null || player.homeIndex === undefined) return 0;
  let index = player.position;
  for (let steps = 1; steps <= BOARD_TILES.length; steps++) {
    index = nextTile(player, index);
    if (index === player.homeIndex) return steps;
  }
  return 0;
}

// Next N tile indices along the player's current route (for compact trail strips)
export function upcomingTiles(player, count = 6) {
  const out = [];
  let index = player.position;
  for (let i = 0; i < count; i++) {
    index = nextTile(player, index);
    out.push(index);
  }
  return out;
}
