// Headlines that change the rules in part of the country for a few rounds.
// `states` is a fixed list, or "region" to strike a random region ({area} becomes its name).
// `needs` skips a story when its rule is turned off, or when there's nothing left for it to affect.
//
// Effects: fee, price and contestCost multiply. attack and defense add to contest rolls.
// frozen blocks contests. lapCash pays per state won. leadBonus multiplies the region bonus.

export const NEWS_STORIES = [
  {
    id: "hurricane",
    icon: "🌀",
    headline: "Hurricane Slams the Gulf Coast",
    rule: "Contests cost half as much there.",
    states: ["TX", "LA", "MS", "AL", "FL"],
    needs: "contests",
    effect: { contestCost: 0.5 },
  },
  {
    id: "closings",
    icon: "🏭",
    headline: "Plant Closings Rattle the Rust Belt",
    rule: "Contests cost half as much there.",
    states: ["PA", "OH", "MI", "IN", "WI"],
    needs: "contests",
    effect: { contestCost: 0.5 },
  },
  {
    id: "factories",
    icon: "🔧",
    headline: "Factory Boom Lifts the Midwest",
    rule: "Campaign fees are doubled there.",
    states: ["IA", "IL", "IN", "KS", "MI", "MN", "MO", "ND", "NE", "OH", "SD", "WI"],
    effect: { fee: 2 },
  },
  {
    id: "tourism",
    icon: "🏖️",
    headline: "Tourists Pack the Hot Spots",
    rule: "Campaign fees are doubled there.",
    states: ["FL", "HI", "CA", "NV", "NY"],
    effect: { fee: 2 },
  },
  {
    id: "wildfires",
    icon: "🔥",
    headline: "Wildfires Halt Campaigning Out West",
    rule: "Nobody pays campaign fees there.",
    states: ["AZ", "CA", "CO", "ID", "MT", "NM", "NV", "OR", "UT", "WA", "WY"],
    effect: { fee: 0 },
  },
  {
    id: "blizzard",
    icon: "❄️",
    headline: "Blizzard Buries the Northeast",
    rule: "Nobody can contest endorsements there.",
    states: ["CT", "MA", "ME", "NH", "NJ", "NY", "PA", "RI", "VT"],
    needs: "contests",
    effect: { frozen: true },
  },
  {
    id: "oil",
    icon: "🛢️",
    headline: "Oil Prices Soar",
    rule: "Pass FEC Quarter to collect $30M for each of these states you've won.",
    states: ["TX", "OK", "LA", "NM", "ND", "WY", "AK"],
    effect: { lapCash: 30 },
  },
  {
    id: "harvest",
    icon: "🌾",
    headline: "Record Harvest in Farm Country",
    rule: "Pass FEC Quarter to collect $30M for each of these states you've won.",
    states: ["IA", "NE", "KS", "SD", "ND", "MN", "MO"],
    effect: { lapCash: 30 },
  },
  {
    id: "housing",
    icon: "🏚️",
    headline: "Housing Slump Hits the Sun Belt",
    rule: "Open endorsements are half price there.",
    states: ["AZ", "NV", "FL", "GA", "NC", "SC", "TX"],
    needs: "openings",
    effect: { price: 0.5 },
  },
  {
    id: "scandal",
    icon: "🕵️",
    headline: "Scandal Rocks the {area}",
    rule: "Attackers get +2 on contest rolls there.",
    states: "region",
    needs: "contests",
    effect: { attack: 2 },
  },
  {
    id: "loyalty",
    icon: "📣",
    headline: "Huge Rallies Sweep the {area}",
    rule: "Defenders get +2 on contest rolls there.",
    states: "region",
    needs: "contests",
    effect: { defense: 2 },
  },
  {
    id: "spotlight",
    icon: "🔦",
    headline: "All Eyes on the {area}",
    rule: "Leading that region pays triple when you pass FEC Quarter.",
    states: "region",
    needs: "regionBonus",
    effect: { leadBonus: 3 },
  },
];

export const NEWS_MAP = Object.fromEntries(NEWS_STORIES.map((s) => [s.id, s]));
