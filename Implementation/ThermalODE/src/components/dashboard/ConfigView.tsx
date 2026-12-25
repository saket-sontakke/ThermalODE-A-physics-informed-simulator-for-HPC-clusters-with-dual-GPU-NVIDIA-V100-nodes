'use client';

import { useState, useLayoutEffect, useRef } from 'react';
import { Settings, Sun, Moon, Home, ArrowRight, RotateCcw } from 'lucide-react';
import { InlineMath } from 'react-katex';
import type { SchedulingMode } from '../../lib/simulator/types';
import { defaults, ticks, type Experiment } from '../../lib/simulator/synthetic';

export interface Setup {
  experiment: Experiment;
  nodes: number[];
  cooling: number[];
  ambient: number;
}

export const defaultSetup: Setup = {
  experiment: defaults, nodes: [2,4,8,16,32,64,128,256], cooling: [20,100], ambient: 30,
};
const formValues = (setup: Setup) => Object.fromEntries(
  Object.entries({...setup.experiment, ambient: setup.ambient}).map(([key,v]) => [key,String(v)])
);

interface Props {
  theme: string;
  onToggleTheme: () => void;
  onGoHome: () => void;
  mode: SchedulingMode;
  onModeChange: (mode: SchedulingMode) => void;
  isABTest: boolean;
  onABTestChange: (yes: boolean) => void;
  onLaunch: (setup: Setup) => void;
  initial: Setup;
}

const field = 'mt-1.5 block rounded-lg border border-gray-300 dark:border-slate-700 bg-gray-50 dark:bg-slate-950 w-full p-2.5 font-mono text-sm focus:ring-2 focus:ring-blue-500 outline-none';
const panel = 'rounded-xl bg-white dark:bg-slate-900 p-5 border border-gray-200 dark:border-slate-800 shadow-sm';
const axis = (value: string) => [...new Set(value.split(',').map(Number))];

export default function ConfigView(props: Props) {
  const [nodes, setNodes] = useState(props.initial.nodes.join(', '));
  const [cooling, setCooling] = useState(props.initial.cooling.join(', '));
  const [values, setValues] = useState<Record<string,string>>(() => formValues(props.initial));
  const form = useRef<HTMLFormElement>(null);
  useLayoutEffect(() => {
    const el = form.current!;
    function fit() {
      // The normal desktop grid is fluid. Scale only if a short viewport still overflows.
      // Measure at natural size each time so wrapping cannot cause alternating scales.
      el.style.zoom = '1';
      if (window.innerWidth < 768) return;
      const available = window.innerHeight - 4;
      let scale = 1;
      for (let i = 0; i < 3; i++) {
        const height = el.getBoundingClientRect().height;
        if (height <= available) break;
        scale *= available / height;
        el.style.zoom = String(scale);
      }
    }
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    window.addEventListener('resize',fit);
    fit();
    return () => {observer.disconnect(); window.removeEventListener('resize',fit)};
  }, []);
  function reset() {
    setNodes(defaultSetup.nodes.join(', '));
    setCooling(defaultSetup.cooling.join(', '));
    setValues(formValues(defaultSetup));
    props.onABTestChange(true);
    props.onModeChange('THERMAL_AWARE');
    setError('');
  }
  const [error, setError] = useState('');
  const numeric = (key: keyof Experiment | 'ambient', label: string, min: number, max = Number.MAX_SAFE_INTEGER, step: number | 'any' = 'any') => (
    <label className="text-sm font-medium">{label}
      <input className={field} required type="number" name={key} min={min} max={max} step={step}
        value={values[key]} onChange={e => setValues({...values, [key]: e.target.value})}/>
    </label>
  );
  const n = axis(nodes), c = axis(cooling);
  const durationTicks = Math.max(1, ticks(+values.duration));
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (n.some(x => !Number.isSafeInteger(x) || x < 1)) return setError('Enter positive whole numbers for nodes.');
    if (c.some(x => !(x > 0 && x <= 100))) return setError('Cooling must be above 0% and at most 100%.');
    const experiment = {...defaults};
    for (const key of Object.keys(defaults) as (keyof Experiment)[]) {
      Object.assign(experiment, {[key]: Number(values[key])});
    }
    if (!experiment.jitter) experiment.seed = defaults.seed;
    if (experiment.jitter > experiment.interval) return setError('Jitter cannot exceed the interarrival time.');
    if (experiment.duration <= 0 || experiment.power <= 0 || experiment.projectionPower <= 0)
      return setError('Duration and power must be positive.');
    if (experiment.jobs > 4294967295 || !Number.isSafeInteger(durationTicks) ||
        !Number.isSafeInteger(ticks((experiment.interval + experiment.jitter) * (experiment.jobs - 1))))
      return setError('This workload exceeds the browser’s array or tick range.');
    props.onLaunch({experiment, nodes:n, cooling:c, ambient:+values.ambient});
  }
  return <form ref={form} onSubmit={submit} className="setup-page" onChange={()=>setError('')}>
    <header className={panel+' flex flex-wrap items-center gap-3'}>
      <button type="button" onClick={props.onGoHome} aria-label="Return home" className="p-2 rounded-lg bg-gray-100 dark:bg-slate-800"><Home size={19}/></button>
      <h1 className="font-bold text-xl flex items-center gap-2 mr-auto"><Settings className="text-blue-500" size={21}/>Simulator Setup</h1>
      <button type="button" onClick={reset} className="flex gap-2 items-center border border-gray-300 dark:border-slate-700 rounded-lg py-2 px-3 text-sm font-semibold hover:bg-gray-100 dark:hover:bg-slate-800"><RotateCcw size={16}/>Reset to defaults</button>
      <button type="button" onClick={props.onToggleTheme} aria-label="Change theme" className="p-2 rounded-lg bg-gray-100 dark:bg-slate-800">
        {props.theme==='dark'?<Sun size={19}/>:<Moon size={19}/>}
      </button>
      <button type="submit" className="rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-4 py-2.5 flex items-center gap-2">Open simulation dashboard <ArrowRight size={17}/></button>
    </header>
    {error && <p role="alert" className="text-red-500 text-sm">{error}</p>}
    <div className="setup-grid">
      <section className={panel+' workload'}>
        <h2>Synthetic workload</h2>
        <div className="setup-fields">
          {numeric('jobs','Jobs',1,Number.MAX_SAFE_INTEGER,1)}
          <label>GPUs per job
            <select className={field} value={values.gpus} onChange={e => setValues({...values,gpus:e.target.value})}>
              <option value="1">1 GPU</option><option value="2">2 GPUs</option>
            </select>
          </label>
          {numeric('power','Power per GPU (W)',0)}
          {numeric('duration','Job duration (s)',0)}
          {numeric('interval','Interarrival time (s)',0)}
          {numeric('jitter','Arrival jitter (± s)',0)}
          {+values.jitter > 0 && numeric('seed','Random seed',0,Number.MAX_SAFE_INTEGER,1)}
        </div>
        <p>The first job arrives at 0 s. {+values.jitter>0?'The seed reproduces the same arrival times across runs.':'Set the interarrival time to zero to submit all jobs at once.'}</p>
      </section>
      <section className={panel+' cluster'}>
        <h2>Cluster and environment</h2>
        <div className="setup-fields">
          <label className="col-span-2">Nodes<input required className={field} value={nodes} onChange={e=>setNodes(e.target.value)}/></label>
          <label>Cooling (%)<input required className={field} value={cooling} onChange={e=>setCooling(e.target.value)}/></label>
          {numeric('ambient','Ambient (°C)',20,45)}
        </div>
        <p>Separate node counts and cooling values with commas to test every combination.</p>
      </section>
      <section className={panel+' forecast'}>
        <h2>Thermal-aware forecast</h2>
        <div className="setup-fields">
          {numeric('projectionPower','Power per GPU (W)',0)}
          {numeric('horizon','Horizon (s)',0.11)}
        </div>
        <p>ThermalODE coefficients and <InlineMath math={String.raw`\Delta t = 0.11\,\mathrm{s}`}/> are fixed.</p>
      </section>
      <section className={panel+' policy'}>
        <h2>Scheduling policy</h2>
        <button type="button" role="switch" aria-checked={props.isABTest} onClick={()=>props.onABTestChange(!props.isABTest)}
          className="flex w-full items-center justify-between text-sm font-semibold gap-2">
          A/B comparison
          <span className={'flex p-0.5 w-10 rounded-full '+(props.isABTest?'justify-end bg-blue-600':'bg-slate-500')}><span className="size-4 rounded-full bg-white"/></span>
        </button>
        <p>{props.isABTest?'Both schedulers receive identical jobs. Turn off A/B comparison to run one policy.':'Select one scheduler for the simulation.'}</p>
        {(['STANDARD','THERMAL_AWARE'] as const).map(mode=>{
          const selected=props.isABTest||props.mode===mode;
          return <button type="button" className={'policy-card '+(selected?'border-blue-500 bg-blue-50 dark:bg-blue-950/30':'border-gray-300 dark:border-slate-700')}
            disabled={props.isABTest} aria-pressed={selected} onClick={()=>props.onModeChange(mode)} key={mode}>
            <span className="font-semibold flex items-center gap-2"><span className={'size-2 rounded-full '+(selected?'bg-blue-500':'bg-slate-400')}/>{mode==='STANDARD'?'Standard (FCFS)':'Thermal-aware (ODE)'}</span>
            <span className="block text-xs mt-1 text-gray-600 dark:text-slate-400">{mode==='STANDARD'?'Assigns each job to the first available placement.':'Chooses the placement with the lowest average projected die temperature.'}</span>
          </button>
        })}
      </section>
    </div>
  </form>;
}
