// run-2a.mjs = run-four.mjs (the same-JSON bench harness) with one change: an item with planner:'off' runs with the planner switched off (EXPLANATION_PLANNER not 'jev').
import fs from 'node:fs';
let t = fs.readFileSync('C:/s/same-json-run/four/run-four.mjs', 'utf8');
const needle = "EXPLANATION_PLANNER: 'jev'";
if (t.split(needle).length !== 2) { console.error('needle count ' + (t.split(needle).length - 1)); process.exit(1); }
t = t.replace(needle, "EXPLANATION_PLANNER: item.planner === 'off' ? 'off' : 'jev'");
t = '// M3a bench: run-four.mjs plus item.planner:off. Arms: before = M2 tip 547ac84d8, after = M3a tip.\n' + t;
fs.writeFileSync('C:/s/same-json-run/task2a/run-2a.mjs', t);
console.log('ok');
