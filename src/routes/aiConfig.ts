import express, { Request, Response } from "express";
const router = express.Router();

import db from "../lib/db";
import { zValidator } from "../utils/validator-wrapper";
import { sendResponse } from "../utils/response";
import { verifyToken } from "../middleware/verifyToken";
import {
  createAiConfigSchema,
  updateAiConfigSchema,
  idParamSchema,
  createRevisionSchema,
} from "../schemas/aiConfig.schema";
import axios from "axios";

const aiClient = axios.create({
  baseURL: process.env.AI_API_URL,
  timeout: 5 * 60 * 1000,
});

// Get model name from modelCode
async function getModelName(modelCode: string | null): Promise<string> {
  if (!modelCode) return "";
  const aiModel = await db.aiModels.findFirst({ where: { modelCode } });
  return aiModel ? `${aiModel.modelName} ( ${modelCode} )` : modelCode;
}

router.get("/", verifyToken, async (req: Request, res: Response) => {
  try {
    const configs = await db.aiConfiguration.findMany();
    sendResponse(res, 200, "AI configurations fetched", configs);
  } catch (error: any) {
    console.error(error);
    sendResponse(res, 500, error?.message || "Server error");
  }
});

router.get(
  "/:id",
  verifyToken,
  zValidator(idParamSchema, "params"),
  async (req: Request, res: Response) => {
    try {
      const { id } = (req as any).validatedParams;
      const config = await db.aiConfiguration.findUnique({ where: { id } });
      if (!config) return sendResponse(res, 404, "Config not found");
      config.model = await getModelName(config.model);
      sendResponse(res, 200, "AI configuration fetched", config);
    } catch (error: any) {
      console.error(error);
      sendResponse(res, 500, error?.message || "Server error");
    }
  }
);

router.post(
  "/",
  verifyToken,
  zValidator(createAiConfigSchema),
  async (req: Request, res: Response) => {
    try {
      const payload = req.body;
      const user = (req as any).user;
      const changedBy = user?.email || "admin";

      const created = await db.aiConfiguration.create({ data: payload });

      await db.aiConfigRevision.create({
        data: {
          configId: created.id,
          changedBy,
          changesSummary: `Created AI configuration: ${created.promptTitle}`,
          promptTitle: created.promptTitle,
          model: created.model,
          systemPrompt: created.systemPrompt,
          maxTokens: created.maxTokens,
          temperature: created.temperature,
          topP: created.topP,
          topK: created.topK,
          frequencyPenalty: created.frequencyPenalty,
          presencePenalty: created.presencePenalty,
          repetitionPenalty: created.repetitionPenalty,
          minP: created.minP,
          topA: created.topA,
        },
      });

      created.model = await getModelName(created.model);
      sendResponse(res, 201, "AI configuration created", created);
    } catch (error: any) {
      console.error(error);
      sendResponse(res, 500, error?.message || "Server error");
    }
  }
);

router.put(
  "/:id",
  verifyToken,
  zValidator(idParamSchema, "params"),
  zValidator(updateAiConfigSchema),
  async (req: Request, res: Response) => {
    try {
      const { id } = (req as any).validatedParams;
      const payload = req.body;
      const user = (req as any).user;
      const changedBy = user?.email || "admin";

      const existing = await db.aiConfiguration.findUnique({ where: { id } });
      if (!existing) return sendResponse(res, 404, "Config not found");

      const updated = await db.aiConfiguration.update({
        where: { id },
        data: payload,
      });

      await db.aiConfigRevision.create({
        data: {
          configId: id,
          changedBy,
          changesSummary: `Updated AI configuration: ${updated.promptTitle}`,
          promptTitle: payload.promptTitle || existing.promptTitle,
          model: payload.model || existing.model,
          systemPrompt: payload.systemPrompt || existing.systemPrompt,
          maxTokens: payload.maxTokens ?? existing.maxTokens,
          temperature: payload.temperature ?? existing.temperature,
          topP: payload.topP ?? existing.topP,
          topK: payload.topK ?? existing.topK,
          frequencyPenalty: payload.frequencyPenalty ?? existing.frequencyPenalty,
          presencePenalty: payload.presencePenalty ?? existing.presencePenalty,
          repetitionPenalty: payload.repetitionPenalty ?? existing.repetitionPenalty,
          minP: payload.minP ?? existing.minP,
          topA: payload.topA ?? existing.topA,
        },
      });

      updated.model = await getModelName(updated.model);
      sendResponse(res, 200, "AI configuration updated", updated);
    } catch (error: any) {
      console.error(error);
      sendResponse(res, 500, error?.message || "Server error");
    }
  }
);

router.get(
  "/:id/revisions",
  verifyToken,
  zValidator(idParamSchema, "params"),
  async (req: Request, res: Response) => {
    try {
      const { id } = (req as any).validatedParams;
      const revisions = await db.aiConfigRevision.findMany({
        where: { configId: id },
        orderBy: { createdAt: "desc" },
      });
      for (let revision of revisions) {
        revision.model = await getModelName(revision.model);
      }
      sendResponse(res, 200, "Revisions fetched", revisions);
    } catch (error: any) {
      console.error(error);
      sendResponse(res, 500, error?.message || "Server error");
    }
  }
);

router.post(
  "/:id/revisions",
  verifyToken,
  zValidator(idParamSchema, "params"),
  zValidator(createRevisionSchema),
  async (req: Request, res: Response) => {
    try {
      const { id } = (req as any).validatedParams;
      const payload = req.body;

      const config = await db.aiConfiguration.findUnique({ where: { id } });
      if (!config) return sendResponse(res, 404, "Config not found");

      const revision = await db.aiConfigRevision.create({
        data: {
          configId: id,
          changedBy: payload.changedBy,
          changesSummary: payload.changesSummary,
          promptTitle: payload.promptTitle,
          model: payload.model,
          systemPrompt: payload.systemPrompt,
          maxTokens: payload.maxTokens,
          temperature: payload.temperature,
          topP: payload.topP,
          topK: payload.topK,
          frequencyPenalty: payload.frequencyPenalty,
          presencePenalty: payload.presencePenalty,
          repetitionPenalty: payload.repetitionPenalty,
          minP: payload.minP,
          topA: payload.topA,
        },
      });

      revision.model = await getModelName(revision.model);
      sendResponse(res, 201, "Revision created", revision);
    } catch (error: any) {
      console.error(error);
      sendResponse(res, 500, error?.message || "Server error");
    }
  }
);

export default router;
