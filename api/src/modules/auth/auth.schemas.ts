import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(200),
  organizationId: z.string().uuid().optional(),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(20).max(200),
});
