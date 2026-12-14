import { z } from "zod";

export const loginSchema = z.object({
  username: z.string().trim().min(1, "validation.required").max(64),
  password: z.string().min(1, "validation.required").max(256),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const newPasswordSchema = z
  .string()
  .min(10, "validation.passwordMin")
  .max(128, "validation.tooLong")
  .regex(/[a-z]/, "validation.passwordComplexity")
  .regex(/[A-Z]/, "validation.passwordComplexity")
  .regex(/\d/, "validation.passwordComplexity");

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "validation.required").max(256),
    newPassword: newPasswordSchema,
    confirmPassword: z.string().min(1, "validation.required"),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: "validation.passwordMismatch",
    path: ["confirmPassword"],
  });
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
