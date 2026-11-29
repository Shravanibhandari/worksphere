import { z } from "zod";

export const createMilestoneSchema = z.object({
  title: z.string().trim().min(1).max(160),
  dueDate: z.string().date().optional(),
});