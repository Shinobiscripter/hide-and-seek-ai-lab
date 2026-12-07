import { useLab } from '../state/store';
import { statistics } from '../analytics/statistics';
export function Statistics() {
  const s = useLab(),
    stats = statistics(s.rounds);
  return (
    <div className="statistics">
      <div className="stat intro">
        <span>EXPERIMENT DATA</span>
        <small>Completed rounds</small>
      </div>
      <div className="stat">
        <strong>{stats.total}</strong>
        <span>Rounds</span>
      </div>
      <div className="stat">
        <strong>
          <b className="blue">{stats.hiderWins}</b>
          <i>/</i>
          <b className="red">{stats.seekerWins}</b>
        </strong>
        <span>Hider / seeker wins</span>
      </div>
      <div className="stat">
        <strong>
          {stats.averageSurvival.toFixed(1)}
          <small>s</small>
        </strong>
        <span>Avg. survival</span>
      </div>
      <div className="stat">
        <strong>{stats.tagsPerRound.toFixed(1)}</strong>
        <span>Tags / round</span>
      </div>
      <div className="stat">
        <strong>{s.sim?.interactions ?? 0}</strong>
        <span>Round interactions</span>
      </div>
      <div className="stat">
        <strong>
          {(s.sim?.agents.reduce((v, a) => v + a.travel, 0) ?? 0).toFixed(0)}
          <small>m</small>
        </strong>
        <span>Round travel</span>
      </div>
    </div>
  );
}
