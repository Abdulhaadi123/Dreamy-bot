import { z } from "zod";

export const chatExportSchema = z.object({
  sessionId: z.string().min(1, "Session ID is required"),
});
