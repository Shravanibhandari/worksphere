import { z } from "zod";

export const createInvitationSchema = z.object({
  email: z.string().trim().email().max(254),
  role: z.enum(["owner", "manager", "member", "auditor"]),
});

export const acceptInvitationSchema = z.object({
  token: z.string().min(20).max(200),
});
