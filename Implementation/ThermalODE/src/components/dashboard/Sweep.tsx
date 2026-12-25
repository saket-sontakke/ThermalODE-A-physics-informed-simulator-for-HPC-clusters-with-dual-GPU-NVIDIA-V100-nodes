import {useEffect, useRef, useState} from 'react';
import type {Job, SchedulingMode, UISimulationState} from '../../lib/simulator/types';
import {csv,evidence} from '../../lib/simulator/results';

type Cell = {nodeCount:number; coolingEfficiencyPct:number};
interface Props {
  cells: Cell[];
  index: number;
  select: (i:number)=>void;
  busy:boolean;
  jobs:Job[];
  ambient:number;
  modes:SchedulingMode[];
}

// Process one cell at a time. Keep the interactive dashboard independent.
export default function Sweep({cells,index,select,busy,jobs,ambient,modes}:Props) {
  const worker = useRef<Worker|null>(null);
  const [status,setStatus] = useState('');
  const [running,setRunning] = useState(false);
  useEffect(()=>()=>worker.current?.terminate(),[]);
  function stop(message:string) {
    worker.current?.terminate();
    worker.current=null;
    setRunning(false);
    setStatus(message);
  }
  async function run() {
    setRunning(true);
    const w = new Worker(new URL('../../lib/simulator/worker.ts',import.meta.url));
    worker.current=w;
    try {
      const [{default:JSZip},{saveAs},{calculateAggregateStats}] = await Promise.all([
        import('jszip'),import('file-saver'),import('./DashboardView')
      ]);
      const zip=new JSZip();
      const rows:object[]=[];
      zip.file('experiment.json',JSON.stringify({cells,ambient,modes,...jobs[0].experiment},null,2));
      for (const cell of cells) for (const mode of modes) {
        if (worker.current!==w) return;
        const id=rows.length+1;
        const title='Run '+id+' of '+cells.length*modes.length;
        setStatus(title);
        const s=await new Promise<UISimulationState>((resolve,reject)=>{
          w.onerror=reject;
          w.onmessage=({data})=>{
            if(data.type==='SIMULATION_COMPLETE') resolve(data.state);
            if(data.type==='SKIP_PROGRESS') setStatus(title+' · '+data.payload.completed+'/'+jobs.length+' jobs');
          };
          w.postMessage({type:'INIT',payload:{...cell,ambientTemp:ambient,mode,jobs}});
          w.postMessage({type:'SKIP_TO_END',payload:{mode}});
        });
        const a=calculateAggregateStats(s.completed_stats), b=evidence(s);
        rows.push({cell_id:id,nodes:cell.nodeCount,cooling_pct:cell.coolingEfficiencyPct,
          n_jobs:jobs.length,mode,makespan_s:s.time_elapsed_sec,avg_wait_s:a.avg_wait_time_sec,
          avg_exec_s:a.avg_execution_time_sec,peak_die_C:b.global_peak_die_C,peak_sink_C:b.global_peak_sink_C,
          max_job_temp_C:a.max_temp_C,mean_job_temp_C:a.mean_temp_C,avg_assign_temp_C:a.avg_assignment_temp_C,
          jobs_throttled:b.n_throttled_jobs,node_peak_die_max:b.global_peak_die_C,
          completed_jobs:s.jobs_completed,failed_jobs:s.jobs_failed,...b});
        const dir='cell_'+id+'_'+mode+'/';
        zip.file(dir+'dispatch.csv',csv(s.dispatch??[]));
        zip.file(dir+'node_peaks.csv',csv(s.peaks??[]));
        zip.file(dir+'per_gpu.csv',csv(s.completed_stats));
      }
      zip.file('sweep_summary.csv',csv(rows));
      const blob=await zip.generateAsync({type:'blob',compression:'DEFLATE'});
      if(worker.current===w) {
        saveAs(blob,'synthetic_sweep.zip');
        stop('All runs complete');
      }
    } catch {
      if(worker.current===w) stop('Sweep failed. Try fewer nodes or jobs.');
    }
  }
  return <div className="flex flex-wrap gap-4 items-center px-5 py-3 bg-gray-100 dark:bg-slate-800 text-sm">
    <label>Dashboard configuration
      <select className="ml-2 p-1.5 rounded bg-white dark:bg-slate-900" disabled={busy} value={index} onChange={e=>select(+e.target.value)}>
        {cells.map((c,i)=><option key={i} value={i}>{c.nodeCount} nodes · {c.coolingEfficiencyPct}% cooling</option>)}
      </select>
    </label>
    <button className="rounded bg-blue-600 text-white px-3 py-2 disabled:opacity-50" disabled={busy&&!running}
      onClick={()=>running?stop('Canceled'):void run()}>{running?'Cancel sweep':'Run all and export ZIP'}</button>
    <span role="status">{status}</span>
  </div>;
}
