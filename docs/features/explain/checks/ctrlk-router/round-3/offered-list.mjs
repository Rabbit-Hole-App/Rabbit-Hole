// ck3 tweak: motionDev true in the page list, as every browser build sets it (prod VITE_MOTION, dev VITE_COACHING_DEV); node has no import.meta.env.
// Prints the list Ctrl+K's plain-words router is offered, for a tree: node offered-list.mjs <root>
// Branch: inline-ai-route.js inlineRoutesWith (the server: learn-inline-route.js inlineRoutes). Main: inline-ai-decide.js CAPABILITIES
// (what jevDecideRequest offers), plus the page's enabled list (LearnPage.jsx:1379) that settle filters by.
import { pathToFileURL } from 'node:url';
const root = process.argv[2];
const at = path => import(pathToFileURL(`${root}/${path}`).href);
const route = await at('packages/web/src/inline-ai-route.js');
const decide = await at('packages/web/src/inline-ai-decide.js');
if (route.inlineRoutesWith) {
  const server = await at('packages/control-plane/src/learn-inline-route.js');
  console.log('offered (shipped flags):', Object.keys(server.inlineRoutes({})).join(' '));
  console.log('offered (EXPLAIN_V2_ENABLED "true"):', Object.keys(server.inlineRoutes({ EXPLAIN_V2_ENABLED: 'true' })).join(' '));
} else {
  console.log('offered to JEV (CAPABILITIES, flags not read):', Object.keys(decide.CAPABILITIES).join(' '));
  const { commandsFor } = await at('packages/web/src/agent/slash.js');
  const { available } = await at('packages/web/src/learn-slash.js');
  const enabled = ['note', 'equation', ...commandsFor('learn', { internal: true, motionDev: true }).filter(available).filter(c => !route.NOT_INLINE[c.name]).map(c => route.INLINE_COMMAND_ROUTE[c.name] || c.name).filter(n => route.ROUTES[n] || route.EXPLICIT_ROUTES[n])];
  console.log('page enabled (LearnPage.jsx:1379, browser build):', enabled.join(' '));
  console.log('can proceed (offered and enabled, +shapes):', Object.keys(decide.CAPABILITIES).filter(id => [...enabled, 'shapes'].includes(id)).join(' '));
}
if (route.inlineRoutesWith) {
  const { commandsFor } = await at('packages/web/src/agent/slash.js');
  const { available } = await at('packages/web/src/learn-slash.js');
  const enabled = ['note', 'equation', ...commandsFor('ctrlk', { motionDev: true }).filter(available).map(c => c.name)];
  console.log('page enabled (LearnPage.jsx, browser build):', enabled.join(' '));
  const { INLINE_SLASH, DEFAULT_ENABLED, MADE_HERE } = decide;
  const can = new Set([...DEFAULT_ENABLED, ...enabled.map(id => INLINE_SLASH[id] || id)]);
  const server = await at('packages/control-plane/src/learn-inline-route.js');
  for (const [name, env] of [['shipped', {}], ['EXPLAIN_V2_ENABLED "true"', { EXPLAIN_V2_ENABLED: 'true' }]]) {
    const ids = Object.keys(server.inlineRoutes(env)).filter(id => can.has(id));
    console.log(`can proceed (${name}):`, ids.join(' '), '| handed over as typed:', ids.filter(id => !['note', 'shapes', 'equation', ...MADE_HERE].includes(id)).join(' '));
  }
}
