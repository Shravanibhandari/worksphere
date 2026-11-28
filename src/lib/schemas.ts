import { z } from "zod";

export const loginSchema = z.object({
  email: z
    .string({ required_error: "Enter your email address" })
    .trim()
    .min(1, "Enter your email address")
    .email("Enter a valid email address, like name@company.com")
    .max(254, "Email address is too long"),
  password: z
    .string({ required_error: "Enter your password" })
    .min(1, "Enter your password")
    .max(128, "Password is too long"),
});

export type LoginInput = z.infer<typeof loginSchema>;
