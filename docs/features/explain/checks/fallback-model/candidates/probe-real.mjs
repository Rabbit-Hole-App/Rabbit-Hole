// Task B stage 2: the request main builds for the fallback step (captured by fb-run.mjs --capture: requests/<ask>.json), sent as it is with only the model id
// changed, to each Fireworks model priced in gpt-oss-120b's band. Two asks: a planned one (task2a-128, block-stack) and a no-plan one (task2a-136, the
// largest schema). Records HTTP status, ms to the last byte, finish reason, whether the answer parses as JSON with the schema's required top-level fields,
// usage and cost at the page price. No deadline here (production's Fireworks deadline is 8 s; the ms say which would pass it).
import fs from 'node:fs';
const line = fs.readFileSync('C:/Users/cyudhist/Desktop/workspace/small-deploy/.env', 'utf8').split(/\r?\n/).find(l => /^\s*FIREWORKS_API_KEY\s*=/.test(l));
const key = line.replace(/^\s*FIREWORKS_API_KEY\s*=\s*/, '').replace(/^["']|["']$/g, '').trim();
const scrub = s => String(s).split(key).join('<key>');
const PRICE = { 'deepseek-v4p1-flash': [0.3, 1.2], 'deepseek-v4p1-flash-1017': [0.3, 1.2], 'glm-5p3-flash': [0.15, 0.5], 'hy4-flash': [0.07, 0.281], 'inkling-2-mini': [0.15, 0.5], 'inkling-2-small': [0.3, 1],
  'minimax-m3': [0.3, 1.2], 'minimax-m3p1-flash': [0.15, 0.6], 'nemotron-lightning-3p5-30b-a3b': [0.05, 0.2] };
let total = 0;
for (const ask of ['task2a-128', 'task2a-136']) {
  const base = JSON.parse(fs.readFileSync(`requests/${ask}.json`, 'utf8')), required = base.response_format.json_schema.schema.required ?? [];
  for (const id of Object.keys(PRICE)) {
    const t0 = performance.now();
    let status = 0, err = null, content = '', finish = null, usage = null, firstByte = null;
    try {
      const r = await fetch('https://api.fireworks.ai/inference/v1/chat/completions', { method: 'POST', signal: AbortSignal.timeout(90000), headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: JSON.stringify({ ...base, model: `accounts/fireworks/models/${id}` }) });
      status = r.status; firstByte = Math.round(performance.now() - t0);
      const text = await r.text();
      if (!r.ok) err = scrub(text.slice(0, 600));
      else for (const l of text.split('\n')) if (l.startsWith('data:') && !l.includes('[DONE]')) { try { const j = JSON.parse(l.slice(5)); const c = j.choices?.[0]; content += c?.delta?.content ?? ''; if (c?.finish_reason) finish = c.finish_reason; if (j.usage) usage = j.usage; } catch { /* partial */ } }
    } catch (e) { err = scrub(e.message); }
    const ms = Math.round(performance.now() - t0);
    let parses = false, hasRequired = false; try { const o = JSON.parse(content); parses = !!o && typeof o === 'object'; hasRequired = parses && required.every(k => k in o); } catch { /* not JSON */ }
    const [pi, po] = PRICE[id], cost = usage ? (usage.prompt_tokens * pi + Math.max(usage.completion_tokens ?? 0, (usage.total_tokens ?? 0) - (usage.prompt_tokens ?? 0)) * po) / 1e6 : 0;
    total += cost;
    console.log(JSON.stringify({ ask, id, status, firstByteMs: firstByte, ms, finish, parses, hasRequired, usage, costUsd: +cost.toFixed(6), error: err, head: content.slice(0, 160) }));
  }
}
console.log(`TOTAL stage-2 cost US$${total.toFixed(5)} (from each answer's usage and the page prices)`);
