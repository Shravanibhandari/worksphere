import { z } from "zod";

export const createProjectSchema = z.object({
  name: z.string().min(1).max(160),
  description: z.string().max(5000).optional(),
  teamId: z.string().uuid().optional(),
});

export const updateProjectSchema = z.object({
  name: z.string().min(1).max(160).optional(),
  description: z.string().max(5000).optional(),
  status: z.enum(["planned", "active", "on_hold", "completed", "archived"]).optional(),
});