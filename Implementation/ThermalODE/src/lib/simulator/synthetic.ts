import type { Job } from './types';
import { PHYSICS_PARAMS } from './physics';

export interface Experiment {
  jobs: number;
  power: number;
  duration: number;
  interval: number;
  jitter: number;
  seed: number;
  gpus: 1 | 2;
  projectionPower: number;
  horizon: number;
}

export const defaults: Experiment = {
  jobs: 1000, power: 300, duration: 300, interval: 330,
  jitter: 0, seed: 42, gpus: 2, projectionPower: 300, horizon: 400,
};

// NumPy SeedSequence (four 32-bit pool words) and PCG64 XSL RR.
// Only needed when randomizing the delay between successive arrivals.
function randomSource(seed: number) {
  let hash = 0x43b0d7e5;
  function mixHash(x: number, multiplier: number) {
    x ^= hash;
    hash = Math.imul(hash, multiplier);
    x = Math.imul(x, hash);
    return (x ^ (x >>> 16)) >>> 0;
  }
  const pool = [seed, Math.floor(seed / 2 ** 32), 0, 0].map(x => mixHash(x, 0x931e8875));
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      if (i === j) continue;
      const x = Math.imul(0xca01f9dd, pool[j]) - Math.imul(0x4973f715, mixHash(pool[i], 0x931e8875));
      pool[j] = x ^ (x >>> 16);
    }
  }
  hash = 0x8b51f9dd;
  const words = [...pool, ...pool].map(x => BigInt(mixHash(x, 0x58f38ded)));
  const pair = (i: number) => words[i] | words[i+1] << 32n;
  const initial = (pair(0) << 64n) | pair(2);
  const increment = (((pair(4) << 64n) | pair(6)) << 1n) | 1n;
  let state = initial + increment;
  function advance() {
    state = BigInt.asUintN(128, state * 0x2360ed051fc65da44385df649fccf645n + increment);
  }
  advance();
  return () => {
    advance();
    const rot = state >> 122n;
    const xor = BigInt.asUintN(64, state ^ (state >> 64n));
    const bits = BigInt.asUintN(64, (xor >> rot) | (xor << (64n - rot)));
    return Number(bits >> 11n) / 2 ** 53;
  };
}

export function ticks(seconds: number) {
  const x = seconds / PHYSICS_PARAMS.DT;
  const floor = Math.floor(x);
  return x - floor === 0.5 ? floor + floor % 2 : Math.round(x);
}

export function generateJobs(experiment: Experiment): Job[] {
  const { jobs, gpus, jitter, interval, seed, duration, power } = experiment;
  const random = jitter > 0 ? randomSource(seed) : null;
  const durationTicks = Math.max(1, ticks(duration));
  let arrival = 0;
  return Array.from({ length: jobs }, (_, index) => {
    const timeArrived = arrival;
    arrival += interval + (random ? -jitter + 2 * jitter * random() : 0);
    return {
      experiment, id: 'synth-' + String(index).padStart(5, '0'), requested_gpus: gpus,
      power: Math.fround(power), durationTicks, arrivalTick: ticks(timeArrived),
      timeArrived, startTick: -1, timeStarted: 0, currentIndex: 0,
      workDeficit_0: 0, workDeficit_1: 0,
      tick_count_0: 0, min_temp_0: Infinity, max_temp_0: -Infinity, mean_0: 0, M2_0: 0,
      tick_count_1: 0, min_temp_1: Infinity, max_temp_1: -Infinity, mean_1: 0, M2_1: 0,
      throttledSteps_0: 0, throttledSteps_1: 0,
    };
  });
}
