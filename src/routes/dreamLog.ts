import express, { Request, Response } from "express";
const router = express.Router();

import db from "../lib/db";
import { zValidator } from "../utils/validator-wrapper";
import { sendResponse } from "../utils/response";
import { withAppSafeAnalysisLists } from "../utils/dreamLogResponse";
import { verifyToken } from "../middleware/verifyToken";
import {
  allSymbolSchema,
  searchDLSchema,
  symbolSchema,
  updateDreamLogSchema,
} from "../schemas/dreamLog.schema";
import { historySchema, searchSchema } from "../schemas/chat.schema";
import moment from "moment-timezone";

router.get(
  "/history",
  verifyToken,
  zValidator(historySchema, "query"),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const userPayload = (req as any).user;
      const foundUser = await db.user.findUnique({
        where: { id: userPayload.id },
      });
      if (!foundUser) {
        sendResponse(res, 404, "User not found");
        return;
      }

      const rawPage = (req.query as any).page as string | undefined;
      const page = rawPage ? parseInt(rawPage, 10) : 1;
      const limit = 10;
      const skip = (page - 1) * limit;

      const total = await db.dreamLog.count({
        where: { userId: userPayload.id },
      });

      const dreamLogsRaw = await db.dreamLog.findMany({
        where: { userId: userPayload.id },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        select: {
          id: true,
          title: true,
          dreamEntry: true,
          dreamDate: true,
          createdAt: true,
          chatSessionId: true,
          summarizedAnalysis: true,
          isFullContent: true,
          chatSession: {
            select: {
              statusCode: true,
            },
          },
        },
      });

      const dreamLogs = dreamLogsRaw.map((log) => {
        const { chatSession, ...rest } = log;
        return {
          ...rest,
          statusCode: chatSession?.statusCode || null,
        };
      });

      const totalPages = Math.ceil(total / limit);
      const nextPage = page < totalPages;
      sendResponse(res, 200, "Dream Logs history fetched", {
        page,
        nextPage,
        totalPages,
        dreamLogs,
      });
    } catch (error: any) {
      console.log(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

router.post(
  "/search",
  verifyToken,
  zValidator(searchSchema),
  async (req: Request, res: Response): Promise<void> => {
    const { query, page } = req.body;
    try {
      const userPayload = (req as any).user;

      const foundUser = await db.user.findUnique({
        where: { id: userPayload.id },
      });

      if (!foundUser) {
        sendResponse(res, 404, "User not found");
        return;
      }

      const normalized = query.trim().toLowerCase();
      const currentPage = page ? parseInt(page, 10) : 1;
      const limit = 10;
      const skip = (currentPage - 1) * limit;

      const total = await db.dreamLog.count({
        where: {
          userId: userPayload.id,
          OR: [
            { title: { contains: normalized, mode: "insensitive" } },
            { dreamEntry: { contains: normalized, mode: "insensitive" } },
          ],
        },
      });

      const dreamLogs = await db.dreamLog.findMany({
        where: {
          userId: userPayload.id,
          OR: [
            { title: { contains: normalized, mode: "insensitive" } },
            { dreamEntry: { contains: normalized, mode: "insensitive" } },
          ],
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        select: { id: true, title: true, dreamEntry: true, createdAt: true },
      });

      const totalPages = Math.ceil(total / limit);
      const nextPage = currentPage < totalPages;

      sendResponse(res, 200, "Search results", {
        page: currentPage,
        nextPage,
        totalPages,
        dreamLogs,
      });
    } catch (error: any) {
      console.log(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

router.get(
  "/detail/:id",
  verifyToken,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const dreamLogId = req.params.id as string;
      const userPayload = (req as any).user;
      const foundUser = await db.user.findUnique({
        where: { id: userPayload.id },
      });

      if (!foundUser) {
        sendResponse(res, 404, "User not found");
        return;
      }

      const foundDreamLog = await db.dreamLog.findFirst({
        where: { id: dreamLogId, userId: userPayload.id },
        select: {
          id: true,
          title: true,
          shortText: true,
          dreamEntry: true,
          summarizedAnalysis: true,
          thoughtReflection: true,
          alignedAction: true,
          themes: true,
          visualSymbols: true,
          tones: true,
          createdAt: true,
          chatSessionId: true,
          dreamDate: true,
          isFullContent: true,
        },
      });

      if (!foundDreamLog) {
        return sendResponse(res, 404, "Dream log not found or unauthorized");
      }

      const foundChat = await db.chatSession.findFirst({
        where: { id: foundDreamLog.chatSessionId, userId: userPayload.id },
        select: {
          sessionId: true,
          chats: true,
          memorySummary: true,
          type: true,
        },
      });

      if (!foundChat) {
        return sendResponse(res, 404, "Chat session not found or unauthorized");
      }

      return sendResponse(res, 200, "Details fetched", {
        dreamLog: withAppSafeAnalysisLists(foundDreamLog),
        sessionId: foundChat.sessionId,
        type: foundChat.type,
        chats: foundChat.chats,
        memoryBank: { summary: foundChat.memorySummary },
      });
    } catch (error: any) {
      console.log(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

router.get(
  "/symbol",
  verifyToken,
  zValidator(symbolSchema, "query"),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const userPayload = (req as any).user;
      const foundUser = await db.user.findUnique({
        where: { id: userPayload.id },
      });

      if (!foundUser) {
        sendResponse(res, 404, "User not found");
        return;
      }

      const rawName = (req.query as any).name as string;
      const name = rawName.toLowerCase();

      const foundSymbol = await db.symbol.findFirst({
        where: { userId: userPayload.id, symbolName: name },
        select: {
          id: true,
          symbolName: true,
          symbolDescription: true,
          manifests: true,
          triggers: true,
          appearances: true,
          createdAt: true,
        },
      });

      if (!foundSymbol) {
        return sendResponse(res, 404, `Symbol "${name}" not found`);
      }

      const dreamLogs = await db.dreamLog.findMany({
        where: {
          userId: userPayload.id,
          OR: [
            { tones: { has: name } },
            { themes: { has: name } },
            { visualSymbols: { has: name } },
          ],
        },
        orderBy: { createdAt: "desc" },
        select: { id: true, title: true, dreamEntry: true, createdAt: true },
      });

      return sendResponse(res, 200, "Symbol details fetched", {
        symbol: foundSymbol,
        dreamLogs,
      });
    } catch (error: any) {
      console.log(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

router.get(
  "/symbols/all",
  verifyToken,
  zValidator(allSymbolSchema, "query"),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const userPayload = (req as any).user;
      const foundUser = await db.user.findUnique({
        where: { id: userPayload.id },
      });
      if (!foundUser) {
        sendResponse(res, 404, "User not found");
        return;
      }

      const rawPage = (req.query as any).page as string | undefined;
      const page = rawPage ? parseInt(rawPage, 10) : 1;
      const limit = 10;
      const skip = (page - 1) * limit;

      const rawSortBy = (req.query as any).sortby as string | undefined;
      const sortBy = rawSortBy ?? "alphabetically";

      const total = await db.symbol.count({
        where: { userId: userPayload.id },
      });

      const symbols = await db.symbol.findMany({
        where: { userId: userPayload.id },
        orderBy:
          sortBy === "appearances"
            ? { appearances: "desc" }
            : { symbolName: "asc" },
        skip,
        take: limit,
        select: {
          id: true,
          symbolName: true,
          appearances: true,
          createdAt: true,
        },
      });

      const totalPages = Math.ceil(total / limit);
      const nextPage = page < totalPages;

      return sendResponse(res, 200, "Symbols fetched successfully", {
        page,
        nextPage,
        totalPages,
        symbols,
      });
    } catch (error: any) {
      console.log(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

router.post(
  "/symbol/search",
  verifyToken,
  zValidator(searchDLSchema),
  async (req: Request, res: Response): Promise<void> => {
    const { query, page, sortby } = req.body;
    try {
      const userPayload = (req as any).user;

      const foundUser = await db.user.findUnique({
        where: { id: userPayload.id },
      });

      if (!foundUser) {
        sendResponse(res, 404, "User not found");
        return;
      }

      const normalized = query.trim();
      const currentPage = page ? parseInt(page, 10) : 1;
      const limit = 10;
      const skip = (currentPage - 1) * limit;

      const sortBy = sortby ?? "alphabetically";

      const total = await db.symbol.count({
        where: {
          userId: userPayload.id,
          symbolName: { contains: normalized, mode: "insensitive" },
        },
      });

      const symbols = await db.symbol.findMany({
        where: {
          userId: userPayload.id,
          symbolName: { contains: normalized, mode: "insensitive" },
        },
        orderBy:
          sortBy === "appearances"
            ? { appearances: "desc" }
            : { symbolName: "asc" },
        skip,
        take: limit,
        select: {
          id: true,
          symbolName: true,
          appearances: true,
          createdAt: true,
        },
      });

      const totalPages = Math.ceil(total / limit);
      const nextPage = currentPage < totalPages;

      return sendResponse(res, 200, "Symbol search results", {
        page: currentPage,
        nextPage,
        totalPages,
        symbols,
      });
    } catch (error: any) {
      console.log(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

router.put(
  "/detail/:id",
  verifyToken,
  zValidator(updateDreamLogSchema),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const userPayload = (req as any).user;
      const dreamLogId = req.params.id as string;
      const { title, dreamEntry, summarizedAnalysis, dreamDate } = req.body;

      const foundUser = await db.user.findUnique({
        where: { id: userPayload.id },
      });

      if (!foundUser) {
        return sendResponse(res, 404, "User not found");
      }

      const foundDreamLog = await db.dreamLog.findFirst({
        where: { id: dreamLogId, userId: userPayload.id },
      });

      if (!foundDreamLog) {
        return sendResponse(res, 404, "Dream log not found or unauthorized");
      }

      const updateData: any = {};
      if (title !== undefined) updateData.title = title;
      if (dreamEntry !== undefined) updateData.dreamEntry = dreamEntry;
      if (summarizedAnalysis !== undefined)
        updateData.summarizedAnalysis = summarizedAnalysis;
      if (dreamDate !== undefined && dreamDate !== null) {
        const datePart = String(dreamDate).slice(0, 10); // "YYYY-MM-DD"
        const [y, m, d] = datePart.split("-").map(Number);
        const parsed = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
        if (!isNaN(parsed.getTime())) {
          updateData.dreamDate = parsed;
        }
      }

      const updatedDreamLog = await db.dreamLog.update({
        where: { id: dreamLogId },
        data: updateData,
        select: {
          id: true,
          title: true,
          dreamEntry: true,
          summarizedAnalysis: true,
          dreamDate: true,
          updatedAt: true,
          createdAt: true,
        },
      });

      return sendResponse(res, 200, "Dream log updated successfully", {
        dreamLog: updatedDreamLog,
      });
    } catch (error: any) {
      console.log(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

router.delete(
  "/delete/:id",
  verifyToken,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const userPayload = (req as any).user;
      const dreamLogId = req.params.id as string;

      const foundUser = await db.user.findUnique({
        where: { id: userPayload.id },
      });

      if (!foundUser) {
        sendResponse(res, 404, "User not found");
        return;
      }

      const foundDream = await db.dreamLog.findFirst({
        where: { id: dreamLogId, userId: userPayload.id },
        include: { chatSession: true },
      });

      if (!foundDream) {
        sendResponse(res, 404, "Dream not found or unauthorized");
        return;
      }

      if (foundDream.chatSession?.memorySummary) {
        const dateString = moment(foundDream.createdAt)
          .tz(foundUser.timeZone)
          .format("YYYY-MM-DD");
        const localDate = new Date(dateString);

        const existingMB = await db.memoryBank.findUnique({
          where: { userId_date: { userId: userPayload.id, date: localDate } },
        });

        if (existingMB) {
          const updatedSummary = existingMB.summary
            .replace(foundDream.chatSession.memorySummary.trim(), "")
            .replace(/\n{2,}/g, "\n") // clean double newlines
            .trim();

          if (updatedSummary.length === 0) {
            await db.memoryBank.delete({
              where: {
                userId_date: { userId: userPayload.id, date: localDate },
              },
            });
          } else {
            await db.memoryBank.update({
              where: {
                userId_date: { userId: userPayload.id, date: localDate },
              },
              data: { summary: updatedSummary },
            });
          }
        }
      }

      const allNames = [
        ...(foundDream.tones || []),
        ...(foundDream.themes || []),
        ...(foundDream.visualSymbols || []),
      ];

      for (const name of allNames) {
        const existingSymbol = await db.symbol.findFirst({
          where: { userId: userPayload.id, symbolName: name },
        });

        if (existingSymbol) {
          const updatedCount = existingSymbol.appearances - 1;
          if (updatedCount > 0) {
            await db.symbol.update({
              where: { id: existingSymbol.id },
              data: { appearances: updatedCount },
            });
          } else {
            await db.symbol.delete({
              where: { id: existingSymbol.id },
            });
          }
        }
      }

      await db.dreamLog.delete({ where: { id: dreamLogId } });

      await db.chatSession.delete({
        where: { id: foundDream.chatSessionId },
      });

      return sendResponse(res, 200, "Dream log deleted successfully!");
    } catch (error: any) {
      console.log(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

export default router;
