import { z } from "zod";

export const createAiConfigSchema = z.object({
  promptTitle: z.string({ required_error: "promptTitle is required" }),
  model: z.string({ required_error: "model is required" }),
  systemPrompt: z.string({ required_error: "systemPrompt is required" }),
  maxTokens: z.number().int().optional(),
  temperature: z.number().optional(),
  topP: z.number().optional(),
  topK: z.number().int().optional(),
  frequencyPenalty: z.number().optional(),
  presencePenalty: z.number().optional(),
  repetitionPenalty: z.number().optional(),
  minP: z.number().optional(),
  topA: z.number().optional(),
});

export const updateAiConfigSchema = createAiConfigSchema.partial();

export const idParamSchema = z.object({ id: z.string() });

export const createRevisionSchema = z.object({
  configId: z.string({ required_error: "configId is required" }),
  changedBy: z.string({ required_error: "changedBy is required" }),
  changesSummary: z.string().optional(),
  promptTitle: z.string().optional(),
  model: z.string().optional(),
  systemPrompt: z.string().optional(),
  maxTokens: z.number().int().optional(),
  temperature: z.number().optional(),
  topP: z.number().optional(),
  topK: z.number().int().optional(),
  frequencyPenalty: z.number().optional(),
  presencePenalty: z.number().optional(),
  repetitionPenalty: z.number().optional(),
  minP: z.number().optional(),
  topA: z.number().optional(),
});
