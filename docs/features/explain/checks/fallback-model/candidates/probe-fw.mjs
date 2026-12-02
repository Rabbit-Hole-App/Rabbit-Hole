// Task B stage 1: does each Fireworks model id of the key's list accept the fast chain's request shape as it is?
// The shape stepRequest builds for a Fireworks step (explanation-fast-chain.js:142-153 on main 95e62082a): stream true, max_tokens, reasoning_effort 'low',
// temperature 0, seed 7, a system and a user message, response_format json_schema strict. Here with a tiny schema and question, so the cost is a few tokens.
// Reads FIREWORKS_API_KEY by name from small-deploy/.env and never prints it. usage: node probe-fw.mjs > probe-fw.out
import fs from 'node:fs';
const line = fs.readFileSync('C:/Users/cyudhist/Desktop/workspace/small-deploy/.env', 'utf8').split(/\r?\n/).find(l => /^\s*FIREWORKS_API_KEY\s*=/.test(l));
const key = line.replace(/^\s*FIREWORKS_API_KEY\s*=\s*/, '').replace(/^["']|["']$/g, '').trim();
const scrub = s => String(s).split(key).join('<key>');
// Fireworks serverless prices, USD per 1M tokens (input, output), read 2026-12-02 from each model's page on fireworks.ai/models ("Available Serverless").
const PRICE = { 'deepseek-v4p1-flash': [0.3, 1.2], 'deepseek-v4p1-flash-1017': [0.3, 1.2], 'ember-1': [3, 15], 'glm-5p3': [1.4, 4.4], 'glm-5p3-flash': [0.15, 0.5], 'hy4-flash': [0.07, 0.281],
  inkling: [1, 4.05], 'inkling-2-mini': [0.15, 0.5], 'inkling-2-small': [0.3, 1], 'kimi-k3': [3, 15], 'kimi-k3p1-pro': [2, 10], 'minimax-m3': [0.3, 1.2], 'minimax-m3p1-flash': [0.15, 0.6],
  'muse-spark-open': [1.25, 4.25], 'nemotron-3-ultra-nvfp4': [0.6, 2.4], 'nemotron-lightning-3p5-30b-a3b': [0.05, 0.2], 'qwen3p8-2p4t-a95b': [2, 6], 'qwen3p8-max': [2, 6], 'qwen4-max': [1.5, 4.5], rune: [0.042, 0] };
const schema = { type: 'object', properties: { title: { type: 'string' }, body: { type: 'string' } }, required: ['title', 'body'], additionalProperties: false };
let total = 0;
for (const id of Object.keys(PRICE)) {
  const model = `accounts/fireworks/models/${id}`;
  const req = { model, stream: true, max_tokens: 1000, reasoning_effort: 'low', temperature: 0, seed: 7,
    messages: [{ role: 'system', content: 'You write a very short explanation card as JSON.' }, { role: 'user', content: 'Why is the sky blue? One sentence.' }],
    response_format: { type: 'json_schema', json_schema: { name: 'make_explanation', strict: true, schema } } };
  const t0 = performance.now();
  let status = 0, err = null, content = '', finish = null, usage = null;
  try {
    const r = await fetch('https://api.fireworks.ai/inference/v1/chat/completions', { method: 'POST', signal: AbortSignal.timeout(30000), headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: JSON.stringify(req) });
    status = r.status;
    const text = await r.text();
    if (!r.ok) err = scrub(text.slice(0, 400));
    else for (const l of text.split('\n')) if (l.startsWith('data:') && !l.includes('[DONE]')) { try { const j = JSON.parse(l.slice(5)); const c = j.choices?.[0]; content += c?.delta?.content ?? ''; if (c?.finish_reason) finish = c.finish_reason; if (j.usage) usage = j.usage; } catch { /* partial */ } }
  } catch (e) { err = scrub(e.message); }
  const ms = Math.round(performance.now() - t0);
  let valid = false; try { const o = JSON.parse(content); valid = typeof o?.title === 'string' && typeof o?.body === 'string' && Object.keys(o).length === 2; } catch { /* not JSON */ }
  const [pi, po] = PRICE[id], cost = usage ? (usage.prompt_tokens * pi + Math.max(usage.completion_tokens ?? 0, (usage.total_tokens ?? 0) - (usage.prompt_tokens ?? 0)) * po) / 1e6 : 0;
  total += cost;
  console.log(JSON.stringify({ id, status, ms, finish, validJson: valid, usage, costUsd: +cost.toFixed(6), error: err, content: content.slice(0, 200) }));
}
console.log(`TOTAL probe cost US$${total.toFixed(5)} (from each answer's usage and the page prices)`);
