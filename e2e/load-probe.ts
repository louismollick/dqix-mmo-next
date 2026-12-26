import type { Ghost } from "../packages/wire/src/ghost.ts";
import type { Socket } from "../server/src/main.ts";

const initial = {
  checkpoints: 0,
  quickSaves: 0,
  pictures: 0,
  backpressure: 0,
  motions: 0,
  fallbacks: 0,
  missingArt: 0,
  ghosts: 0,
  minGhosts: Infinity,
  maxGhosts: 0,
  animated: 0,
};

type Frame = { hero: string; frame: number };

// Use the successful outer transaction return, including a common timestamp
// for all seats in a Visit. Don't count warmup or the initial drain as a gap.
export class Commits {
  readonly players = new Map<string, { frame: number; last: number; gaps: number[]; count: number }>();
  readonly rates: number[] = [];

  constructor(start: Frame[]) {
    for (const { hero, frame } of start) this.players.set(hero, { frame, last: -1, gaps: [], count: 0 });
  }

  closeWindows(ms: number) {
    while (ms >= (this.rates.length + 1) * 1000) {
      let min = Infinity;
      for (const player of this.players.values()) {
        min = Math.min(min, player.count);
        player.count = 0;
      }
      this.rates.push(min);
    }
  }

  record(ms: number, games: Frame[]) {
    this.closeWindows(ms);
    for (const { hero, frame } of games) {
      const player = this.players.get(hero);
      if (!player || player.frame + 1 !== frame) throw Error("Unexpected commit sequence");
      if (player.last >= 0) player.gaps.push(ms - player.last);
      player.last = ms;
      player.frame = frame;
      player.count++;
    }
  }
}

const phases = [
  "advance",
  "simulation",
  "checkpoint",
  "quickSave",
  "roster",
  "visibility",
  "drawing",
  "encode",
  "send",
] as const;
type Phase = (typeof phases)[number];

// Sample total elapsed time per active tick. Advance includes simulation,
// storage and commits. Never add nested timings to process CPU.
export class Timings {
  readonly samples = new Map(phases.map((name) => [name, { calls: 0, ms: 0, ticks: [] as number[] }]));
  add(name: Phase, start: number) {
    const elapsed = performance.now() - start;
    const sample = this.samples.get(name);
    if (!sample) throw Error("Unknown profile phase");
    sample.ms += elapsed;
    sample.calls++;
  }
  finishTick() {
    for (const sample of this.samples.values()) {
      if (sample.ms) sample.ticks.push(sample.ms);
      sample.ms = 0;
    }
  }
}

// Only the disposable server copy imports this. Keep its normal timer running
// during setup and byte-count barriers, without advancing any simulation.
export const probe = {
  phases: new Map<string, number>(),
  phase(hero: string) {
    const value = this.phases.get(hero);
    if (value === undefined) throw Error("Unseeded benchmark Hero");
    return value;
  },
  ...initial,
  timings: new Timings(),
  snapshots: new Map<string, number>(),
  exports: new Map<string, number>(),
  checkpoint(hero: string) {
    this.checkpoints++;
    this.snapshots.set(hero, (this.snapshots.get(hero) ?? 0) + 1);
  },
  quickSave(hero: string) {
    this.quickSaves++;
    this.exports.set(hero, (this.exports.get(hero) ?? 0) + 1);
  },
  checkSaves(heroes: readonly string[], ticks: number, town: boolean) {
    const cycles = Math.floor(ticks / 3600);
    for (const hero of heroes) {
      if ((this.snapshots.get(hero) ?? 0) < cycles) throw Error("Missing periodic checkpoint");
      if (town && (this.exports.get(hero) ?? 0) < cycles) throw Error("Missing periodic Quick Save");
    }
  },
  sampled: new Map<string, number>(),
  received: new Map<string, number>(),
  tick(_peers: ReadonlyMap<string, Socket>, _advance: () => void) {},
  committed(_games: Frame[], _now: number) {},
  reset() {
    Object.assign(this, initial);
    this.timings = new Timings();
    this.snapshots.clear();
    this.exports.clear();
  },
  picture(hero: string, ghosts: readonly Ghost[]) {
    this.pictures++;
    this.ghosts += ghosts.length;
    this.minGhosts = Math.min(this.minGhosts, ghosts.length);
    this.maxGhosts = Math.max(this.maxGhosts, ghosts.length);
    let poses = 0;
    for (const g of ghosts) if (g.pose) poses++;
    this.animated += poses;
    if (this.sampled.has(hero)) this.sampled.set(hero, poses);
  },
};
