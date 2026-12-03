import { z } from 'zod';
import { BUILT, BUILT_SCHEMA, FORM_LIMITS_NOTED, blueprintSchema } from '../interact-blueprint.js';
// Brief 46: a card is { blueprint, buildSchema }: the blueprint (the lesson and its math function) and the build-schema (where everything goes, returned by the Build model). A leaf module: the family data imports it, the template re-exports it.
// Owner, 2026-12-02: a card whose design was checked with INTERACT_BLUEPRINT_LIMITS=off carries limits: 'off' (written by the server only with that switch off, interact-blueprint-build-call.js), and its blueprint is
// admitted with the math function's raised limits, and since 2026-12-03 with every maximum lifted but the engine's and the drawing's (FORM_LIMITS_NOTED: a size limit never fails a card with the switch off). A card without it is admitted exactly as before, with the same problems.
// seriesKinds (owner, 2026-12-03): 'line' or 'step' for each graph series, decided when the card was built (interact-build-frames.js); a card without it draws lines, as before.
const card = (blueprint, marker) => z.object({ blueprint, buildSchema: z.record(z.string(), z.unknown()), yRange: z.tuple([z.number(), z.number()]).optional(), seriesKinds: z.array(z.enum(['line', 'step'])).max(3).optional(),
  reach: z.object({ minX: z.number(), maxX: z.number(), minY: z.number(), maxY: z.number() }).strict().optional(), limits: marker }).strict(); // reach: what scales a parts picture with axes (owner, 2026-12-03)
export const blueprintCardSchema = z.discriminatedUnion('limits', [card(BUILT_SCHEMA, z.undefined().optional()), card(blueprintSchema(BUILT, FORM_LIMITS_NOTED), z.literal('off'))]);
