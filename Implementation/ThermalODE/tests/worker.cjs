const ts = require('typescript');
const fs = require('node:fs');
const assert = require('node:assert/strict');
require.extensions['.ts'] = (module, path) => module._compile(ts.transpileModule(fs.readFileSync(path,'utf8'), {
  compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true}
}).outputText, path);
const {generateJobs,defaults,ticks} = require('../src/lib/simulator/synthetic.ts');
global.self = {};
require('../src/lib/simulator/worker.ts');
const send = (type,payload) => self.onmessage({data:{type,payload}});
async function run(config) {
  const jobs = generateJobs({...defaults,...config});
  const payload = {...config,jobs};
  let snapshot;
  self.postMessage = message => {if (message.state) snapshot=structuredClone(message.state)};
  await send('INIT', structuredClone(payload));
  await send('START',{mode:config.mode,isLockstep:true});
  await send('TICK_CHUNK',{ticks:1e7});
  await send('GET_FULL_STATE');
  const result = snapshot;
  const complete = new Promise(resolve => {
    self.postMessage = message => {if (message.type==='SIMULATION_COMPLETE') resolve(message.state)};
  });
  await send('INIT', structuredClone(payload));
  await send('SKIP_TO_END',payload);
  assert.deepEqual(await complete,result);
  if (result.time_elapsed_sec < 100) {
    const exported = new Promise(resolve => {
      self.postMessage = message => {if(message.type==='EXPORT_COMPLETE') resolve(message.payload.blobs)};
    });
    await send('RUN_EXPORT',structuredClone(payload));
    const blobs = await exported;
    for (const node of result.nodes) {
      const rows = (await blobs[node.id].text()).trim().split('\n').slice(1);
      assert.equal(rows.length,ticks(result.time_elapsed_sec));
      assert.equal(rows.at(-1).split(',')[1],node.T_die_0.toFixed(2));
    }
  }
  return {arrivals:jobs.map(j=>j.timeArrived),...result,chart_data:undefined};
}
(async()=>{
  assert.equal(ticks(.055),0);
  assert.equal(ticks(.275),2);
  const results=[];
  for(const config of JSON.parse(fs.readFileSync(0,'utf8'))) results.push(await run(config));
  console.log(JSON.stringify(results));
})();
