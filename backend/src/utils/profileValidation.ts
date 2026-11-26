
import { z } from "zod";

export const profileSchema = z.object({
  headline: z.string().max(120).optional(),
  location: z.string().max(100).optional(),
  skills: z.array(z.string().trim()).optional(),
  targetRole: z.string().max(100).optional(),
  experience: z.string().max(2000).optional(),
  education: z.string().max(2000).optional(),
});

export type ProfileInput = z.infer<typeof profileSchema>;
