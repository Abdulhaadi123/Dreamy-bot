import { z } from "zod";

export const createBlockedIpSchema = z.object({
  ipAddress: z
    .string({ required_error: "ipAddress is required" })
    .ip({ message: "Invalid IP address format" }),
  blockedBy: z.string().optional(),
});

export const deleteBlockedIpSchema = z.object({
  id: z.string({ required_error: "id is required" }).min(1),
});

export const listBlockedIpSchema = z.object({
  page: z.string().optional(),
  isActive: z.string().optional(),
});
