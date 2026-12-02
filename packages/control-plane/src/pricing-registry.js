// The ONE runtime price registry (owner credits brief 2026-10-23). Keyed by provider, exact model, billing category and service
// tier; every charge record stores PRICE_VERSION. Rates are provider list prices in USD and stay server side: people see credits.
// Accounting is integer micro-USD. 1 USD = 100 credits = 1,000,000 micros, so 1 credit = 10,000 micros.
// A leaf module: it imports nothing, so ledger, models and estimates can all read it.
//
// status: 'verified' (stated by the provider's official pricing page or the owner's rate table; see source and retrieved on the
//         row), 'estimate' (a published approximation that is not the bill, with its basis in note) or 'unverified' (kept from
//         the repo, but no official figure could be retrieved; used only to bound or estimate, never presented as measured).
// Anthropic output_tokens already includes thinking, so thinking has no row of its own there; Google bills thinking as text
// output ('output_text'). Cache read/write rows are priced on top of input_tokens, which excludes them.
export const PRICE_VERSION = '2026-10-23.1';

export const PER = Object.freeze({ mtok: 1e6, mbyte: 1e6, hour: 3600, minute: 60, request: 1 });
const VERIFIED = 'verified', UNVERIFIED = 'unverified', ESTIMATE = 'estimate';
const OWNER = 'owner rate table 2026-10-23';
const ANTHROPIC_PRICING = 'https://platform.claude.com/docs/en/about-claude/pricing', ANTHROPIC_FAST = 'https://platform.claude.com/docs/en/build-with-claude/fast-mode';
const OPENAI_PRICING = 'https://developers.openai.com/api/docs/pricing', EXA_PRICING = 'https://exa.ai/pricing', BEDROCK_PRICING = 'https://aws.amazon.com/bedrock/pricing/';
const RETRIEVED = '2026-10-23';

// [provider, model, tier, category, usd, per, status, note, source]. retrieved is the day an official page was read (null for the owner table).
const ROWS = [];
const row = (provider, model, tier, category, usd, per, status, note = null, source = OWNER, retrieved = RETRIEVED) => ROWS.push({ provider, model, tier, category, usd, per, status, note, source, retrieved: /^https/.test(source) ? retrieved : null });

// Anthropic: every figure is on the official pricing page (read 2026-10-23): a 5-minute write is 1.25x input, a 1-hour write 2x,
// a read 0.1x (0.05x on Opus 5.5 and Sonnet 5.5, so $0.20 and $0.10; Sonnet 5.5 was $0.20 until 2026-10-07). Fast mode is its own
// tier: $8/$40 on Opus 5.5 and $10/$50 on Opus 5, with the caching multipliers applied on top of the fast input price.
function anthropic(model, input, output, readMultiplier, fastRates = null) {
  row('anthropic', model, 'standard', 'input', input, PER.mtok, VERIFIED);
  row('anthropic', model, 'standard', 'output', output, PER.mtok, VERIFIED);
  row('anthropic', model, 'standard', 'cache_read', input * readMultiplier, PER.mtok, VERIFIED, `${readMultiplier}x input`, ANTHROPIC_PRICING);
  row('anthropic', model, 'standard', 'cache_write_5m', input * 1.25, PER.mtok, VERIFIED, '1.25x input', ANTHROPIC_PRICING);
  row('anthropic', model, 'standard', 'cache_write_1h', input * 2, PER.mtok, VERIFIED, '2x input', ANTHROPIC_PRICING);
  if (!fastRates) return;
  const [fastInput, fastOutput] = fastRates;
  const note = 'fast mode: caching multipliers apply on top of the fast input price';
  row('anthropic', model, 'fast', 'input', fastInput, PER.mtok, VERIFIED, null, ANTHROPIC_FAST);
  row('anthropic', model, 'fast', 'output', fastOutput, PER.mtok, VERIFIED, null, ANTHROPIC_FAST);
  row('anthropic', model, 'fast', 'cache_read', fastInput * readMultiplier, PER.mtok, VERIFIED, note, ANTHROPIC_FAST);
  row('anthropic', model, 'fast', 'cache_write_5m', fastInput * 1.25, PER.mtok, VERIFIED, note, ANTHROPIC_FAST);
  row('anthropic', model, 'fast', 'cache_write_1h', fastInput * 2, PER.mtok, VERIFIED, note, ANTHROPIC_FAST);
}
anthropic('claude-opus-5', 5, 25, 0.1, [10, 50]);
anthropic('claude-opus-5-5', 4, 20, 0.05, [8, 40]);
anthropic('claude-sonnet-5', 2, 10, 0.1); // its own row: Sonnet 5 keeps its rate when Sonnet 5.5 changes
anthropic('claude-sonnet-5-5', 2, 10, 0.05);
anthropic('claude-haiku-4-5-20251001', 1, 5, 0.1);
// AWS Bedrock global profile of Opus 5.5. AWS publishes no machine-readable rate (the model card sends to the pricing page, whose
// tables did not load as text on 2026-10-23), so these stay the repo's earlier figures, unverified. Reached only by an
// organisation's own AI settings (the organisation's AWS pays), never by the platform or a person's credits.
for (const model of ['global.anthropic.claude-opus-5-5', 'claude-opus-5-5']) {
  row('bedrock', model, 'standard', 'input', 4, PER.mtok, UNVERIFIED, 'launch rates from the AWS weekly roundup 2026-09-21; no retrievable AWS pricing table', BEDROCK_PRICING);
  row('bedrock', model, 'standard', 'output', 20, PER.mtok, UNVERIFIED, null, BEDROCK_PRICING);
  row('bedrock', model, 'standard', 'cache_read', 0.2, PER.mtok, UNVERIFIED, null, BEDROCK_PRICING);
}
// OpenAI planning model (optional path, needs OPENAI_API_KEY and LEARN_PLAN_MODEL); cached input is on the official page.
for (const model of ['gpt-4.1-mini', 'gpt-4.1-mini-2025-04-14']) {
  row('openai', model, 'standard', 'input', 0.4, PER.mtok, VERIFIED);
  row('openai', model, 'standard', 'output', 1.6, PER.mtok, VERIFIED);
  row('openai', model, 'standard', 'cache_read', 0.1, PER.mtok, VERIFIED, null, OPENAI_PRICING);
}
// The written /explain fast chain (explanation-fast-chain.js, profiles cerebras-*), each read on the provider's official page 2026-11-08. No cache rows:
// cached prompt tokens are charged at the input rate (an over-estimate). PRICE_VERSION is not bumped (the gpt-transcribe precedent): nothing prices with
// these rows until EXPLANATION_MODEL_PROFILE names a cerebras profile.
// Cerebras: the model page states "$0.35 per million input tokens, $0.75 per million output tokens" (www.cerebras.ai/pricing did not load its tables as text).
const CEREBRAS_GPT_OSS = 'https://inference-docs.cerebras.ai/models/openai-oss', FIREWORKS_PRICING = 'https://fireworks.ai/pricing', GEMINI_PRICING = 'https://aistudio.google.com/docs/pricing';
row('cerebras', 'gpt-oss-120b', 'standard', 'input', 0.35, PER.mtok, VERIFIED, null, CEREBRAS_GPT_OSS, '2026-11-08');
row('cerebras', 'gpt-oss-120b', 'standard', 'output', 0.75, PER.mtok, VERIFIED, 'includes reasoning tokens', CEREBRAS_GPT_OSS, '2026-11-08');
// Fireworks serverless standard rate for OpenAI GPT OSS 120B: $0.15 input ($0.015 cached), $0.60 output (Priority $0.18 / $0.72 is not used).
row('fireworks', 'accounts/fireworks/models/gpt-oss-120b', 'standard', 'input', 0.15, PER.mtok, VERIFIED, null, FIREWORKS_PRICING, '2026-11-08');
row('fireworks', 'accounts/fireworks/models/gpt-oss-120b', 'standard', 'output', 0.6, PER.mtok, VERIFIED, null, FIREWORKS_PRICING, '2026-11-08');
// Fireworks serverless rate for Inkling 2 Mini, the Fireworks step since 2026-12-02: $0.15 input ($0.015 cached), $0.50 output. The pricing page has no row for it; its model page states the rate.
const FIREWORKS_INKLING_2_MINI = 'https://fireworks.ai/models/fireworks/inkling-2-mini';
row('fireworks', 'accounts/fireworks/models/inkling-2-mini', 'standard', 'input', 0.15, PER.mtok, VERIFIED, null, FIREWORKS_INKLING_2_MINI, '2026-12-02');
row('fireworks', 'accounts/fireworks/models/inkling-2-mini', 'standard', 'output', 0.5, PER.mtok, VERIFIED, null, FIREWORKS_INKLING_2_MINI, '2026-12-02');
// Gemini 3.5 Flash-Lite paid Standard tier: $0.30 input (text / image / video / audio), $2.50 output "including thinking tokens" (ai.google.dev/gemini-api/docs/pricing redirects here).
row('google', 'gemini-3.5-flash-lite', 'standard', 'input', 0.3, PER.mtok, VERIFIED, null, GEMINI_PRICING, '2026-11-08');
row('google', 'gemini-3.5-flash-lite', 'standard', 'output', 2.5, PER.mtok, VERIFIED, 'includes thinking tokens', GEMINI_PRICING, '2026-11-08');
// Gemini 3.5 Flash (bench only, interact-models.js benchRole): $1.50 input, $9.00 output including thinking. ESTIMATE: stated on Google's "What's new in Gemini 3.6 Flash and 3.5 Flash-Lite" page
// (ai.google.dev/gemini-api/docs/whats-new-gemini-3.6), read 2026-11-13; the pricing page no longer lists the model (gemini-3.5-flash is deprecated and routed to gemini-3.6-flash), so no official row to verify against.
row('google', 'gemini-3.5-flash', 'standard', 'input', 1.5, PER.mtok, ESTIMATE, 'second hand: the 3.6 release notes; the pricing page has no 3.5 Flash row', 'https://ai.google.dev/gemini-api/docs/whats-new-gemini-3.6', '2026-11-13');
row('google', 'gemini-3.5-flash', 'standard', 'output', 9, PER.mtok, ESTIMATE, 'includes thinking tokens; second hand: the 3.6 release notes', 'https://ai.google.dev/gemini-api/docs/whats-new-gemini-3.6', '2026-11-13');
// Gemini 4 Hydrogen (the interactive-blueprint design roles, briefs 38 and 39): ESTIMATE, the rates the owner gave in brief 38. Thinking tokens are billed as output (the job counts max(completion, total - prompt)).
row('google', 'gemini-4-hydrogen', 'standard', 'input', 1.5, PER.mtok, ESTIMATE, 'owner brief 38', 'owner brief 38');
row('google', 'gemini-4-hydrogen', 'standard', 'output', 7.5, PER.mtok, ESTIMATE, 'includes thinking tokens; owner brief 38', 'owner brief 38');
// JEV 1.13 (practice grading, platform-funded: recorded apart, never in the user's balance): $0.042 per million input, free output.
for (const model of ['jev-1.13.0', 'jev-1.13']) {
  row('jev', model, 'standard', 'input', 0.042, PER.mtok, VERIFIED, 'platform-funded');
  row('jev', model, 'standard', 'output', 0, PER.mtok, VERIFIED, 'free output');
}
// Image models, per modality. There is NO universal price per image: a call's cost is its prompt, its references, any
// separately billed thinking and its output image, each at its own rate (image-jobs measured vs estimated vs reserved rules apply).
for (const model of ['gpt-image-2.5-sunburst-2026-09-08', 'gpt-image-2.5-flare']) {
  row('openai', model, 'standard', 'input_text', 5, PER.mtok, VERIFIED);
  row('openai', model, 'standard', 'input_image', 8, PER.mtok, VERIFIED);
  row('openai', model, 'standard', 'output_image', 30, PER.mtok, VERIFIED);
}
row('google', 'gemini-nano-banana-2.1', 'standard', 'input', 1.5, PER.mtok, VERIFIED);
row('google', 'gemini-nano-banana-2.1', 'standard', 'output_text', 7.5, PER.mtok, VERIFIED, 'text and thinking');
row('google', 'gemini-nano-banana-2.1', 'standard', 'output_image', 30, PER.mtok, VERIFIED);
row('google', 'gemini-3-pro-image', 'standard', 'input', 2, PER.mtok, VERIFIED);
row('google', 'gemini-3-pro-image', 'standard', 'output_text', 12, PER.mtok, VERIFIED, 'text and thinking');
row('google', 'gemini-3-pro-image', 'standard', 'output_image', 120, PER.mtok, VERIFIED);
// gpt-image-1 has no row: the official OpenAI pricing page (read 2026-10-23) does not list it, and the legacy route is off
// (LEGACY_IMAGE_GENERATION), so its cost is unknown, never a guessed number and never zero (learn-usage-estimates.js).
// gpt-4o-transcribe is billed per audio/text token ($2.50 in, $10 out per million, official page); the server does not see the
// token counts, so a call is an estimate from OpenAI's own "estimated cost $0.006 / minute" at the one minute the route allows.
// OpenAI marks the model deprecated (shutdown 2027-02-26, speech-to-text guide).
// Re-read on the official page 2026-10-30 for Explain-back voice notes (transcribeSpendTransport): unchanged, gpt-4o-transcribe
// $2.50 / $10.00 per million and "$0.006 / minute" estimated, gpt-transcribe "$0.0045 / minute". Those calls reserve two minutes.
row('openai', 'gpt-4o-transcribe', 'standard', 'audio_minute', 0.006, PER.minute, ESTIMATE, 'OpenAI estimated cost per minute of audio; the bill is per token', OPENAI_PRICING);
row('openai', 'gpt-4o-transcribe', 'standard', 'input', 2.5, PER.mtok, VERIFIED, 'audio and text input tokens', OPENAI_PRICING);
row('openai', 'gpt-4o-transcribe', 'standard', 'output', 10, PER.mtok, VERIFIED, null, OPENAI_PRICING);
// gpt-transcribe replaces it: billed per minute of audio duration at the listed $0.0045 (official pricing page and model page, read 2026-10-26),
// so the rate is verified; a call is still priced at the one minute the route assumes. No token rows are listed for it. PRICE_VERSION is deliberately not bumped
// here: nothing prices with this row until TRANSCRIBE_MODEL=gpt-transcribe is set at activation (decide the bump then).
row('openai', 'gpt-transcribe', 'standard', 'audio_minute', 0.0045, PER.minute, VERIFIED, 'billed per minute of audio duration; replaces gpt-4o-transcribe (shutdown 2027-02-26)', OPENAI_PRICING);
// Other billing units. Scribe v2 Realtime bills audio time; Exa bills per request.
// RETIRED 2026-11-17 (owner: one voice, ElevenLabs Jessica, everywhere): Fish S1 (UTF-8 input bytes) is priced by no runtime path any more. The row stays only so usage
// records already written with provider 'fish' can still be re-priced and audited (the gpt-4o-transcribe precedent); delete it once those records age out.
row('fish', 's1', 'standard', 'input_bytes', 15, PER.mbyte, VERIFIED, 'retired 2026-11-17: no runtime path prices with it; kept for historical usage records');
row('elevenlabs', 'scribe_v2_realtime', 'standard', 'audio_hour', 0.39, PER.hour, VERIFIED, 'seconds of audio observed server side');
// The narrator, every spoken path (narration-voice.js: card audio, Voice Tutor, Read it aloud, /whiteboard): ElevenLabs Flash v2.5 text to speech bills characters. The $0.04 per 1,000 characters is the list price read for the AUD-1 report (2026-11-16);
// the bill is in plan credits, so the row is an estimate, never presented as measured. PRICE_VERSION is not bumped (the gpt-transcribe precedent): nothing else prices with it.
row('elevenlabs', 'eleven_flash_v2_5', 'standard', 'input_chars', 0.04, 1000, ESTIMATE, 'list price per 1,000 characters (AUD-1 report 2026-11-16); ElevenLabs bills plan credits', 'https://elevenlabs.io/pricing/api', '2026-11-16');
row('exa', 'search', 'standard', 'request', 7, 1000, VERIFIED, 'type auto, up to 10 results (+$1 per 1,000 results above 10, +$1 per 1,000 pages per content type)', EXA_PRICING);

const KEY = (provider, model, category, tier = 'standard') => `${provider}|${model}|${category}|${tier}`;
export const REGISTRY = Object.freeze(new Map(ROWS.map(r => [KEY(r.provider, r.model, r.category, r.tier), Object.freeze({ ...r, microsPerUnit: Math.round(r.usd * 1e6) })])));

export const rateOf = (provider, model, category, tier = 'standard') => REGISTRY.get(KEY(provider, model, category, tier)) || null;
// USD per million tokens, for the callers that kept the [input, output, cache read] shape.
export const mtokRates = (provider, model, tier = 'standard') => {
  const [input, output, cacheRead] = ['input', 'output', 'cache_read'].map(category => rateOf(provider, model, category, tier)?.usd);
  return input == null || output == null ? null : [input, output, cacheRead ?? 0];
};
export const unverifiedRows = () => [...REGISTRY.values()].filter(r => r.status !== VERIFIED);

// One quantity at one row's rate, integer micro-USD rounded up. toFixed(6) first, as toMicros does: a float product of
// exact decimals must not tip a whole number over by 1e-10.
const micros = (row, quantity) => Math.ceil(Number(((quantity * row.microsPerUnit) / row.per).toFixed(6)));

// Prices a usage record: { provider, model, tier, quantities: { category: amount } }. Every category with a positive amount needs a
// row, or the cost is unknown (null): never a guess, never zero. -> { micros, priceVersion, tier, quantities, unverified: [categories] } | null.
// Rounded up once over the sum, not per category and never to a whole credit, so small calls accumulate accurately.
export function priceUsage({ provider = 'anthropic', model, tier = 'standard', quantities }) {
  let sum = 0;
  const unverified = [];
  for (const [category, amount] of Object.entries(quantities || {})) {
    if (!(amount > 0)) continue;
    const found = rateOf(provider, model, category, tier);
    if (!found) return null;
    sum += (amount * found.microsPerUnit) / found.per;
    if (found.status !== VERIFIED) unverified.push(category);
  }
  // quantities: the billable amounts this price covered, one per category, each counted once; telemetry reads them as recorded.
  return { micros: Math.ceil(Number(sum.toFixed(6))), priceVersion: PRICE_VERSION, tier, quantities: Object.fromEntries(Object.entries(quantities).filter(([, amount]) => amount > 0)), unverified };
}
export { micros as quantityMicros };

// A provider usage object to the registry's categories, each token counted once. Anthropic: input_tokens excludes cache
// tokens; cache_creation (per TTL) splits the writes, else cache_creation_input_tokens is a 5-minute write; output includes
// thinking. OpenAI chat usage is mapped to input/output by the caller.
export function anthropicQuantities(usage) {
  const split = usage?.cache_creation;
  const hasSplit = split && (Number.isSafeInteger(split.ephemeral_5m_input_tokens) || Number.isSafeInteger(split.ephemeral_1h_input_tokens));
  return {
    input: usage?.input_tokens || 0,
    output: usage?.output_tokens || 0,
    cache_read: usage?.cache_read_input_tokens || 0,
    cache_write_5m: hasSplit ? split.ephemeral_5m_input_tokens || 0 : usage?.cache_creation_input_tokens || 0,
    cache_write_1h: hasSplit ? split.ephemeral_1h_input_tokens || 0 : 0,
  };
}

// micro-USD to credits for owner/admin reports only (never a user string): 10,000 micros a credit, exact.
export const creditsOf = microsAmount => microsAmount / 10_000;
