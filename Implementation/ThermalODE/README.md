# ThermalODE synthetic simulator

Use Node.js 22 or 24 and npm. Run the commands from the folder containing package.json.

```sh
npm ci
npm run dev
```

Open http://localhost:3000, choose Launch Dashboard, configure the experiment, then choose Open simulation dashboard. Start plays the simulation. Skip to End computes the same end state without real-time playback. Use Reset to rerun the same arrivals. For a production build use `npm run build` followed by `npm start`.

## Experiments

- Each job draws 300 W per GPU for a nominal 300 s by default. The interval of 330 s separates arrivals. It includes the nominal work time. With zero jitter there is no random operation.
- Positive jitter uses the NumPy default_rng PCG64 sequence for nonnegative safe integer seeds. Each interarrival delay is sampled uniformly within the specified range. Jitter cannot exceed the interval. Both schedulers and all exports reuse the same jobs.
- The 0.11 s timestep and calibrated coefficients match the supplied 04 script. Temperatures start at ambient. Job durations and arrival times round to the nearest tick with ties to even. The projection horizon rounds down. A 300 s job takes 2,727 ticks or 299.97 s without throttling.
- Standard uses the first feasible placement in node and GPU order. Thermal-aware forecasts every feasible placement at the configured projection power and minimizes the time-average projected temperature. For paired jobs this is the maximum die temperature at each tick. The first minimum wins. Both policies honor FIFO arrival order.
- The initial configuration and Reset to defaults use all eight node counts (2 through 256 in powers of two), both cooling levels (20% and 100%) and A/B comparison from script 04. The individual dashboard opens on 2 nodes at 20% cooling. Comma-separated lists produce every combination. The dashboard selector resets the selected run. Run all and export ZIP computes the sweep separately and includes a summary, per-GPU records, dispatch evidence and node peaks.
- Full-resolution exports include every step for every node. At default workload length this is about three million rows per node. Use sampled exports for large runs. Available browser memory, disk quota, and ZIP size limits constrain full-resolution output.

## Verification

The web app needs no Python runtime, public directory or input files. The original Python simulator is in reference. To compare the worker with the script from the project root, use Python 3.12 after installing the npm dependencies.

```sh
python -m pip install -r reference/requirements.txt
python tests/parity.py
```

The tests cover both policies, seeded jitter, concurrent single-GPU jobs, paired shutdown, throttling, timing, node peaks, placement ranks, lockstep playback, skip and short high-resolution exports.

The dataset and calibration pages describe model training only. The optional training charts read a local training_log.csv selected on the calibration page. The original log was absent from the supplied archive. It is never used by the scheduler.
