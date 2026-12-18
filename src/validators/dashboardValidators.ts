import { z } from "zod";

export const searchValidator = z
  .string()
  .trim()
  .min(1, {
    message: "Search must not be empty or just spaces",
  })
  .optional();

export const subscriptionFilter = z
  .string({ invalid_type_error: "Subscription be a string" })
  .trim()
  .min(1, {
    message: "Subscription must not be empty or just spaces",
  })
  .refine((val) => !val || ["premium", "free"].includes(val.toLowerCase()), {
    message: "Subscription must be one of: Premium or Free",
  })
  .optional();

export const genderFilter = z
  .string({ invalid_type_error: "Gender must be a string" })
  .trim()
  .min(1, {
    message: "Gender must not be empty or just spaces",
  })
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
  )
  .optional();

export const ageFilter = z
  .string({ invalid_type_error: "Age must be a string" })
  .trim()
  .refine((val) => ["18-24", "25-34", "35-44", "45"].includes(val), {
    message: "Age must be one of: 18-24, 25-34, 35-44, or 45+",
  })
  .optional();

export const createdAtFilter = z
  .string({ invalid_type_error: "Date filter must be a string" })
  .trim()
  .refine(
    (val) => ["Last 7 days", "Last 30 days", "Last 90 days"].includes(val),
    {
      message:
        "Date filter must be one of: Last 7 days, Last 30 days, Last 90 days",
    }
  )
  .optional();

export const discussionsTypeValidator = z
  .string({ invalid_type_error: "Type must be a string" })
  .trim()
  .min(1, {
    message: "Type must not be empty or just spaces",
  })
  .refine(
    (val) =>
      !val ||
      ["dream description", "waking life context"].includes(val.toLowerCase()),
    {
      message: "Type must be one of: dream description, waking life context",
    }
  )
  .optional();
