import { z } from "zod";

export const dateValidator = z.string().refine(
  (val) => {
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(val)) return false;

    const date = new Date(val);
    if (isNaN(date.getTime())) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    date.setHours(0, 0, 0, 0);
    return date < today;
  },
  {
    message: "Birthday must be a valid date in the past",
    // Formate (format: YYYY-MM-DD)
  }
);

export const gender = z
  .string({ invalid_type_error: "Gender must be a string" })
  .optional()
  .refine(
    (val) =>
      !val ||
      [
        "male",
        "female",
        "transgender",
        "non-binary/non-conforming",
        "prefer not to respond",
      ].includes(val.toLowerCase()),
    {
      message:
        "Gender must be one of: male, female, transgender, non-binary/non-conforming, prefer not to respond ",
    }
  );

export const currentPasswordValidator = z
  .string()
  .trim()
  .min(8, { message: "Current password must be at least 8 characters long." })
  .max(100, {
    message: "Current password must be at most 100 characters long.",
  })
  .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/, {
    message:
      "Current password must include at least one uppercase letter, one lowercase letter, one digit, and one special character.",
  });

export const newPasswordValidator = z
  .string()
  .trim()
  .min(8, { message: "New password must be at least 8 characters long." })
  .max(100, { message: "New password must be at most 100 characters long." })
  .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/, {
    message:
      "New password must include at least one uppercase letter, one lowercase letter, one digit, and one special character.",
  });

export const onBoardingSummaryValidator = z.string().trim().min(1, {
  message: "Onboarding summary must not be empty or just spaces",
});
