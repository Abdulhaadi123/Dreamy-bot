import { z } from "zod";

export const createIpSchema = z.object({
  ipAddress: z
    .string({ required_error: "ipAddress is required" })
    .ip({ version: "v4" }),
  isActive: z.boolean().optional(),
});

export const updateIpSchema = z.object({
  id: z.string({ required_error: "id is required" }).min(1),
  ipAddress: z.string().ip({ version: "v4" }).optional(),
  isActive: z.boolean().optional(),
});

export const toggleIpSchema = z.object({
  id: z.string({ required_error: "id is required" }).min(1),
  isActive: z.boolean({ required_error: "isActive is required" }),
});

export const deleteIpSchema = z.object({
  id: z.string({ required_error: "id is required" }).min(1),
});

export const listIpSchema = z.object({
  page: z.string().optional(),
  userId: z.string().optional(),
});
