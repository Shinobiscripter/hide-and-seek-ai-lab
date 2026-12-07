import { DT, Simulation } from './engine';
export class FixedClock {
  accumulator = 0;
  busy = false;
  droppedSeconds = 0;
  async advance(delta: number, sim: Simulation, running: boolean, speed: number) {
    if (!running) {
      this.accumulator = 0;
      return;
    }
    if (this.busy) return;
    this.busy = true;
    try {
      const incoming = Math.min(delta, 0.25) * speed;
      this.droppedSeconds += Math.max(0, delta - 0.25) * speed;
      this.accumulator += incoming;
      let steps = 0;
      while (
        this.accumulator + 1e-9 >= DT &&
        steps < 16 &&
        !sim.disposed &&
        sim.phase !== 'ended'
      ) {
        await sim.step();
        this.accumulator -= DT;
        steps++;
      }
      if (this.accumulator > DT * 32) {
        this.droppedSeconds += this.accumulator - DT * 32;
        this.accumulator = DT * 32;
      }
    } finally {
      this.busy = false;
    }
  }
}
