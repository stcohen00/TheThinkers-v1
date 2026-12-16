import { z } from "zod";

/**
 * A "thinker" is a persona modeled after a real or historical figure with a
 * distinctive style of addressing questions and issues.
 */
export const ThinkerSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  era: z.string().optional(),
  domain: z.array(z.string()).default([]),
  /** Short tagline / one-liner that captures the persona. */
  tagline: z.string().optional(),
  /** Free-form description of style, method, voice. */
  style: z.string().min(1),
  /** Bullet characteristics: heuristics, biases, recurring moves. */
  characteristics: z.array(z.string()).default([]),
  /**
   * "Axes" that locate this thinker in opinion-space, used by the pairing
   * algorithm to find a compelling opposite. Values in [-1, 1].
   * Example axes: empirical_vs_intuitive, individual_vs_collective,
   * tradition_vs_progress, top_down_vs_bottom_up, optimist_vs_skeptic.
   */
  axes: z.record(z.string(), z.number().min(-1).max(1)).default({}),
  /** Optional override of the system prompt used when this thinker speaks. */
  systemPromptOverride: z.string().optional(),
  createdAt: z.string().datetime().optional(),
  updatedAt: z.string().datetime().optional(),
});

export type Thinker = z.infer<typeof ThinkerSchema>;

export const ThinkerCreateSchema = ThinkerSchema.omit({
  createdAt: true,
  updatedAt: true,
}).extend({
  id: z.string().min(1).optional(),
});
export type ThinkerCreate = z.infer<typeof ThinkerCreateSchema>;

export const ThinkerPatchSchema = ThinkerSchema.partial().omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type ThinkerPatch = z.infer<typeof ThinkerPatchSchema>;
