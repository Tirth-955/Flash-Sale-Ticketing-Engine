import { z } from "zod";

export const registerSchema = z.object({
    email: z
        .string()
        .trim()
        .email("Valid email is required")
        .transform((val) => val.toLowerCase()),
    password: z
        .string()
        .min(8, "Password must be at least 8 characters")
        .max(128, "Password must be at most 128 characters"),
});

export const loginSchema = z.object({
    email: z
        .string()
        .trim()
        .email("Valid email is required")
        .transform((val) => val.toLowerCase()),
    password: z.string().min(1, "Password is required"),
});
