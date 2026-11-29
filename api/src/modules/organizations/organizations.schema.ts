import { z } from "zod";

export const createOrganizationSchema = z.object({
  name: z.string().trim().min(1).max(120),
  slug: z.string().regex(/^[a-z0-9-]{2,60}$/),
});

export const updateOrganizationSchema = z.object({
  name: z.string().trim().min(1).max(120),
});

export const updateRoleSchema = z.object({
  role: z.enum(["owner", "manager", "member", "auditor"]),
});
