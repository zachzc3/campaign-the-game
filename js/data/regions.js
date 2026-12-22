// The four home regions, and the mid-sized states a candidate can draw as home

import { STATES } from "./states.js";

export const REGIONS = {
  northeast: { name: "Northeast", states: ["CT", "MA", "ME", "NH", "NJ", "NY", "PA", "RI", "VT"] },
  south: { name: "South", states: ["AL", "AR", "DC", "DE", "FL", "GA", "KY", "LA", "MD", "MS", "NC", "OK", "SC", "TN", "TX", "VA", "WV"] },
  midwest: { name: "Midwest", states: ["IA", "IL", "IN", "KS", "MI", "MN", "MO", "ND", "NE", "OH", "SD", "WI"] },
  west: { name: "West", states: ["AK", "AZ", "CA", "CO", "HI", "ID", "MT", "NM", "NV", "OR", "UT", "WA", "WY"] },
};

export const REGION_OF = Object.fromEntries(
  Object.entries(REGIONS).flatMap(([id, region]) => region.states.map((code) => [code, id]))
);

const HOME_MIN_EV = 7;
const HOME_MAX_EV = 12;

// States worth 7 to 12 EV, so nobody starts far ahead or behind
export function getHomeStatePool(regionId) {
  return REGIONS[regionId].states.filter((code) => STATES[code].ev >= HOME_MIN_EV && STATES[code].ev <= HOME_MAX_EV);
}
