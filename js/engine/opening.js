// A gentler opening for Guided play: actions arrive over the first few rounds.
// Bots follow the same schedule, so nobody gets a head start.

const UNLOCK_ROUND = { hq: 2, trade: 2, goals: 3, travel: 3, contests: 4 };

export const GOALS_ROUND = UNLOCK_ROUND.goals;

export function isUnlocked(state, feature) {
  if (state.options?.compact && feature === "travel") return false;
  return !state.options?.gradual || state.round >= UNLOCK_ROUND[feature];
}

export const unlockRound = (feature) => UNLOCK_ROUND[feature];

// One tip for each opening round, naming what just became available
export function getOpeningTip(state) {
  if (!state.options?.gradual || state.phase !== "rolling") return null;
  const text = [
    `Roll, then buy where you land. First to ${state.targetEV} votes wins. Path to ${state.targetEV} shows your best targets.`,
    "New: visit Campaign HQ once a turn for a boost, and trade endorsements with rivals.",
    state.options.compact ? "Check your secret goal for a chance to earn a reward." :
    `New: ${state.options.secretGoals ? "a secret goal to finish for a reward, and " : ""}travel options that shift your roll by one stop for $50M.`,
    "New: contests. Spend cash and approval to fight for a rival's endorsement.",
  ][state.round - 1];
  const id = `opening${state.round}`;
  return text && !state.hintsShown?.[id] ? { id, text: `💡 ${text}` } : null;
}
