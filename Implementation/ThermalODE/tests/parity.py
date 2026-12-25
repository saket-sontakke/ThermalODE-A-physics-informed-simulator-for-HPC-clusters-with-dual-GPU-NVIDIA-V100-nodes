"""Run from the project root after npm ci and installing reference/requirements.txt."""
import importlib, json, subprocess, sys
from pathlib import Path
import numpy as np

sys.path.insert(0, str(Path("reference").resolve()))
ref = importlib.import_module(next(Path("reference").glob("04*.py")).stem)
cases = []
for mode in ref.Config.SCHEDULERS:
    for nodes, cooling, ambient, jobs, gpus, power, duration, interval, jitter, seed, projection, horizon in [
        (2, 20, 30, 6, 2, 300, 300, 330, 0, 42, 300, 400),
        (2, 100, 31, 12, 1, 210.1, 4, 0.7, 0.5, 42, 232, 4),
        (1, 20, 45, 4, 2, 390, 500, 0, 0, 42, 300, 3),
        (2, 20, 45, 6, 2, 1450, 9, 2, 1, 2**35+7, 200, 2),
        (1, 100, 20, 3, 1, 300, .055, .275, 0, 42, 100, .11),
    ]:
        cases.append(dict(mode=mode,nodeCount=nodes,coolingEfficiencyPct=cooling,ambientTemp=ambient,
            jobs=jobs,gpus=gpus,power=power,duration=duration,interval=interval,jitter=jitter,seed=seed,
            projectionPower=projection,horizon=horizon))
actual = json.loads(subprocess.check_output(['node','tests/worker.cjs'],input=json.dumps(cases),text=True))
def check(x,y):
    np.testing.assert_allclose(x,y,rtol=1e-11,atol=1e-10)
for cfg, web in zip(cases,actual,strict=True):
    ref.Config.AMBIENT_TEMP_C=cfg['ambientTemp']
    ref.Config.PROJECTION_SECONDS=cfg['horizon']
    ref.Config.PROJECTION_POWER=cfg['projectionPower']
    phys, params = ref.build_physics_params(cfg['coolingEfficiencyPct'])
    jobs = ref.generate_synthetic_jobs(cfg['jobs'],cfg['power'],cfg['duration'],cfg['interval'],cfg['gpus'],phys['DT'],cfg['jitter'],cfg['seed'])
    check(web['arrivals'],[j['timeArrived'] for j in jobs])
    result=ref.run_simulation(cfg['mode'],jobs,cfg['nodeCount'],phys,params)
    agg=result['agg']
    check(web['time_elapsed_sec'],agg['simulated_makespan_sec'])
    assert web['jobs_completed']==agg['completed_jobs'] and web['jobs_failed']==agg['failed_jobs']
    for key in ('die','sink'):
        check([[p[key+'0'],p[key+'1']] for p in web['peaks']],result['node_peak_'+key])
    for a,b in zip(web['dispatch'],result['dispatch_log'],strict=True):
        assert a['job_id']==b['job_id']
        for k in b.keys()-{'job_id'}: check(a[k],b[k])
    for jid,job in result['unique_jobs'].items():
        rows=[r for r in web['completed_stats'] if r['job_id']==jid]
        assert len(rows)==cfg['gpus']
        for k in ('wait_time_sec','execution_time_sec','assignment_temp_C','node_number','mean_temp_C','temp_std_dev_C'):
            check(np.mean([r[k] for r in rows]),job[k])
        check(sum(r['throttle_time_sec'] for r in rows),job['throttle_gpu_s'])
        check(min(r['min_temp_C'] for r in rows),job['min_temp_C'])
        check(max(r['max_temp_C'] for r in rows),job['max_temp_C'])
    print(cfg['mode'],agg['completed_jobs'], 'completed,',agg['failed_jobs'],'failed,',agg['throttle_gpu_s'],'GPU-s throttled')
print('All',len(cases),'cases passed')
