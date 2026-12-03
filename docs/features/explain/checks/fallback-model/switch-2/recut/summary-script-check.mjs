// r175 guard 3a addition (no provider call): summaryRequest and scriptRequest for one fixed input on two trees, on every step of the profiles they use
// (summary: fireworks-low and google-low, both orders; script: SCRIPT_PROFILE). Required: every request string byte-identical.
// usage: node summary-script-check.mjs <rootA> <rootB>
const [rootA, rootB] = process.argv.slice(2);
const load = async root => {
  const imp = p => import('file:///' + root + '/packages/control-plane/src/' + p);
  const [models, summary, audio] = await Promise.all([imp('explanation-models.js'), imp('explanation-summary.js'), imp('explanation-audio.js')]);
  return { models, summary, audio };
};
const title = 'Why the sky is blue';
const body = 'Sunlight is a mix of colours. Air molecules scatter short wavelengths, around 450 nm, about 5.5 times more than red light at 700 nm (Rayleigh scattering goes as 1/wavelength^4).\n\n```diagram\n{"version":1,"kind":"flow","nodes":[{"id":"a","label":"Sunlight"},{"id":"b","label":"Scattering"}],"edges":[{"from":"a","to":"b"}]}\n```\n\nSo the sky looks blue at noon and red at sunset.';
const requestsOf = async root => {
  const { models, summary, audio } = await load(root), out = {};
  const steps = profile => models.chainSteps(models.resolveExplanationProfile(profile).roles.author);
  for (const profile of ['fireworks-low', 'google-low']) for (const step of steps(profile)) out[`summary ${profile} ${step.provider}`] = JSON.stringify(summary.summaryRequest(step, { title, body }));
  const input = audio.scriptInputOf({ title, body, depth: 'balanced', question: 'why is the sky blue?' });
  for (const step of steps(audio.SCRIPT_PROFILE)) out[`script ${audio.SCRIPT_PROFILE} ${step.provider}`] = JSON.stringify(audio.scriptRequest(step, input));
  return out;
};
const a = await requestsOf(rootA), b = await requestsOf(rootB);
const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])], differ = keys.filter(k => a[k] !== b[k]);
for (const k of keys) console.log(`${a[k] === b[k] ? 'same  ' : 'DIFFER'} ${k} (${JSON.parse(a[k] ?? '{}').model ?? '-'} | ${JSON.parse(b[k] ?? '{}').model ?? '-'}, ${a[k]?.length ?? 0} | ${b[k]?.length ?? 0} chars)`);
console.log(`SUMMARY ${differ.length ? 'FAIL' : 'PASS'}: summaryRequest/scriptRequest byte-identical ${keys.length - differ.length}/${keys.length}${differ.length ? `; differ: ${differ.join(', ')}` : ''}`);
process.exit(differ.length ? 1 : 0);
