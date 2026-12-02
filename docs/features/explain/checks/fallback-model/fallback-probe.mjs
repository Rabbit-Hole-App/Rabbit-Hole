// One chat call to the Fireworks fallback model with the bench key, plus one read of the key's model list (no generation).
// Reads FIREWORKS_API_KEY by name from small-deploy/.env and never prints it.
import fs from 'node:fs';
const ENV_FILE = 'C:/Users/cyudhist/Desktop/workspace/small-deploy/.env';
const line = fs.readFileSync(ENV_FILE, 'utf8').split(/\r?\n/).find(l => /^\s*FIREWORKS_API_KEY\s*=/.test(l));
if (!line) { console.error('FIREWORKS_API_KEY not in .env'); process.exit(2); }
const key = line.replace(/^\s*FIREWORKS_API_KEY\s*=\s*/, '').replace(/^["']|["']$/g, '').trim();
const MODEL = 'accounts/fireworks/models/gpt-oss-120b';
const when = new Date().toLocaleString('en-US', { timeZone: 'America/Los_Angeles' }) + ' PT';
const scrub = s => s.split(key).join('<key>');

const r = await fetch('https://api.fireworks.ai/inference/v1/chat/completions', {
  method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
  body: JSON.stringify({ model: MODEL, messages: [{ role: 'user', content: 'Say OK.' }], max_tokens: 16, reasoning_effort: 'low' }),
});
console.log(`chat ${MODEL} at ${when}: HTTP ${r.status}`);
console.log(scrub((await r.text()).slice(0, 600)));

const m = await fetch('https://api.fireworks.ai/inference/v1/models', { headers: { authorization: `Bearer ${key}` } });
const body = await m.text();
console.log(`models list: HTTP ${m.status}`);
try {
  const ids = (JSON.parse(body).data ?? []).map(x => x.id).sort();
  console.log(`${ids.length} ids:`); for (const id of ids) console.log('  ' + id);
} catch { console.log(scrub(body.slice(0, 600))); }
