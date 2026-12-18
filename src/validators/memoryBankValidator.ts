import { z } from "zod";

export const summaryValidator = z.string().trim().min(1, {
  message: "Summary must not be empty or just spaces",
});

export const memoryIdValidator = z
  .string({
    required_error: "Memory ID is required",
    invalid_type_error: "Memory ID must be a string",
  })
  .trim()
  .refine((val) => /^[a-z0-9]{25}$/.test(val), {
    message: "Memory ID must be in a valid format",
  });
