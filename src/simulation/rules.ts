import type { Agent, Config, Vec } from './types';
export function canTag(
  seeker: Agent,
  hider: Agent,
  config: Config,
  lineOfSight: (a: Vec, b: Vec) => boolean,
) {
  return (
    seeker.team === 'seeker' &&
    hider.team === 'hider' &&
    hider.state !== 'captured' &&
    Math.hypot(
      seeker.position.x - hider.position.x,
      seeker.position.y - hider.position.y,
      seeker.position.z - hider.position.z,
    ) <= config.tagDistance &&
    lineOfSight(seeker.position, hider.position)
  );
}
