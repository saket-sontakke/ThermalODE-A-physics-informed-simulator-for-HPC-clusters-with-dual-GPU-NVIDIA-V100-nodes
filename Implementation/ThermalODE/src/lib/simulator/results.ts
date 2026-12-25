import type { UISimulationState } from './types';

export function csv(rows: object[]) {
  if (!rows.length) return '';
  return [Object.keys(rows[0]).join(','), ...rows.map(row => Object.values(row).join(','))].join('\n')+'\n';
}

export function evidence(s: UISimulationState) {
  const peaks = s.peaks ?? [];
  const dispatch = s.dispatch ?? [];
  const n = dispatch.length || 1;
  const dies = peaks.map(p => Math.max(p.die0,p.die1));
  const mean = dies.reduce((sum,t)=>sum+t,0)/(dies.length || 1);
  return {
    n_throttled_jobs: new Set(s.completed_stats.filter(j=>j.was_throttled).map(j=>j.job_id)).size,
    throttle_gpu_s: s.completed_stats.reduce((sum,j)=>sum+j.throttle_time_sec,0),
    global_peak_die_C: peaks.length ? Math.max(...dies) : undefined,
    global_peak_sink_C: peaks.length ? Math.max(...peaks.map(p=>Math.max(p.sink0,p.sink1))) : undefined,
    node_peak_die_min: peaks.length ? Math.min(...dies) : undefined,
    node_peak_die_mean: mean,
    node_peak_die_std: Math.sqrt(dies.reduce((sum,t)=>sum+(t-mean)**2,0)/(dies.length || 1)),
    dispatch_n: dispatch.length,
    dispatch_avg_spread_C: dispatch.reduce((a,d)=>a+Number(d.cand_spread),0)/n,
    dispatch_pct_spread_gt5C: 100*dispatch.filter(d=>Number(d.cand_spread)>5).length/n,
    dispatch_avg_rank_of_selected: dispatch.reduce((a,d)=>a+Number(d.rank_of_selected),0)/n,
    dispatch_pct_selected_coolest: 100*dispatch.filter(d=>d.was_coolest).length/n,
    dispatch_pct_selected_hottest: 100*dispatch.filter(d=>d.rank_of_selected===d.n_candidates).length/n,
  };
}
