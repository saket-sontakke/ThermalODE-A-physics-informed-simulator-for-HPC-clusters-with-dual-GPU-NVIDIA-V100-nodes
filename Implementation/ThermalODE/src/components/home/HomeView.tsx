"use client";

import React, { useState, useRef, useEffect } from 'react';
import { 
  Server, Activity, ChartLine, Database, ChevronRight, Sun, Moon, 
  Filter, Mail, Copy, Check, ChevronDown, ExternalLink, Download, Terminal, Quote 
} from 'lucide-react';
import { TbMathFunction } from "react-icons/tb";
import Modal from "../ui/Modal"

const repository = 'https://github.com/saket-sontakke/ThermalODE-A-physics-informed-simulator-for-HPC-clusters-with-dual-GPU-NVIDIA-V100-nodes';
const cloneCommand = 'git clone ' + repository + '.git';
const doi = 'https://doi.org/10.1016/j.future.2026.108976';
const bibtex = `@article{SONTAKKE2027108976,
  title = {ThermalODE: A physics-informed simulator for HPC clusters with dual-GPU NVIDIA V100 nodes},
  journal = {Future Generation Computer Systems},
  volume = {190},
  pages = {108976},
  year = {2027},
  issn = {0167-739X},
  doi = {${doi}},
  url = {https://www.sciencedirect.com/science/article/pii/S0167739X26006102},
  author = {Saket Sontakke and Taha Kapadia and Pranjal Vishwakarma and Akshat Srivastava and Pratvina Talele},
  keywords = {High-Performance Computing (HPC), Ordinary Differential Equation (ODE), Physics-informed machine learning, Digital twin, Thermal management},
  abstract = {The increasing workloads of Artificial Intelligence (AI) and Deep Learning (DL) have raised the computational demands in High-Performance Computing (HPC) clusters. Dense multi-GPU nodes generate concentrated heat, triggering hardware throttling and degrading cluster efficiency. This paper introduces ThermalODE, a physics-informed Ordinary Differential Equation (ODE) model trained on MIT Supercloud telemetry from dual-GPU NVIDIA Volta V100 nodes. Evaluation on 443.8 million unseen GPU states achieved a global Root Mean Square Error (RMSE) of 2.28 °C and Mean Absolute Error (MAE) of 1.45 °C. The calibrated model was integrated into a JIT-compiled cluster simulator to examine two scheduling policies. An experiment consisting of a synthetic workload of 1000 identical dual-GPU jobs was executed across eight cluster sizes (between 2 nodes and 256 nodes) under two cooling-coefficient scales (20% and 100%). For 20% cooling, the Standard (FCFS) policy had a mean execution time of 321.47 s and 498 throttled jobs. Thermal-aware placement resulted in zero jobs throttled, mean execution time was reduced to 299.97 s, and peak die temperatures were reduced by as much as 12.24 °C. Under the 100% cooling-coefficient scale, neither of the two policies throttled any jobs, but the thermal-aware placement still reduced peak temperatures by 8.96 °C at most. The decisions on node-placement directly affected the thermal behaviour in the simulation environment.}
}`;

const GithubIcon = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M12 2C6.477 2 2 6.477 2 12c0 4.42 2.865 8.166 6.839 9.489.5.092.682-.217.682-.482 0-.237-.008-.866-.013-1.7-2.782.603-3.369-1.34-3.369-1.34-.454-1.156-1.11-1.462-1.11-1.462-.908-.62.069-.608.069-.608 1.003.07 1.531 1.03 1.531 1.03.892 1.529 2.341 1.087 2.91.831.092-.646.35-1.086.636-1.336-2.22-.253-4.555-1.11-4.555-4.943 0-1.091.39-1.984 1.029-2.683-.103-.253-.446-1.27.098-2.647 0 0 .84-.269 2.75 1.025A9.578 9.578 0 0112 6.836c.85.004 1.705.114 2.504.336 1.909-1.294 2.747-1.025 2.747-1.025.546 1.379.203 2.394.1 2.647.64.699 1.028 1.592 1.028 2.683 0 3.842-2.339 4.687-4.566 4.935.359.309.678.919.678 1.852 0 1.336-.012 2.415-.012 2.743 0 .267.18.578.688.48C19.138 20.161 22 16.416 22 12c0-5.523-4.477-10-10-10z" />
  </svg>
);

interface HomeViewProps {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onNavigate: (view: 'CONFIG' | 'PHYSICS' | 'PREPROCESSING' | 'TRAINING' | 'DATASET') => void;
}

export default function HomeView({ theme, onToggleTheme, onNavigate }: HomeViewProps) {
  const [cite,setCite] = useState(false);
  const [copyLabel,setCopyLabel] = useState('Copy BibTeX');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [cloneCopied, setCloneCopied] = useState(false);
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const emailAddress = "saket.s.sontakke@gmail.com";

  const handleCopyEmail = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(emailAddress);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCopyClone = () => {
    navigator.clipboard.writeText(cloneCommand);
    setCloneCopied(true);
    setTimeout(() => setCloneCopied(false), 2000);
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    
    if (isDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isDropdownOpen]);

  return (
    <div className="flex flex-col min-h-screen w-full overflow-x-hidden">
      
      <Modal isOpen={cite} onClose={()=>setCite(false)} title="Cite ThermalODE">
        <div className="space-y-4 text-sm leading-relaxed">
          <p>If you use ThermalODE in your research, please cite our paper. Thank you for supporting our work.</p>
          <p className="font-semibold">ThermalODE: A physics-informed simulator for HPC clusters with dual-GPU NVIDIA V100 nodes</p>
          <p>Saket Sontakke, Taha Kapadia, Pranjal Vishwakarma, Akshat Srivastava, and Pratvina Talele</p>
          <p><em>Future Generation Computer Systems</em>, 190 (2027), 108976.</p>
          <a className="block text-blue-600 dark:text-blue-400 underline break-all" href={doi} target="_blank" rel="noopener noreferrer">{doi}</a>
          <div className="flex gap-3 items-center flex-wrap">
            <button className="bg-blue-600 text-white px-3 py-2 rounded-lg" onClick={async()=>{
              try {await navigator.clipboard.writeText(bibtex);setCopyLabel('Copied')}
              catch {setCopyLabel('Select the text below to copy')}
            }}>{copyLabel}</button>
            <a download="ThermalODE.bib" className="font-semibold" href={'data:application/x-bibtex;charset=utf-8,'+encodeURIComponent(bibtex)}>Download .bib</a>
          </div>
          <textarea aria-label="BibTeX citation" className="w-full bg-gray-100 dark:bg-slate-800 rounded-lg p-3 text-xs font-mono" rows={5} value={bibtex} readOnly onFocus={e=>e.target.select()}/>
        </div>
      </Modal>

      {/* Source Code / Download Modal */}
      <Modal 
        isOpen={isDownloadModalOpen} 
        title="Source Code & Simulator" 
        onClose={() => setIsDownloadModalOpen(false)}
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-slate-400">
            Download the Python sweep used for this simulator or visit the <a href={repository} target="_blank" rel="noopener noreferrer" className="underline text-blue-600 dark:text-blue-400">ThermalODE repository on GitHub</a>.
          </p>

          {/* Option 1: Standalone Script */}
          <div className="bg-gray-50 dark:bg-slate-800/50 p-4 rounded-xl border border-gray-200 dark:border-slate-700">
            <h4 className="font-semibold text-gray-900 dark:text-white flex items-center gap-2 mb-3">
              <Download className="w-4 h-4 text-blue-600 dark:text-blue-400" /> 
              Standalone Script
            </h4>

            <div className="flex flex-col gap-2 mb-4">
              <a 
                href="/api/reference" 
                download 
                className="group flex items-center justify-between p-2 rounded-lg bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-700 hover:border-blue-400 dark:hover:border-blue-500 transition-colors"
              >
                <span className="text-sm font-mono text-gray-700 dark:text-slate-300 break-all">04_synthetic_thermal_simulator_sweep.py</span>
                <ExternalLink className="w-3 h-3 text-gray-400 group-hover:text-blue-500" />
              </a>

              <a 
                href="/api/reference?requirements=1" 
                download 
                className="group flex items-center justify-between p-2 rounded-lg bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-700 hover:border-blue-400 dark:hover:border-blue-500 transition-colors"
              >
                <span className="text-sm font-mono text-gray-700 dark:text-slate-300">requirements.txt</span>
                <ExternalLink className="w-3 h-3 text-gray-400 group-hover:text-blue-500" />
              </a>
            </div>

            <div className="bg-blue-50/50 dark:bg-blue-900/20 p-2.5 rounded-lg border border-blue-100 dark:border-blue-800/30">
              <p className="text-[11px] uppercase tracking-wider font-bold text-blue-600 dark:text-blue-400 mb-1 flex items-center gap-1">
                <Terminal className="w-3 h-3" /> Install Dependencies
              </p>
              <code className="text-[13px] text-gray-600 dark:text-slate-400 font-mono leading-relaxed">
                pip install -r requirements.txt
              </code>
            </div>
          </div>

          {/* Option 2: Clone Repo */}
          <div className="bg-gray-50 dark:bg-slate-800/50 p-3 rounded-xl border border-gray-200 dark:border-slate-700">
            <h4 className="font-semibold text-gray-900 dark:text-white flex items-center gap-2 mb-2">
              <Terminal className="w-4 h-4 text-blue-600 dark:text-blue-400" /> Clone Repository
            </h4>
            <div className="flex items-center justify-between bg-white dark:bg-slate-900 rounded-lg p-2 border border-gray-200 dark:border-slate-600">
              <code className="text-xs text-gray-800 dark:text-slate-300 truncate select-all font-mono">
                {cloneCommand}
              </code>
              <button
                onClick={handleCopyClone}
                className="ml-2 p-1.5 hover:bg-gray-200 dark:hover:bg-slate-700 rounded-md transition-colors text-gray-500 dark:text-slate-400 flex-shrink-0"
                title="Copy clone command"
              >
                {cloneCopied ? (
                  <Check className="w-4 h-4 text-green-500" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

        </div>
      </Modal>

      <header className="px-3 py-3 sm:px-6 sm:py-4 flex justify-between items-center border-b border-gray-200 dark:border-slate-800 bg-white/50 dark:bg-slate-900/50 backdrop-blur-md sticky top-0 z-20">
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <h1 className="text-2xl sm:text-2xl font-bold tracking-tight">Thermal<span className="text-blue-600 dark:text-blue-500">ODE</span></h1>
        </div>
        
        <div className="flex items-center gap-3 sm:gap-5">
            
          {/* Added Source Code / Download Button */}
          <button 
            aria-label="Source Code" onClick={() => setIsDownloadModalOpen(true)}
            className="flex items-center gap-1.5 text-sm font-semibold text-gray-600 hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400 transition-colors cursor-pointer outline-none shrink-0"
          >
            <Download className="w-5 h-5 sm:w-5 sm:h-5" />
            <span className="hidden sm:inline">Source Code</span>
          </button>

          {/* Enhanced Dropdown Contact Us */}
          <div className="relative shrink-0" ref={dropdownRef}>
            <button 
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              className="flex items-center gap-1.5 text-sm font-semibold text-gray-600 hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400 transition-colors cursor-pointer outline-none"
            >
              <Mail className="w-5 h-5 sm:w-5 sm:h-5" />
              <span className="hidden sm:inline">Contact Us</span>
              <ChevronDown className={`hidden sm:block w-4 h-4 transition-transform duration-200 ${isDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {/* Dropdown Menu */}
            {isDropdownOpen && (
              <div className="absolute top-full right-0 mt-3 w-72 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-gray-200 dark:border-slate-700 p-3 z-50 transform origin-top-right transition-all">
                <p className="text-xs text-gray-500 dark:text-slate-400 mb-2 font-medium px-1">Send us an email at:</p>
                
                <div className="flex items-center justify-between bg-gray-50 dark:bg-slate-900/50 rounded-lg p-2 border border-gray-200 dark:border-slate-700">
                  <span className="text-sm font-medium text-gray-800 dark:text-slate-200 truncate select-all">
                    {emailAddress}
                  </span>
                  
                  <button
                    onClick={handleCopyEmail}
                    className="ml-2 p-1.5 hover:bg-gray-200 dark:hover:bg-slate-700 rounded-md transition-colors text-gray-500 dark:text-slate-400 flex-shrink-0"
                    title="Copy email address"
                  >
                    {copied ? (
                      <Check className="w-4 h-4 text-green-500" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {/* Added Google Form Section */}
                <div className="mt-3 pt-3 border-t border-gray-100 dark:border-slate-700">
                  <p className="text-xs text-gray-500 dark:text-slate-400 mb-2 font-medium px-1">Or fill out our form:</p>
                  <a 
                    href="https://forms.gle/rYJ5BWJCB5mXsbgK6" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 w-full bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/30 dark:hover:bg-blue-900/50 text-blue-600 dark:text-blue-400 text-sm font-medium py-2 px-3 rounded-lg transition-colors border border-blue-100 dark:border-blue-800/50"
                  >
                    <ExternalLink className="w-4 h-4" />
                    Submit Google Form
                  </a>
                </div>

              </div>
            )}
          </div>

          <div className="w-px h-4 sm:h-5 bg-gray-300 dark:bg-slate-700 hidden sm:block shrink-0"></div>

          <a href={repository} aria-label="GitHub repository" target="_blank" rel="noopener noreferrer" className="text-gray-500 hover:text-gray-900 dark:text-slate-400 dark:hover:text-white transition-colors shrink-0">
            <GithubIcon className="w-6 h-6 sm:w-7 sm:h-7" />
          </a>
          
          <button onClick={onToggleTheme} className="p-1.5 sm:p-2 bg-gray-200 dark:bg-slate-800 rounded-lg text-gray-700 dark:text-slate-300 hover:bg-gray-300 dark:hover:bg-slate-700 transition-colors shrink-0">
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          
        </div>
      </header>

      <main className="flex-1 flex flex-col justify-center p-4 py-8 sm:p-6 lg:p-8 w-full max-w-[90rem] mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 xl:gap-16 items-center w-full max-w-7xl mx-auto my-auto">
          
          <div className="space-y-5 sm:space-y-6 text-left lg:ml-0 xl:ml-7 mt-4 lg:-mt-14">
            <h2 className="text-3xl sm:text-4xl md:text-5xl lg:text-[3rem] xl:text-[3.1rem] font-extrabold tracking-tight leading-[1.15]">
              A physics-informed simulator for HPC clusters with dual-GPU NVIDIA V100 nodes
            </h2>
            <div className="pt-2">
              <button 
                onClick={() => onNavigate('CONFIG')} 
                className="group inline-flex items-center justify-center w-full sm:w-auto gap-2 sm:gap-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-base sm:text-lg px-6 sm:px-8 py-3.5 sm:py-4 rounded-2xl shadow-lg shadow-blue-500/30 transition-all hover:-translate-y-1"
              >
                Launch Dashboard 
                <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6 group-hover:translate-x-1 transition-transform" />
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:gap-4 w-full">
            
            <button 
              onClick={() => onNavigate('PHYSICS')} 
              className="group flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4 text-left bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 hover:border-amber-400 dark:hover:border-amber-500 p-4 sm:p-5 rounded-2xl shadow-sm hover:shadow-md transition-all w-full"
            >
              <div className="bg-amber-100 dark:bg-amber-900/30 p-3 rounded-xl text-amber-600 dark:text-amber-400 group-hover:scale-110 transition-transform shrink-0 self-start sm:self-auto">
                <TbMathFunction className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-bold mb-1">Physics & ODE Engine</h3>
                <p className="text-gray-600 dark:text-slate-400 text-sm leading-snug">Deep dive into the two-mass thermal model equations and how the simulation calculates temperature delta.</p>
              </div>
            </button>

            <button 
              onClick={() => onNavigate('PREPROCESSING')} 
              className="group flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4 text-left bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500 p-4 sm:p-5 rounded-2xl shadow-sm hover:shadow-md transition-all w-full"
            >
              <div className="bg-indigo-100 dark:bg-indigo-900/30 p-3 rounded-xl text-indigo-600 dark:text-indigo-400 group-hover:scale-110 transition-transform shrink-0 self-start sm:self-auto">
                <Filter className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-bold mb-1">Data Preprocessing</h3>
                <p className="text-gray-600 dark:text-slate-400 text-sm leading-snug">Pipeline from raw telemetry CSVs to PyTorch-ready ODE tensors and PINN prior extraction.</p>
              </div>
            </button>

            <button 
              onClick={() => onNavigate('TRAINING')} 
              className="group flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4 text-left bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 hover:border-emerald-400 dark:hover:border-emerald-500 p-4 sm:p-5 rounded-2xl shadow-sm hover:shadow-md transition-all w-full"
            >
              <div className="bg-emerald-100 dark:bg-emerald-900/30 p-3 rounded-xl text-emerald-600 dark:text-emerald-400 group-hover:scale-110 transition-transform shrink-0 self-start sm:self-auto">
                <ChartLine className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-bold mb-1">Model Calibration</h3>
                <p className="text-gray-600 dark:text-slate-400 text-sm leading-snug">Explore how we utilized PyTorch and gradient descent to fit our ODE parameters to real-world hardware.</p>
              </div>
            </button>

            <button 
              onClick={() => onNavigate('DATASET')} 
              className="group flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4 text-left bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 hover:border-purple-400 dark:hover:border-purple-500 p-4 sm:p-5 rounded-2xl shadow-sm hover:shadow-md transition-all w-full"
            >
              <div className="bg-purple-100 dark:bg-purple-900/30 p-3 rounded-xl text-purple-600 dark:text-purple-400 group-hover:scale-110 transition-transform shrink-0 self-start sm:self-auto">
                <Database className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-bold mb-1">MIT Supercloud Dataset</h3>
                <p className="text-gray-600 dark:text-slate-400 text-sm leading-snug">Learn about the MIT Supercloud dataset that made this project possible, featuring dual-V100 telemetry.</p>
              </div>
            </button>
            
          </div>

        </div>
      </main>

      <button
        type="button"
        aria-label="Cite ThermalODE"
        title="Cite ThermalODE"
        onClick={() => { setCite(true); setCopyLabel('Copy BibTeX'); }}
        className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-30 flex size-12 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-500 cursor-pointer"
      >
        <Quote size={21} aria-hidden="true" />
      </button>
    </div>
  );
}