import {readFile} from 'node:fs/promises';
import path from 'node:path';

export async function GET(request: Request) {
  const requirements = new URL(request.url).searchParams.has('requirements');
  const name = requirements ? 'requirements.txt' : '04_synthetic_thermal_simulator_sweep.py';
  const body = requirements
    ? await readFile(path.join(process.cwd(),'reference/requirements.txt'),'utf8')
    : await readFile(path.join(process.cwd(),'reference/04_synthetic_thermal_simulator_sweep.py'),'utf8');
  return new Response(body, {headers:{'Content-Type':'text/plain; charset=utf-8','Content-Disposition':'attachment; filename="'+name+'"'}});
}
