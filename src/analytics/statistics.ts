import type { RoundResult } from '../simulation/types';
export function statistics(rounds: RoundResult[]) {
  const total = rounds.length;
  return {
    total,
    hiderWins: rounds.filter((r) => r.winner === 'hider').length,
    seekerWins: rounds.filter((r) => r.winner === 'seeker').length,
    averageSurvival: total ? rounds.reduce((s, r) => s + r.survival, 0) / total : 0,
    tagsPerRound: total ? rounds.reduce((s, r) => s + r.tags, 0) / total : 0,
    interactions: rounds.reduce((s, r) => s + r.interactions, 0),
    travel: rounds.reduce((s, r) => s + r.travel, 0),
  };
}
