import { z } from "zod";

export const ipValidator = z.string().trim().ip({
  version: "v4",
  message: "Must be a valid IPv4 address (e.g. 192.168.0.1)",
});

export const queryValidator = z.string().trim().min(1, {
  message: "Query must not be empty or just spaces",
});

export const responseValidator = z.string().trim().min(1, {
  message: "Response must not be empty or just spaces",
});

export const sessionIdValidator = z
  .string()
  .trim()
  .length(20, { message: "Session ID must be exactly 20 characters long" })
  .regex(/^[A-Za-z0-9]{20}$/, {
    message: "Session ID can only contain letters (A–Z, a–z) and digits (0–9)",
  });

export const chatTypeValidator = z.enum(
  ["dream_description", "walking_life_context"] as const,
  {
    required_error: "Type is required",
    invalid_type_error:
      'Type must be either "dream_description" or "walking_life_context"',
  }
);

export const pageValidator = z
  .string({
    invalid_type_error: "Page must be in a string formate",
  })
  .regex(/^[1-9]\d*$/, "Page must be a positive integer")
  .optional();

export const memorySummaryValidator = z.string().trim().min(1, {
  message: "Memory summary must not be empty or just spaces",
});

export const dreamDescValidator = z.string().trim().min(1, {
  message: "Dream description must not be empty or just spaces",
});

export const shortTextValidator = z.string().trim().min(1, {
  message: "Short text must not be empty or just spaces",
});

export const titleValidator = z
  .string()
  .trim()
  .min(1, { message: "Title must not be empty or just spaces" });

export const dreamEntryValidator = z
  .string()
  .trim()
  .min(1, { message: "Dream Entry must not be empty or just spaces" });

export const sumAnalysisValidator = z
  .string()
  .trim()
  .min(1, { message: "Summarized analysis must not be empty or just spaces" });

export const thoughtRefValidator = z
  .string()
  .trim()
  .min(1, { message: "Thought Reflection must not be empty or just spaces" });

export const alignedActionValidator = z
  .string()
  .trim()
  .min(1, { message: "Aligned action must not be empty or just spaces" });

// Tone Array Validators
export const toneNameValidator = z
  .string({
    required_error: "Tone name is required",
    invalid_type_error: "Tone name must be a string",
  })
  .trim()
  .min(1, { message: "Tone name must not be empty" });

export const toneDescValidator = z
  .string({
    required_error: "Tone description is required",
    invalid_type_error: "Tone description must be a string",
  })
  .trim()
  .min(1, { message: "Each tone description must not be empty" });

export const toneManifestsValidator = z
  .string({
    required_error: "Tone manifests is required",
    invalid_type_error: "Tone manifests must be a string",
  })
  .trim()
  .min(1, { message: "Each tone manifests must not be empty" });

export const toneTriggersValidator = z
  .string({
    required_error: "Tone triggers is required",
    invalid_type_error: "Tone triggers must be a string",
  })
  .trim()
  .min(1, { message: "Each tone triggers must not be empty" });

// Theme Array Validators
export const themeNameValidator = z
  .string({
    required_error: "Theme name is required",
    invalid_type_error: "Theme name must be a string",
  })
  .trim()
  .min(1, { message: "Theme name must not be empty" });

export const themeDescValidator = z
  .string({
    required_error: "Theme description is required",
    invalid_type_error: "Theme description must be a string",
  })
  .trim()
  .min(1, { message: "Each theme description must not be empty" });

export const themeManifestsValidator = z
  .string({
    required_error: "Theme manifests is required",
    invalid_type_error: "Theme manifests must be a string",
  })
  .trim()
  .min(1, { message: "Each theme manifests must not be empty" });

export const themeTriggersValidator = z
  .string({
    required_error: "Theme triggers is required",
    invalid_type_error: "Theme triggers must be a string",
  })
  .trim()
  .min(1, { message: "Each theme triggers must not be empty" });

export const visualSymbolsValidator = z
  .string({
    invalid_type_error: "Visual Symbols must be a string",
  })
  .trim()
  .min(1, { message: "Visual symbol must not be empty" });

// Visual Symbols Array Validators
export const vsNameValidator = z
  .string({
    required_error: "Visual symbol name is required",
    invalid_type_error: "Visual symbol name must be a string",
  })
  .trim()
  .min(1, { message: "Visual symbol name must not be empty" });

export const vsDescValidator = z
  .string({
    required_error: "Visual symbol description is required",
    invalid_type_error: "Visual symbol description must be a string",
  })
  .trim()
  .min(1, { message: "Each visual symbol description must not be empty" });

export const vsManifestsValidator = z
  .string({
    required_error: "Visual symbol manifests is required",
    invalid_type_error: "Visual symbol manifests must be a string",
  })
  .trim()
  .min(1, { message: "Each visual symbol manifests must not be empty" });

export const vsTriggersValidator = z
  .string({
    required_error: "Visual symbol triggers is required",
    invalid_type_error: "Visual symbol triggers must be a string",
  })
  .trim()
  .min(1, { message: "Each visual symbol triggers must not be empty" });

// End Chat Validators
export const chatModeValidator = z.enum(["dream", "general"] as const, {
  required_error: "Chat mode is required",
  invalid_type_error: 'Chat mode must be either "dream" or "general"',
});

export const userTypeValidator = z.enum(["free", "paid"] as const, {
  required_error: "User type is required",
  invalid_type_error: 'User type must be either "free" or "paid"',
});
