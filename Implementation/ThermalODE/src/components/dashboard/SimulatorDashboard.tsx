'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { generateJobs } from '../../lib/simulator/synthetic';
import type { Setup } from './ConfigView';
import Sweep from './Sweep';
import { UISimulationState, UINodeState, SchedulingMode, Job, CompletedJobStat, WorkerDelta } from '../../lib/simulator/types';
import Modal from '../ui/Modal';
import HomeView from '../home/HomeView';
import ConfigView, {defaultSetup} from './ConfigView';
import PhysicsView from '../home/PhysicsView';
import TrainingView from '../home/TrainingView';
import DatasetView from '../home/DatasetView';
import PreprocessingView from '../home/PreprocessingView';
import { Play, Pause, FastForward, RefreshCw, Sun, Moon, Home, Download } from 'lucide-react';
import { FaFileArchive } from "react-icons/fa";

const DashboardView = dynamic(() => import('./DashboardView'), { ssr: false });

type AppView = 'HOME' | 'CONFIG' | 'PHYSICS' | 'PREPROCESSING' | 'TRAINING' | 'DATASET' | 'DASHBOARD';

export default function SimulatorDashboard() {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [currentView, setCurrentView] = useState<AppView>('HOME');
  
  const [pendingView, setPendingView] = useState<AppView | null>(null);
  
  const [isProcessingA, setIsProcessingA] = useState(false);
  const [isProcessingB, setIsProcessingB] = useState(false);
  const [skipProgressA, setSkipProgressA] = useState(0); 
  const [skipProgressB, setSkipProgressB] = useState(0);

  const [rawJobs, setRawJobs] = useState<Job[]>([]);
  const [setup, setSetup] = useState<Setup>(defaultSetup);
  const [cell, setCell] = useState(0);
  const cells = setup.nodes.flatMap(nodeCount => setup.cooling.map(coolingEfficiencyPct => ({nodeCount,coolingEfficiencyPct})));
  const evidence = useRef<Record<string, Pick<UISimulationState,'dispatch'|'peaks'>>>({});
  const [mode, setMode] = useState<SchedulingMode>('THERMAL_AWARE');
  
  const [isABTest, setIsABTest] = useState(true);

  const [sharedTableSearch, setSharedTableSearch] = useState('');
  const [sharedAggregateSearch, setSharedAggregateSearch] = useState('');

  const isProcessing = isABTest ? (isProcessingA || isProcessingB) : isProcessingA;

  const [uiStateA, setUiStateA] = useState<UISimulationState | null>(null);
  const [uiStateB, setUiStateB] = useState<UISimulationState | null>(null);
  
  const [isRunning, setIsRunning] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [simSpeed, setSimSpeed] = useState<number>(100);
  
  const [chartVersionA, setChartVersionA] = useState(0);
  const [chartVersionB, setChartVersionB] = useState(0);

  const [alertModal, setAlertModal] = useState({ isOpen: false, message: '' });
  const [confirmHomeModal, setConfirmHomeModal] = useState(false);
  
  const [desktopWarning, setDesktopWarning] = useState<{isOpen: boolean, proceedTo: 'CONFIG' | 'DASHBOARD' | null}>({ isOpen: false, proceedTo: null });

  const [exportGranularity, setExportGranularity] = useState<'sampled' | 'high_res'>('high_res');
  const [showExportModal, setShowExportModal] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);

  const workerAReady = useRef(true);
  const workerBReady = useRef(true);
  const isWorkerAComplete = useRef(false);
  const isWorkerBComplete = useRef(false);
  const isPlayingRef = useRef(false);
  const masterClockId = useRef<number | null>(null);

  const lastTimeRef = useRef<number>(0);
  const timeAccumulatorRef = useRef<number>(0);
  const TICK_RATE_MS = 110;

  const workerRefA = useRef<Worker | null>(null);
  const workerRefB = useRef<Worker | null>(null);

  const chartLabelsRefA = useRef<number[]>([]);
  const chartDatasetsRefA = useRef<Record<number, { t0: number[]; t1: number[]; p0: number[]; p1: number[] }>>({});
  const completedStatsRefA = useRef<CompletedJobStat[]>([]);
  const nodesRefA = useRef<UINodeState[]>([]);
  const scalarsRefA = useRef({
    time_elapsed_sec: 0, ambient_temp: 30, cooling_efficiency_pct: 100, jobs_completed: 0, jobs_failed: 0,
    queued_job_ids: [] as string[], active_job_ids: [] as string[], failed_job_ids: [] as string[],
  });
  const rafIdRefA = useRef(0);
  const chartVersionRefA = useRef(0);

  const chartLabelsRefB = useRef<number[]>([]);
  const chartDatasetsRefB = useRef<Record<number, { t0: number[]; t1: number[]; p0: number[]; p1: number[] }>>({});
  const completedStatsRefB = useRef<CompletedJobStat[]>([]);
  const nodesRefB = useRef<UINodeState[]>([]);
  const scalarsRefB = useRef({
    time_elapsed_sec: 0, ambient_temp: 30, cooling_efficiency_pct: 100, jobs_completed: 0, jobs_failed: 0,
    queued_job_ids: [] as string[], active_job_ids: [] as string[], failed_job_ids: [] as string[],
  });
  const rafIdRefB = useRef(0);
  const chartVersionRefB = useRef(0);

  useEffect(() => {
    if (theme === 'dark') document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
  }, [theme]);

  const flushToStateA = useCallback(() => {
    const s = scalarsRefA.current;
    setUiStateA({
      ...evidence.current.A,
      time_elapsed_sec: s.time_elapsed_sec, ambient_temp: s.ambient_temp, cooling_efficiency_pct: s.cooling_efficiency_pct, nodes: nodesRefA.current,
      jobs_completed: s.jobs_completed, jobs_failed: s.jobs_failed,
      queued_job_ids: s.queued_job_ids, active_job_ids: s.active_job_ids, failed_job_ids: s.failed_job_ids,
      completed_stats: completedStatsRefA.current,
      chart_data: { labels: chartLabelsRefA.current, datasets: chartDatasetsRefA.current }
    });
    setChartVersionA(chartVersionRefA.current);
    rafIdRefA.current = 0;
  }, []);

  const flushToStateB = useCallback(() => {
    const s = scalarsRefB.current;
    setUiStateB({
      ...evidence.current.B,
      time_elapsed_sec: s.time_elapsed_sec, ambient_temp: s.ambient_temp, cooling_efficiency_pct: s.cooling_efficiency_pct, nodes: nodesRefB.current,
      jobs_completed: s.jobs_completed, jobs_failed: s.jobs_failed,
      queued_job_ids: s.queued_job_ids, active_job_ids: s.active_job_ids, failed_job_ids: s.failed_job_ids,
      completed_stats: completedStatsRefB.current,
      chart_data: { labels: chartLabelsRefB.current, datasets: chartDatasetsRefB.current }
    });
    setChartVersionB(chartVersionRefB.current);
    rafIdRefB.current = 0;
  }, []);

  const applyDelta = useCallback((delta: WorkerDelta, target: 'A' | 'B') => {
    const s = target === 'A' ? scalarsRefA.current : scalarsRefB.current;
    const nodesRef = target === 'A' ? nodesRefA : nodesRefB;
    const completedStatsRef = target === 'A' ? completedStatsRefA : completedStatsRefB;
    const chartLabelsRef = target === 'A' ? chartLabelsRefA : chartLabelsRefB;
    const chartDatasetsRef = target === 'A' ? chartDatasetsRefA : chartDatasetsRefB;
    const chartVersionRef = target === 'A' ? chartVersionRefA : chartVersionRefB;
    const rafIdRef = target === 'A' ? rafIdRefA : rafIdRefB;
    const flushFunc = target === 'A' ? flushToStateA : flushToStateB;

    s.time_elapsed_sec = delta.time_elapsed_sec;
    s.ambient_temp = delta.ambient_temp;
    s.cooling_efficiency_pct = delta.cooling_efficiency_pct;
    s.jobs_completed = delta.jobs_completed;
    s.jobs_failed = delta.jobs_failed;
    s.queued_job_ids = delta.queued_job_ids;
    s.active_job_ids = delta.active_job_ids;
    s.failed_job_ids = delta.failed_job_ids;

    nodesRef.current = delta.nodes.map(n => ({
      id: n.id, T_die_0: n.T_die_0, T_die_1: n.T_die_1,
      gpu0: { id: 0 as const, status: n.gpu0_status as UINodeState['gpu0']['status'], currentJobId: n.gpu0_jobId },
      gpu1: { id: 1 as const, status: n.gpu1_status as UINodeState['gpu1']['status'], currentJobId: n.gpu1_jobId },
    }));

    if (delta.newCompletedStats.length > 0) {
      completedStatsRef.current = [...completedStatsRef.current, ...delta.newCompletedStats];
    }

    if (delta.newChartLabels.length > 0) {
      chartLabelsRef.current.push(...delta.newChartLabels);
      if (delta.newChartData) {
        for (const nodeIdStr of Object.keys(delta.newChartData)) {
          const nid = Number(nodeIdStr);
          const src = delta.newChartData[nid];
          const dst = chartDatasetsRef.current[nid];
          if (dst && src) {
            dst.t0.push(...src.t0); dst.t1.push(...src.t1);
            dst.p0.push(...src.p0); dst.p1.push(...src.p1);
          }
        }
      }
      chartVersionRef.current++;
    }

    if (!rafIdRef.current) rafIdRef.current = requestAnimationFrame(flushFunc);
  }, [flushToStateA, flushToStateB]);

  const applyFullState = useCallback((full: UISimulationState, target: 'A' | 'B') => {
    const s = target === 'A' ? scalarsRefA : scalarsRefB;
    const nodesRef = target === 'A' ? nodesRefA : nodesRefB;
    const completedStatsRef = target === 'A' ? completedStatsRefA : completedStatsRefB;
    const chartLabelsRef = target === 'A' ? chartLabelsRefA : chartLabelsRefB;
    const chartDatasetsRef = target === 'A' ? chartDatasetsRefA : chartDatasetsRefB;
    const chartVersionRef = target === 'A' ? chartVersionRefA : chartVersionRefB;
    const rafIdRef = target === 'A' ? rafIdRefA : rafIdRefB;
    const flushFunc = target === 'A' ? flushToStateA : flushToStateB;

    evidence.current[target] = {dispatch: full.dispatch, peaks: full.peaks};
    chartLabelsRef.current = full.chart_data.labels;
    chartDatasetsRef.current = full.chart_data.datasets;
    completedStatsRef.current = full.completed_stats;
    nodesRef.current = full.nodes;
    s.current = {
      time_elapsed_sec: full.time_elapsed_sec, ambient_temp: full.ambient_temp, cooling_efficiency_pct: full.cooling_efficiency_pct,
      jobs_completed: full.jobs_completed, jobs_failed: full.jobs_failed,
      queued_job_ids: full.queued_job_ids, active_job_ids: full.active_job_ids, failed_job_ids: full.failed_job_ids,
    };

    chartVersionRef.current++;

    if (rafIdRef.current) cancelAnimationFrame(rafIdRef.current);
    rafIdRef.current = 0;
    flushFunc();
  }, [flushToStateA, flushToStateB]);

  useEffect(() => {
    workerRefA.current = new Worker(new URL('../../lib/simulator/worker.ts', import.meta.url));
    workerRefA.current.onmessage = (e) => {
      const { type, payload } = e.data;
      if (type === 'STATE_INIT') applyFullState(e.data.state, 'A');
      else if (type === 'STATE_DELTA' || type === 'CHUNK_COMPLETE') {
        applyDelta(e.data.delta, 'A');
        if (type === 'CHUNK_COMPLETE') {
          workerAReady.current = true;
          if (e.data.isFinished && !isWorkerAComplete.current) {
            isWorkerAComplete.current = true;
          }
        }
      }
      else if (type === 'SKIP_PROGRESS') setSkipProgressA(payload.completed);
      else if (type === 'SIMULATION_COMPLETE') {
        applyFullState(e.data.state, 'A');
        setIsProcessingA(false);
        
        isWorkerAComplete.current = true; 
        
        if (!isABTest) {
          setIsRunning(false);
          setIsComplete(true);
        } else if (isWorkerAComplete.current && isWorkerBComplete.current) {
          setIsRunning(false);
          setIsComplete(true);
        }
      }
    };

    workerRefB.current = new Worker(new URL('../../lib/simulator/worker.ts', import.meta.url));
    workerRefB.current.onmessage = (e) => {
      const { type, payload } = e.data;
      if (type === 'STATE_INIT') applyFullState(e.data.state, 'B');
      else if (type === 'STATE_DELTA' || type === 'CHUNK_COMPLETE') {
        applyDelta(e.data.delta, 'B');
        if (type === 'CHUNK_COMPLETE') {
          workerBReady.current = true;
          if (e.data.isFinished && !isWorkerBComplete.current) {
            isWorkerBComplete.current = true;
          }
        }
      }
      else if (type === 'SKIP_PROGRESS') setSkipProgressB(payload.completed);
      else if (type === 'SIMULATION_COMPLETE') {
        applyFullState(e.data.state, 'B');
        setIsProcessingB(false);
        
        isWorkerBComplete.current = true;
        
        if (isWorkerAComplete.current && isWorkerBComplete.current) {
          setIsRunning(false);
          setIsComplete(true);
        }
      }
    };

    return () => {
      if (rafIdRefA.current) cancelAnimationFrame(rafIdRefA.current);
      if (rafIdRefB.current) cancelAnimationFrame(rafIdRefB.current);
      workerRefA.current?.terminate();
      workerRefB.current?.terminate();
    };
  }, [applyDelta, applyFullState, isABTest]);

  const masterClockTick = useCallback((currentTime: number) => {
    if (!isPlayingRef.current) return;

    const deltaTime = currentTime - lastTimeRef.current;
    lastTimeRef.current = currentTime;

    timeAccumulatorRef.current += (deltaTime * simSpeed);

    if (workerAReady.current && workerBReady.current) {
      if (isWorkerAComplete.current && isWorkerBComplete.current) {
        isPlayingRef.current = false;
        setIsProcessingA(false);
        setIsProcessingB(false);
        
        workerRefA.current?.postMessage({ type: 'GET_FULL_STATE' });
        workerRefB.current?.postMessage({ type: 'GET_FULL_STATE' });
        return;
      }

      if (timeAccumulatorRef.current >= TICK_RATE_MS) {
        const ticksToRun = Math.floor(timeAccumulatorRef.current / TICK_RATE_MS);

        workerAReady.current = false;
        workerBReady.current = false;

        workerRefA.current?.postMessage({ type: 'TICK_CHUNK', payload: { ticks: ticksToRun } });
        workerRefB.current?.postMessage({ type: 'TICK_CHUNK', payload: { ticks: ticksToRun } });

        timeAccumulatorRef.current -= (ticksToRun * TICK_RATE_MS);
      }
    }

    masterClockId.current = requestAnimationFrame(masterClockTick);
  }, [simSpeed]);

  const resetRefs = useCallback((nc: number, target: 'A' | 'B') => {
    const chartLabelsRef = target === 'A' ? chartLabelsRefA : chartLabelsRefB;
    const chartDatasetsRef = target === 'A' ? chartDatasetsRefA : chartDatasetsRefB;
    const completedStatsRef = target === 'A' ? completedStatsRefA : completedStatsRefB;
    const nodesRef = target === 'A' ? nodesRefA : nodesRefB;
    const chartVersionRef = target === 'A' ? chartVersionRefA : chartVersionRefB;

    chartLabelsRef.current = [];
    chartDatasetsRef.current = {};
    for (let i = 0; i < nc; i++) chartDatasetsRef.current[i] = { t0: [], t1: [], p0: [], p1: [] };
    completedStatsRef.current = [];
    nodesRef.current = [];
    chartVersionRef.current = 0;
  }, []);


  const handleLaunchSimulation = (settings: Setup) => {
    const jobs = generateJobs(settings.experiment);
    setSetup(settings);
    setCell(0);
    setRawJobs(jobs);
    window.history.pushState({thermalDashboard:true}, '', window.location.href);
    setCurrentView('DASHBOARD');
    initialize(settings, jobs, settings.nodes[0], settings.cooling[0]);
  };

  function initialize(settings: Setup, jobs: Job[], nodeCount: number, coolingEfficiencyPct: number) {
    const config = {ambientTemp:settings.ambient, nodeCount, coolingEfficiencyPct, jobs};
    isWorkerAComplete.current = isWorkerBComplete.current = false;
    resetRefs(nodeCount, 'A');
    workerRefA.current?.postMessage({type:'INIT', payload:{...config,mode:isABTest?'STANDARD':mode}});
    if (isABTest) {
      resetRefs(nodeCount,'B');
      workerRefB.current?.postMessage({type:'INIT', payload:{...config,mode:'THERMAL_AWARE'}});
    }
  }

  const handleWarningProceed = () => {
    const target = desktopWarning.proceedTo;
    setDesktopWarning({ isOpen: false, proceedTo: null });
    
    if (target === 'CONFIG') setCurrentView('CONFIG');
  };
  const handleStart = () => { 
    setIsRunning(true); 
    setIsComplete(false); 
    isPlayingRef.current = true;

    if (isABTest) {
      isWorkerAComplete.current = false;
      isWorkerBComplete.current = false;
      workerAReady.current = true;
      workerBReady.current = true;

      lastTimeRef.current = performance.now();
      timeAccumulatorRef.current = 0;

      workerRefA.current?.postMessage({ type: 'START', payload: { speed: simSpeed, mode: 'STANDARD', isLockstep: true } }); 
      workerRefB.current?.postMessage({ type: 'START', payload: { speed: simSpeed, mode: 'THERMAL_AWARE', isLockstep: true } });

      if (!masterClockId.current) {
        masterClockId.current = requestAnimationFrame(masterClockTick);
      }
    } else {
      workerRefA.current?.postMessage({ type: 'START', payload: { speed: simSpeed, mode: mode } }); 
    }
  };
  
  const handlePause = () => { 
    setIsRunning(false); 
    isPlayingRef.current = false;

    workerRefA.current?.postMessage({ type: 'PAUSE' }); 
    if (isABTest) workerRefB.current?.postMessage({ type: 'PAUSE' }); 

    if (masterClockId.current) {
      cancelAnimationFrame(masterClockId.current);
      masterClockId.current = null;
    }
  };
  
  const handleSkipToEnd = () => { 
    setIsRunning(false); 
    setIsProcessingA(true); 
    setSkipProgressA(0);
    isPlayingRef.current = false;
    
    if (masterClockId.current) {
      cancelAnimationFrame(masterClockId.current);
      masterClockId.current = null;
    }

    workerRefA.current?.postMessage({ type: 'SKIP_TO_END', payload: { mode: isABTest ? 'STANDARD' : mode } }); 
    
    if (isABTest) {
      setIsProcessingB(true);
      setSkipProgressB(0);
      workerRefB.current?.postMessage({ type: 'SKIP_TO_END', payload: { mode: 'THERMAL_AWARE' } }); 
    }
  };
  
  const handleResetSim = () => {
    setIsRunning(false); 
    setIsComplete(false); 
    setIsProcessingA(false); 
    setIsProcessingB(false);
    setSkipProgressA(0);
    setSkipProgressB(0);
    isPlayingRef.current = false;

    if (masterClockId.current) {
      cancelAnimationFrame(masterClockId.current);
      masterClockId.current = null;
    }
    
    initialize(setup, rawJobs, cells[cell].nodeCount, cells[cell].coolingEfficiencyPct);
  };

  function selectCell(index: number) {
    setCell(index);
    setIsComplete(false);
    setUiStateA(null);
    setUiStateB(null);
    initialize(setup,rawJobs,cells[index].nodeCount,cells[index].coolingEfficiencyPct);
  }

  const [pendingCell,setPendingCell] = useState<number|null>(null);
  function requestCell(index:number) {
    if (index === cell) return;
    if (!isComplete && !uiStateA?.time_elapsed_sec && !uiStateB?.time_elapsed_sec) {
      selectCell(index);
      return;
    }
    setPendingCell(index);
    setConfirmHomeModal(true);
  }

  function cancelNavigation() {
    setConfirmHomeModal(false);
    setPendingCell(null);
    setPendingView(null);
  }

  useEffect(() => {
    if (currentView !== 'DASHBOARD') return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    function onBack() {
      if (window.history.state?.thermalDashboard) return;
      // Restore the dashboard entry until the user confirms leaving.
      window.history.pushState({thermalDashboard:true}, '', window.location.href);
      setPendingCell(null);
      setPendingView('CONFIG');
      setConfirmHomeModal(true);
    }
    window.addEventListener('beforeunload',warn);
    window.addEventListener('popstate',onBack);
    return () => {
      window.removeEventListener('beforeunload',warn);
      window.removeEventListener('popstate',onBack);
    };
  },[currentView]);

  const confirmHome = () => {
    if (pendingCell !== null) {
      selectCell(pendingCell);
      cancelNavigation();
      return;
    }
    handlePause();
    if (window.history.state?.thermalDashboard) window.history.replaceState({}, '', window.location.href);
    setCurrentView(pendingView || 'HOME');
    setPendingView(null);
    setRawJobs([]); 
    setUiStateA(null); 
    setUiStateB(null); 
    setIsRunning(false); 
    setIsComplete(false); 
    setIsProcessingA(false); 
    setIsProcessingB(false); 
    setSkipProgressA(0);
    setSkipProgressB(0);
    setSharedTableSearch('');
    setSharedAggregateSearch('');
    setConfirmHomeModal(false);
  };

  const handleNavigate = (view: AppView) => {
    if ((currentView === 'CONFIG' && rawJobs.length > 0) || currentView === 'DASHBOARD') {
      if (isRunning) handlePause();
      setPendingView(view);
      setConfirmHomeModal(true);
    } else if (view === 'CONFIG') {
      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        setDesktopWarning({ isOpen: true, proceedTo: 'CONFIG' });
      } else {
        setCurrentView('CONFIG');
      }
    } else {
      setCurrentView(view);
    }
  };

  const handleExportABClick = () => {
    setShowExportModal(true);
  };

  const confirmExportAB = useCallback(() => {
    setShowExportModal(false);
    setExportProgress(0); 
    setIsExporting(true);

    setTimeout(async () => {
      try {
        const simsToExport = [];
        if (uiStateA) simsToExport.push({ state: uiStateA, mode: isABTest ? 'STANDARD' : mode });
        if (isABTest && uiStateB) simsToExport.push({ state: uiStateB, mode: 'THERMAL_AWARE' });
        
        if (simsToExport.length > 0) {
          const { downloadSimulationZip } = await import('./DashboardView');
          await downloadSimulationZip(simsToExport, theme, rawJobs, exportGranularity, setExportProgress);
        }
      } catch (err) {
        console.error(err);
        setAlertModal({isOpen:true,message:'ZIP export failed. Try sampled telemetry or a smaller run.'});
      } finally {
        setIsExporting(false);
      }
    }, 50);
  }, [uiStateA, uiStateB, isABTest, mode, theme, rawJobs, exportGranularity]);

  return (
    <div className={`${theme} min-h-screen bg-gray-50 dark:bg-slate-950 text-gray-900 dark:text-slate-200 font-sans flex flex-col transition-colors duration-300`}>
      <Modal isOpen={alertModal.isOpen} title="Attention Required" onClose={() => setAlertModal({ isOpen: false, message: '' })} actions={<button onClick={() => setAlertModal({ isOpen: false, message: '' })} className="px-4 py-2 bg-blue-600 text-white rounded-md text-sm font-bold">Close</button>}>
        <p>{alertModal.message}</p>
      </Modal>

      <Modal isOpen={confirmHomeModal} title="Confirm Navigation" onClose={cancelNavigation}
        actions={<>
          <button onClick={cancelNavigation} className="px-4 py-2 bg-gray-200 dark:bg-slate-700 text-gray-800 dark:text-slate-200 rounded-md text-sm font-bold">Cancel</button>
          <button onClick={confirmHome} className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-md text-sm font-bold transition-colors">{pendingCell === null ? 'Discard Data & Leave' : 'Switch configuration'}</button>
        </>}>
        <p>{pendingCell === null ? 'Leave the dashboard? This discards the current simulation and stops any active sweep.' : 'Switch configurations? This discards the current dashboard results.'}</p>
      </Modal>


      <Modal isOpen={desktopWarning.isOpen} title="Desktop Highly Recommended" onClose={() => setDesktopWarning({ isOpen: false, proceedTo: null })}
        actions={<>
          <button onClick={() => setDesktopWarning({ isOpen: false, proceedTo: null })} className="px-4 py-2 bg-gray-200 dark:bg-slate-700 text-gray-800 dark:text-slate-200 rounded-md text-sm font-bold w-full sm:w-auto mb-2 sm:mb-0">Cancel</button>
          <button onClick={handleWarningProceed} className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-sm font-bold transition-colors w-full sm:w-auto">I Understand, Proceed</button>
        </>}>
        <p className="leading-relaxed">This simulation heavily relies on data-intensive processes, huge tables, and complex real-time telemetry graphs. <strong>A desktop or laptop environment is highly recommended</strong> for the best experience.</p>
      </Modal>

      <Modal 
        isOpen={showExportModal} 
        title="Export Simulation Data" 
        onClose={() => setShowExportModal(false)}
        actions={<>
          <button onClick={() => setShowExportModal(false)} className="px-4 py-2 bg-gray-200 dark:bg-slate-700 text-gray-800 dark:text-slate-200 rounded-md text-sm font-bold">Cancel</button>
          <button onClick={confirmExportAB} className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-sm font-bold flex items-center gap-2">
            <Download className="w-4 h-4" /> Package ZIP
          </button>
        </>}
      >
        <div className="flex flex-col gap-4 mt-2">
          <p className="text-sm text-gray-600 dark:text-slate-400">Choose the telemetry granularity for your CSV exports. Graphs and summary tables remain unaffected.</p>
          
          <label className={`flex flex-col p-3 rounded-xl border-2 cursor-pointer transition-all ${exportGranularity === 'high_res' ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20' : 'border-gray-200 dark:border-slate-700 hover:border-blue-300 dark:hover:border-slate-600'}`}>
            <div className="flex items-center gap-3 mb-1">
              <input type="radio" checked={exportGranularity === 'high_res'} onChange={() => setExportGranularity('high_res')} className="w-4 h-4 text-blue-600" />
              <span className="font-bold text-sm text-gray-900 dark:text-white">High-Resolution (0.11s)</span>
            </div>
            <span className="text-xs text-gray-500 dark:text-slate-400 ml-7">Every tick for every node. Long runs can exceed available browser storage or memory.</span>
          </label>

          <label className={`flex flex-col p-3 rounded-xl border-2 cursor-pointer transition-all ${exportGranularity === 'sampled' ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20' : 'border-gray-200 dark:border-slate-700 hover:border-blue-300 dark:hover:border-slate-600'}`}>
            <div className="flex items-center gap-3 mb-1">
              <input type="radio" checked={exportGranularity === 'sampled'} onChange={() => setExportGranularity('sampled')} className="w-4 h-4 text-blue-600" />
              <span className="font-bold text-sm text-gray-900 dark:text-white">Sampled (dashboard interval)</span>
            </div>
            <span className="text-xs text-gray-500 dark:text-slate-400 ml-7">Matches the UI dashboard graphs exactly. Much faster to download and produces a compact file size.</span>
          </label>
        </div>
      </Modal>

      {isExporting && (
        <div className="fixed inset-0 z-[300] flex flex-col items-center justify-center bg-white/60 dark:bg-slate-950/60 backdrop-blur-sm animate-in fade-in duration-200 p-4">
          <div className="bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-3xl shadow-2xl border border-gray-200 dark:border-slate-800 flex flex-col items-center text-center max-w-sm w-full">
            <div className="relative flex justify-center items-center mb-6">
               <div className="animate-spin rounded-full h-14 w-14 sm:h-16 sm:w-16 border-t-4 border-b-4 border-blue-600"></div>
               <Download className="absolute w-5 h-5 sm:w-6 sm:h-6 text-blue-500 animate-bounce" />
            </div>
            
            <h2 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white mb-2">
              {exportProgress < 50 
                ? "Compiling Node Telemetry" 
                : "Packaging ZIP Archive"}
            </h2>
            
            <p className="text-xs sm:text-sm text-gray-500 dark:text-slate-400">
              {exportProgress < 50 
                ? (exportGranularity === 'high_res' ? "Streaming high-res mathematical timesteps to memory..." : "Generating sampled CSVs and interactive HTML graphs...") 
                : "Compressing simulation data. This may take a moment..."}
            </p>

            {exportProgress < 100 && (
              <div className="w-full flex flex-col gap-1.5 mt-5">
                <div className="flex justify-between items-center text-[10px] sm:text-xs font-bold text-gray-500 dark:text-slate-400">
                  <span>Progressing...</span>
                  <span className="text-blue-600 dark:text-blue-400">{exportProgress}%</span>
                </div>
                <div className="w-full bg-gray-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden border border-gray-200 dark:border-slate-700 shadow-inner">
                  <div className="bg-blue-600 h-full rounded-full transition-all duration-300 ease-out" style={{ width: `${exportProgress}%` }}></div>
                </div>
              </div>
            )}
            
          </div>
        </div>
      )}

      {currentView === 'HOME' && <HomeView theme={theme} onToggleTheme={() => setTheme(t => t === 'dark' ? 'light' : 'dark')} onNavigate={handleNavigate} />}

      {currentView === 'CONFIG' && (
        <ConfigView
          theme={theme} onToggleTheme={() => setTheme(t => t === 'dark' ? 'light' : 'dark')} onGoHome={() => handleNavigate('HOME')}
          initial={setup}
          mode={mode} onModeChange={setMode}
          isABTest={isABTest} onABTestChange={setIsABTest}
          onLaunch={handleLaunchSimulation}
        />
      )}

      {currentView === 'DASHBOARD' && (
        <div className="flex-1 flex flex-col w-full h-full relative">
          {cells.length > 1 && <Sweep cells={cells} index={cell} select={requestCell}
            busy={isRunning || isProcessingA || isProcessingB || isExporting}
            jobs={rawJobs} ambient={setup.ambient} modes={isABTest ? ['STANDARD','THERMAL_AWARE'] : [mode]} />}
          {isABTest && (
            <div className="bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-800 sticky top-0 z-[60] px-4 sm:px-6 py-3 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shadow-sm">
              <div className="flex items-center gap-3 sm:gap-4 w-full sm:w-auto">
                <button onClick={() => handleNavigate('HOME')} className="p-2 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg text-gray-600 dark:text-slate-400 transition-colors"><Home className="w-5 h-5"/></button>
                <div className="h-6 w-px bg-gray-300 dark:bg-slate-700 hidden sm:block"></div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="font-bold text-base sm:text-lg leading-none">Simulation Dashboard</h1>
                    <span className="px-2 py-0.5 text-[10px] font-bold rounded uppercase tracking-wide bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-400">A/B TESTING</span>
                  </div>
                  <p className="text-[10px] sm:text-xs text-gray-500 dark:text-slate-500 mt-0.5">NVIDIA V100 · Synthetic workload · {rawJobs[0]?.experiment.power} W/GPU</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full sm:w-auto justify-between sm:justify-end">
                
                <button 
                  onClick={handleExportABClick} 
                  disabled={!isComplete}
                  className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg shadow-sm transition-colors ${
                    isComplete 
                      ? 'bg-blue-600 hover:bg-blue-700 text-white' 
                      : 'bg-gray-200 dark:bg-slate-800 text-gray-400 dark:text-slate-500 cursor-not-allowed opacity-70'
                  }`} 
                  title={isComplete ? "Export All Data (.zip)" : "Simulation must finish before data can be exported."}
                >
                  Download ZIP<FaFileArchive className="w-4 h-4" />
                </button>

                <div className="flex flex-wrap items-center gap-2 bg-gray-100 dark:bg-slate-800 p-1.5 rounded-lg border border-gray-200 dark:border-slate-700 w-full sm:w-auto justify-center">
                  <select value={simSpeed} onChange={(e) => setSimSpeed(Number(e.target.value))} disabled={isRunning} className="bg-white dark:bg-slate-700 text-xs font-bold px-2 py-1.5 rounded outline-none text-gray-700 dark:text-white border border-gray-200 dark:border-slate-600 disabled:opacity-50">
                    <option value={1}>1x Speed</option><option value={10}>10x Speed</option><option value={20}>20x Speed</option><option value={50}>50x Speed</option><option value={100}>100x Speed</option>
                  </select>
                  <div className="w-px h-4 bg-gray-300 dark:bg-slate-600 mx-1 hidden sm:block"></div>
                  {!isRunning && !isComplete ? (
                    <button onClick={handleStart} className="flex flex-1 sm:flex-none justify-center items-center gap-1 bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded shadow-sm text-sm font-medium transition-colors"><Play className="w-4 h-4" /> Start</button>
                  ) : (
                    <button onClick={handlePause} disabled={isComplete} className="flex flex-1 sm:flex-none justify-center items-center gap-1 bg-amber-500 hover:bg-amber-400 text-white disabled:opacity-50 px-3 py-1.5 rounded shadow-sm text-sm font-medium transition-colors"><Pause className="w-4 h-4" /> Pause</button>
                  )}
                  <button onClick={handleSkipToEnd} disabled={isComplete || rawJobs.length === 0} className="flex flex-1 sm:flex-none justify-center items-center gap-1 bg-gray-200 dark:bg-slate-700 hover:bg-gray-300 dark:hover:bg-slate-600 disabled:opacity-50 px-3 py-1.5 rounded text-sm font-medium"><FastForward className="w-4 h-4" /> Skip to End</button>
                  <button onClick={handleResetSim} disabled={isRunning} className="flex flex-1 sm:flex-none justify-center items-center gap-1 bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 disabled:opacity-30 px-3 py-1.5 rounded text-sm font-medium"><RefreshCw className="w-4 h-4" /> Reset</button>
                </div>
                <button onClick={() => setTheme(t => t === 'dark' ? 'light' : 'dark')} className="p-2 bg-gray-200 dark:bg-slate-800 rounded-lg text-gray-700 dark:text-slate-300 ml-auto sm:ml-0 hidden sm:block">
                  {theme === 'dark' ? <Sun className="w-4 h-4"/> : <Moon className="w-4 h-4"/>}
                </button>
              </div>
            </div>
          )}

          <div className={isABTest ? "flex flex-col lg:flex-row w-full flex-1 overflow-hidden" : "flex flex-col w-full flex-1"}>
            <div className={isABTest ? "w-full lg:w-1/2 flex flex-col border-b-2 lg:border-b-0 lg:border-r-2 border-gray-300 dark:border-slate-700 overflow-y-auto custom-scrollbar lg:pr-2 pb-4 lg:pb-0" : "w-full flex flex-col flex-1"}>
              {isABTest && <h2 className="font-bold text-center py-2 bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-500 m-2 sm:m-4 rounded shadow-sm uppercase tracking-wide text-sm sm:text-base">Standard Scheduler</h2>}
              <DashboardView
                state={uiStateA} theme={theme} onToggleTheme={() => setTheme(t => t === 'dark' ? 'light' : 'dark')}
                mode={isABTest ? 'STANDARD' : mode} isRunning={isRunning} isComplete={isComplete} 
                isProcessing={isProcessing} skipProgressCount={skipProgressA}
                simSpeed={simSpeed} onSpeedChange={setSimSpeed} totalSubmittedJobs={rawJobs.length} rawJobs={rawJobs} rawJobIds={rawJobs.map(j => j.id)}
                chartVersion={chartVersionA}
                onStart={handleStart} onPause={handlePause} onSkipToEnd={handleSkipToEnd} onReset={handleResetSim} onGoHome={() => handleNavigate('HOME')}
                hideControlBar={isABTest} isABTest={isABTest}
                sharedTableSearch={sharedTableSearch}
                onSharedTableSearchChange={setSharedTableSearch}
                sharedAggregateSearch={sharedAggregateSearch}
                onSharedAggregateSearchChange={setSharedAggregateSearch}
              />
            </div>

            {isABTest && (
              <div className="w-full lg:w-1/2 flex flex-col overflow-y-auto custom-scrollbar lg:pl-2 pt-4 lg:pt-0">
                <h2 className="font-bold text-center py-2 bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-500 m-2 sm:m-4 rounded shadow-sm uppercase tracking-wide text-sm sm:text-base">Thermal-Aware Scheduler</h2>
                <DashboardView
                  state={uiStateB} theme={theme}
                  mode="THERMAL_AWARE" isRunning={isRunning} isComplete={isComplete} 
                  isProcessing={isProcessing} skipProgressCount={skipProgressB}
                  totalSubmittedJobs={rawJobs.length} rawJobs={rawJobs} rawJobIds={rawJobs.map(j => j.id)}
                  chartVersion={chartVersionB} hideControlBar={true} isABTest={true}
                  sharedTableSearch={sharedTableSearch}
                  onSharedTableSearchChange={setSharedTableSearch}
                  sharedAggregateSearch={sharedAggregateSearch}
                  onSharedAggregateSearchChange={setSharedAggregateSearch}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {currentView === 'PHYSICS' && <PhysicsView theme={theme} onToggleTheme={() => setTheme(t => t === 'dark' ? 'light' : 'dark')} onGoHome={() => handleNavigate('HOME')} />}
      {currentView === 'PREPROCESSING' && <PreprocessingView theme={theme} onToggleTheme={() => setTheme(t => t === 'dark' ? 'light' : 'dark')} onGoHome={() => handleNavigate('HOME')} />}
      {currentView === 'TRAINING' && <TrainingView theme={theme} onToggleTheme={() => setTheme(t => t === 'dark' ? 'light' : 'dark')} onGoHome={() => handleNavigate('HOME')} />}
      {currentView === 'DATASET' && <DatasetView theme={theme} onToggleTheme={() => setTheme(t => t === 'dark' ? 'light' : 'dark')} onGoHome={() => handleNavigate('HOME')} />}
    </div>
  );
}
