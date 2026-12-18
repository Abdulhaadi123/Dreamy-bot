import express, { Request, Response } from "express";
const router = express.Router();
import moment from "moment-timezone";
import axios from "axios";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";

import db from "../lib/db";
import { zValidator } from "../utils/validator-wrapper";
import { sendResponse } from "../utils/response";
import { withAppSafeAnalysisLists } from "../utils/dreamLogResponse";
import { verifyToken } from "../middleware/verifyToken";
import { handleChatExport, ExportError } from "../services/exportChat";

const exportRateLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 15,
  keyGenerator: (req) => (req as any).user?.id || ipKeyGenerator(req.ip ?? ""),
  handler: (_req, res) => {
    sendResponse(
      res,
      429,
      "Too many export requests. You can export up to 15 times per hour."
    );
  },
  standardHeaders: true,
  legacyHeaders: false,
});
import { sendDreamReportEmail } from "../lib/email";
import {
  endChatSchema,
  exportSchema,
  guestSchema,
  historySchema,
  querySchema,
  searchSchema,
  forceInsightSchema,
} from "../schemas/chat.schema";

interface objectData {
  name: string;
  description: string;
  manifests: string;
  triggers: string;
}

const aiClient = axios.create({
  baseURL: process.env.AI_API_URL,
  timeout: 5 * 60 * 1000,
});

router.post(
  "/guest",
  zValidator(guestSchema),
  async (req: Request, res: Response): Promise<void> => {
    const { userIP, sessionId, query, response } = req.body;
    try {
      const existingSession = await db.chatSession.findUnique({
        where: { sessionId },
      });

      if (!existingSession) {
        await db.chatSession.create({
          data: {
            userIP,
            sessionId,
            type: "dream_description",
            chats: [{ query, response }],
          },
        });
        sendResponse(res, 201, "Chat session created successfully.");
        return;
      }

      if (existingSession.userIP !== userIP) {
        sendResponse(
          res,
          403,
          "IP mismatch: not authorized to update this session."
        );
        return;
      }

      const existingChats = existingSession.chats as {
        query: string;
        response: string;
      }[];
      const updatedChats = [...existingChats, { query, response }];
      await db.chatSession.update({
        where: { sessionId },
        data: { chats: updatedChats },
      });
      sendResponse(res, 200, "Chat session updated successfully.");
    } catch (error: any) {
      console.log(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

router.post(
  "/save",
  verifyToken,
  zValidator(querySchema),
  async (req: Request, res: Response): Promise<void> => {
    const { sessionId, type, query, response } = req.body;
    try {
      const userPayload = (req as any).user;

      const foundUser = await db.user.findUnique({
        where: { id: userPayload.id },
      });

      if (!foundUser) {
        sendResponse(res, 404, "User not found");
        return;
      }

      const existingSession = await db.chatSession.findUnique({
        where: { sessionId },
      });

      if (!existingSession) {
        await db.chatSession.create({
          data: {
            userId: userPayload.id,
            sessionId,
            type,
            chats: [{ query, response }],
          },
        });
        sendResponse(res, 201, "Chat session created successfully.");
        return;
      }

      if (existingSession.type !== type) {
        sendResponse(
          res,
          400,
          `Type mismatch: session is "${existingSession.type}", but got "${type}"`
        );
        return;
      }

      const existingChats = existingSession.chats as {
        query: string;
        response: string;
      }[];

      const updatedChats = [...existingChats, { query, response }];

      await db.chatSession.update({
        where: { sessionId },
        data: {
          chats: updatedChats,
        },
      });

      sendResponse(res, 200, "Chat session updated successfully.");
    } catch (error: any) {
      console.log(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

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

      const total = await db.chatSession.count({
        where: { userId: userPayload.id },
      });
      const sessions = await db.chatSession.findMany({
        where: { userId: userPayload.id },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        select: {
          id: true,
          type: true,
          sessionId: true,
          chats: true,
          endChatStatus: true,
          errorMessage: true,
          statusCode: true,
          createdAt: true,
        },
      });

      const totalPages = Math.ceil(total / limit);
      const nextPage = page < totalPages;

      sendResponse(res, 200, "Chat history fetched", {
        page,
        nextPage,
        totalPages,
        sessions,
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

      const allSessions = await db.chatSession.findMany({
        where: { userId: userPayload.id },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          type: true,
          sessionId: true,
          chats: true,
          endChatStatus: true,
          errorMessage: true,
          statusCode: true,
          createdAt: true,
        },
      });

      const matchingSessions = allSessions.filter((sess) =>
        (sess.chats as { query: string; response: string }[]).some((c) => {
          const q = c.query.toLowerCase();
          const r = c.response.toLowerCase();
          return q.includes(normalized) || r.includes(normalized);
        })
      );

      const total = matchingSessions.length;
      const totalPages = Math.ceil(total / limit);
      const paged = matchingSessions.slice(skip, skip + limit);
      const nextPage = currentPage < totalPages;

      sendResponse(res, 200, "Search results", {
        page: currentPage,
        nextPage,
        totalPages,
        sessions: paged,
      });
    } catch (error: any) {
      console.log(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

router.get(
  "/overview",
  verifyToken,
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

      const memories = await db.memoryBank.findMany({
        where: { userId: userPayload.id },
        orderBy: { date: "desc" },
        take: 10,
        select: { id: true, date: true, summary: true },
      });

      const dreamLogs = await db.dreamLog.findMany({
        where: { userId: userPayload.id },
        orderBy: { createdAt: "desc" },
        take: 10,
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
          isFullContent: true,
        },
      });

      return sendResponse(
        res,
        200,
        "Memories and dream logs fetched successfully",
        { memories, dreamLogs: dreamLogs.map(withAppSafeAnalysisLists) }
      );
    } catch (error: any) {
      console.log(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

router.get(
  "/admin/overview/:id",
  verifyToken,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { id: sessionId } = (req as any).params;
      const { id: userId } = req.query as { id?: string };

      let memories: any[] = [];

      if (userId) {
        memories = await db.memoryBank.findMany({
          where: { userId },
          orderBy: { date: "desc" },
          take: 10,
          select: { id: true, date: true, summary: true },
        });
      }

      const dreamLogs = await db.dreamLog.findMany({
        where: { chatSessionId: sessionId },
        orderBy: { createdAt: "desc" },
        take: 10,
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
          isFullContent: true,
        },
      });

      return sendResponse(
        res,
        200,
        "Memories and dream logs fetched successfully",
        { memories, dreamLogs }
      );
    } catch (error: any) {
      console.log(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

router.post(
  "/end",
  verifyToken,
  zValidator(endChatSchema),
  async (req: Request, res: Response): Promise<void> => {
    const { sessionId, user_type, chat_mode, messages } = req.body;
    try {
      const userPayload = (req as any).user;
      const foundUser = await db.user.findUnique({
        where: { id: userPayload.id },
      });
      if (!foundUser) {
        sendResponse(res, 404, "User not found");
        return;
      }

      const foundChat = await db.chatSession.findUnique({
        where: { sessionId, userId: userPayload.id },
      });

      if (!foundChat) {
        sendResponse(res, 404, "Chat session not found or unauthorized");
        return;
      }

      if (foundChat.type === "dream_description" && chat_mode !== "dream") {
        return sendResponse(
          res,
          400,
          "Invalid chat_mode: this session requires chat_mode = 'dream'"
        );
      }

      const payload = {
        user_id: userPayload.id,
        user_type,
        messages,
        model: "",
      };

      // Set PROCESSING status before AI calls so frontend knows it's in progress
      await db.chatSession.update({
        where: { sessionId, userId: userPayload.id },
        data: { statusCode: "processing" },
      });

      if (foundChat.type === "dream_description") {
        const existingDraft = await db.dreamLog.findFirst({
          where: { userId: userPayload.id, chatSessionId: foundChat.id },
        });

        if (!existingDraft) {
          const firstUserMsg = messages.find((m: any) => m.isUser);
          const dreamEntryText = firstUserMsg ? firstUserMsg.query : "NA";

          await db.dreamLog.create({
            data: {
              userId: userPayload.id,
              chatSessionId: foundChat.id,
              title: "Dream - " + moment().tz(foundUser.timeZone).format("DD MMM YYYY"),
              shortText: "NA",
              dreamEntry: dreamEntryText,
              summarizedAnalysis: "NA",
              thoughtReflection: "NA",
              alignedAction: "NA",
              description: "NA",
              themes: [],
              visualSymbols: [],
              tones: [],
              isFullContent: false,
            },
          });
        }
      }

      const summarizePromise = aiClient.post(`/chat/summarize`, payload);

      const analyzePromise: Promise<any> =
        chat_mode === "dream"
          ? aiClient.post(`/chat/analyze`, payload)
          : Promise.resolve(null);

      const [summarizeRes, analyzeRes] = await Promise.all([
        summarizePromise,
        analyzePromise,
      ]);

      const summarizeOk = summarizeRes?.data?.statusCode === 200;
      const analyzeOk =
        chat_mode !== "dream" || analyzeRes?.data?.statusCode === 200;
      const isBrevityError =
        chat_mode === "dream" && analyzeRes?.data?.statusCode === 400;

      const verifyChatStillExists = await db.chatSession.findUnique({
        where: { sessionId, userId: userPayload.id },
      });

      if (!verifyChatStillExists) {
        sendResponse(res, 404, "Chat session not found after analysis");
        return;
      }

      if (summarizeOk && (analyzeOk || isBrevityError)) {
        const { summary: memorySummary } = summarizeRes?.data?.data;
        await db.chatSession.update({
          where: { sessionId, userId: userPayload.id },
          data: {
            endChatStatus: true,
            errorMessage: null,
            statusCode: null,
            memorySummary: memorySummary.trim(),
          },
        });

        const dateString = moment().tz(foundUser.timeZone).format("YYYY-MM-DD");
        const today = new Date(dateString);
        const existingMB = await db.memoryBank.findUnique({
          where: { userId_date: { userId: userPayload.id, date: today } },
        });

        if (!existingMB) {
          await db.memoryBank.create({
            data: {
              userId: userPayload.id,
              date: today,
              summary: memorySummary.trim(),
            },
          });
        } else {
          const updatedSummary = [
            existingMB.summary.trim(),
            memorySummary.trim(),
          ]
            .filter(Boolean)
            .join("\n");

          await db.memoryBank.update({
            where: { userId_date: { userId: userPayload.id, date: today } },
            data: { summary: updatedSummary },
          });
        }

        if (foundChat.type === "dream_description") {
          const isFull = analyzeOk;
          let titleVal = "";
          let shortTextVal = "";
          let dreamEntryVal = "";
          let summarizedAnalysisVal = "";
          let thoughtReflectionVal = "";
          let alignedActionVal = "";
          let descriptionVal = "";
          let themeNames: string[] = [];
          let visualNames: string[] = [];
          let toneNames: string[] = [];
          let allSymbols: any[] = [];

          if (isFull) {
            const {
              title,
              shortText,
              dreamDescription,
              themes,
              visualSymbols,
              summary: {
                dreamEntry,
                summarizedAnalysis,
                thoughtReflection,
                alignedAction,
              },
              tones,
            } = analyzeRes?.data?.data;

            titleVal = title;
            shortTextVal = shortText;
            dreamEntryVal = dreamEntry;
            summarizedAnalysisVal = summarizedAnalysis;
            thoughtReflectionVal = thoughtReflection;
            alignedActionVal = alignedAction;
            descriptionVal = dreamDescription;
            toneNames = tones.map((t: objectData) => t.name.toLowerCase());
            themeNames = themes.map((t: objectData) => t.name.toLowerCase());
            visualNames = visualSymbols.map((v: objectData) =>
              v.name.toLowerCase()
            );
            allSymbols = [
              ...tones.map((t: objectData) => ({
                name: t.name.toLowerCase(),
                description: t.description,
                manifests: t.manifests,
                triggers: t.triggers,
              })),
              ...themes.map((t: objectData) => ({
                name: t.name.toLowerCase(),
                description: t.description,
                manifests: t.manifests,
                triggers: t.triggers,
              })),
              ...visualSymbols.map((v: objectData) => ({
                name: v.name.toLowerCase(),
                description: v.description,
                manifests: v.manifests,
                triggers: v.triggers,
              })),
            ];
          } else {
            titleVal = "Dream - " + moment().tz(foundUser.timeZone).format("DD MMM YYYY");
            shortTextVal = "NA";
            dreamEntryVal = messages.find((m: any) => m.isUser)?.query || "No dream details detected";
            summarizedAnalysisVal = "No summary available";
            thoughtReflectionVal = "NA";
            alignedActionVal = "NA";
            descriptionVal = "NA";
            toneNames = [];
            themeNames = [];
            visualNames = [];
            allSymbols = [];
          }

          const existingDream = await db.dreamLog.findFirst({
            where: { userId: userPayload.id, chatSessionId: foundChat.id },
            select: {
              id: true,
              tones: true,
              themes: true,
              visualSymbols: true,
            },
          });
          if (!existingDream) {
            await db.dreamLog.create({
              data: {
                userId: userPayload.id,
                chatSessionId: foundChat.id,
                title: titleVal,
                shortText: shortTextVal,
                dreamEntry: dreamEntryVal,
                summarizedAnalysis: summarizedAnalysisVal,
                thoughtReflection: thoughtReflectionVal,
                alignedAction: alignedActionVal,
                description: descriptionVal,
                themes: themeNames,
                visualSymbols: visualNames,
                tones: toneNames,
                isFullContent: isFull,
              },
            });
            for (const {
              name,
              description,
              manifests,
              triggers,
            } of allSymbols) {
              const existing = await db.symbol.findFirst({
                where: { userId: userPayload.id, symbolName: name },
              });
              if (existing) {
                await db.symbol.update({
                  where: { id: existing.id },
                  data: { appearances: existing.appearances + 1 },
                });
              } else {
                await db.symbol.create({
                  data: {
                    userId: userPayload.id,
                    symbolName: name,
                    symbolDescription: description,
                    manifests,
                    triggers,
                    appearances: 1,
                  },
                });
              }
            }
          } else {
            const oldNames = [
              ...existingDream.tones.map((n) => n),
              ...existingDream.themes.map((n) => n),
              ...existingDream.visualSymbols.map((n) => n),
            ];
            await db.dreamLog.update({
              where: { id: existingDream.id },
              data: {
                title: titleVal,
                shortText: shortTextVal,
                dreamEntry: dreamEntryVal,
                summarizedAnalysis: summarizedAnalysisVal,
                thoughtReflection: thoughtReflectionVal,
                alignedAction: alignedActionVal,
                description: descriptionVal,
                themes: themeNames,
                visualSymbols: visualNames,
                tones: toneNames,
                isFullContent: isFull,
              },
            });
            for (const name of oldNames) {
              const sym = await db.symbol.findFirst({
                where: { userId: userPayload.id, symbolName: name },
              });
              if (sym) {
                const updatedCount = sym.appearances - 1;
                if (updatedCount > 0) {
                  await db.symbol.update({
                    where: { id: sym.id },
                    data: { appearances: updatedCount },
                  });
                } else {
                  await db.symbol.delete({
                    where: { id: sym.id },
                  });
                }
              }
            }
            for (const {
              name,
              description,
              manifests,
              triggers,
            } of allSymbols) {
              const existing = await db.symbol.findFirst({
                where: { userId: userPayload.id, symbolName: name },
              });
              if (existing) {
                await db.symbol.update({
                  where: { id: existing.id },
                  data: { appearances: existing.appearances + 1 },
                });
              } else {
                await db.symbol.create({
                  data: {
                    userId: userPayload.id,
                    symbolName: name,
                    symbolDescription: description,
                    manifests,
                    triggers,
                    appearances: 1,
                  },
                });
              }
            }
          }
        }

        return sendResponse(res, 200, "Chat ended successfully!");
      } else {
        let status: number;
        let message: string;

        if (!summarizeOk) {
          status = summarizeRes.data?.statusCode || 500;
          message = summarizeRes.data?.message || "Failed to summarize chat";
        } else {
          status = analyzeRes.data?.statusCode || 500;
          message = analyzeRes.data?.message || "Failed to analyze dream";
        }

        await db.chatSession.update({
          where: { sessionId, userId: userPayload.id },
          data: {
            endChatStatus: false,
            errorMessage: message,
            statusCode: String(status),
          },
        });

        return sendResponse(res, status, message);
      }
    } catch (error: any) {
      console.log(error);
      // Update DB so session doesn't get stuck in PROCESSING on crash
      try {
        await db.chatSession.update({
          where: { sessionId, userId: (req as any).user?.id },
          data: {
            endChatStatus: false,
            errorMessage: error?.message || "Internal server error",
            statusCode: "500",
          },
        });
      } catch (dbError) {
        console.log("DB update failed in catch block:", dbError);
      }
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
      const chatId = String(req.params.id);

      const foundUser = await db.user.findUnique({
        where: { id: userPayload.id },
      });

      if (!foundUser) {
        sendResponse(res, 404, "User not found");
        return;
      }

      const foundChat = await db.chatSession.findFirst({
        where: { id: chatId, userId: userPayload.id },
      });

      if (!foundChat) {
        sendResponse(res, 404, "Chat not found or unauthorized");
        return;
      }

      if (foundChat.memorySummary) {
        const dateString = moment(foundChat.createdAt)
          .tz(foundUser.timeZone)
          .format("YYYY-MM-DD");
        const localDate = new Date(dateString);

        const existingMB = await db.memoryBank.findUnique({
          where: { userId_date: { userId: userPayload.id, date: localDate } },
        });

        if (existingMB) {
          const updatedSummary = existingMB.summary
            .replace(foundChat.memorySummary.trim(), "")
            .replace(/\n{2,}/g, "\n") // remove double line breaks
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

      if (foundChat.type === "dream_description") {
        const foundDream = await db.dreamLog.findFirst({
          where: { userId: userPayload.id, chatSessionId: foundChat.id },
        });

        if (foundDream) {
          const allNames = [
            ...(foundDream.tones || []),
            ...(foundDream.themes || []),
            ...(foundDream.visualSymbols || []),
          ];

          for (const name of allNames) {
            const symbol = await db.symbol.findFirst({
              where: { userId: userPayload.id, symbolName: name },
            });

            if (symbol) {
              const updatedCount = symbol.appearances - 1;
              if (updatedCount > 0) {
                await db.symbol.update({
                  where: { id: symbol.id },
                  data: { appearances: updatedCount },
                });
              } else {
                await db.symbol.delete({
                  where: { id: symbol.id },
                });
              }
            }
          }

          await db.dreamLog.delete({ where: { id: foundDream.id } });
        }
      }

      await db.chatSession.delete({ where: { id: chatId } });

      sendResponse(res, 200, "Chat deleted successfully!");
      return;
    } catch (error: any) {
      console.log(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

router.post(
  "/export",
  verifyToken,
  exportRateLimit,
  zValidator(exportSchema),
  async (req: Request, res: Response) => {
    try {
      const { dreamLogId, email } = req.body;
      const userPayload = (req as any).user;

      const foundUser = await db.user.findUnique({
        where: { id: userPayload.id },
      });

      if (!foundUser) return sendResponse(res, 404, "User not found");

      const result = await handleChatExport(userPayload.id, dreamLogId);

      const recipientEmail =
        email && email.trim() ? email.trim() : foundUser.email;

      let emailed = false;

      try {
        await sendDreamReportEmail(
          recipientEmail,
          foundUser.firstName,
          result.dreamTitle,
          result.pdfBuffer
        );
        emailed = true;
      } catch (emailError) {
        console.error("Failed to send dream report email:", emailError);
      }

      return sendResponse(res, 200, "PDF generated successfully", {
        pdfUrl: result.pdfUrl,
        cached: result.cached,
        emailed,
      });
    } catch (error: any) {
      if (error instanceof ExportError) {
        return sendResponse(res, error.statusCode, error.message);
      }

      console.error("Error exporting chat to PDF:", error);

      return sendResponse(
        res,
        500,
        error.message || "Failed to export chat to PDF"
      );
    }
  }
);

router.post(
  "/force-insight",
  verifyToken,
  zValidator(forceInsightSchema),
  async (req: Request, res: Response): Promise<void> => {
    const { sessionId } = req.body;
    try {
      const userPayload = (req as any).user;

      const foundUser = await db.user.findUnique({
        where: { id: userPayload.id },
      });
      if (!foundUser) {
        sendResponse(res, 404, "User not found");
        return;
      }

      const foundChat = await db.chatSession.findUnique({
        where: { sessionId, userId: userPayload.id },
      });
      if (!foundChat) {
        sendResponse(res, 404, "Chat session not found or unauthorized");
        return;
      }

      // Fetch the existing dream log (must have isFullContent: false)
      const existingDream = await db.dreamLog.findFirst({
        where: { userId: userPayload.id, chatSessionId: foundChat.id },
        select: {
          id: true,
          tones: true,
          themes: true,
          visualSymbols: true,
          isFullContent: true,
        },
      });

      if (!existingDream) {
        sendResponse(res, 404, "Dream log not found for this session");
        return;
      }

      if (existingDream.isFullContent) {
        sendResponse(res, 400, "Dream log already has full insights");
        return;
      }

      // Build payload from stored chats
      const storedChats = foundChat.chats as { query: string; response: string }[];
      const messages = storedChats.map((c) => ({
        query: c.query,
        response: c.response,
        isUser: true,
      }));

      const payload = {
        user_id: userPayload.id,
        user_type: "free",
        messages,
        model: "",
      };

      // Set PROCESSING status so frontend knows it's in progress
      await db.chatSession.update({
        where: { sessionId, userId: userPayload.id },
        data: { statusCode: "processing" },
      });

      // Call Python /chat/analyze-force
      const analyzeRes = await aiClient.post(`/chat/analyze-force`, payload);
      const analyzeOk = analyzeRes?.data?.statusCode === 200;

      if (!analyzeOk) {
        const status = analyzeRes?.data?.statusCode || 500;
        const message = analyzeRes?.data?.message || "Force analysis failed";

        await db.chatSession.update({
          where: { sessionId, userId: userPayload.id },
          data: {
            statusCode: String(status),
            errorMessage: message,
          },
        });

        sendResponse(res, status, message);
        return;
      }

      const {
        title,
        shortText,
        dreamDescription,
        themes,
        visualSymbols,
        summary: {
          dreamEntry,
          summarizedAnalysis,
          thoughtReflection,
          alignedAction,
        },
        tones,
      } = analyzeRes?.data?.data;

      const toneNames = tones.map((t: objectData) => t.name.toLowerCase());
      const themeNames = themes.map((t: objectData) => t.name.toLowerCase());
      const visualNames = visualSymbols.map((v: objectData) => v.name.toLowerCase());
      const allSymbols = [
        ...tones.map((t: objectData) => ({
          name: t.name.toLowerCase(),
          description: t.description,
          manifests: t.manifests,
          triggers: t.triggers,
        })),
        ...themes.map((t: objectData) => ({
          name: t.name.toLowerCase(),
          description: t.description,
          manifests: t.manifests,
          triggers: t.triggers,
        })),
        ...visualSymbols.map((v: objectData) => ({
          name: v.name.toLowerCase(),
          description: v.description,
          manifests: v.manifests,
          triggers: v.triggers,
        })),
      ];

      // Update dream log with full insights
      await db.dreamLog.update({
        where: { id: existingDream.id },
        data: {
          title,
          shortText,
          dreamEntry,
          summarizedAnalysis,
          thoughtReflection,
          alignedAction,
          description: dreamDescription,
          themes: themeNames,
          visualSymbols: visualNames,
          tones: toneNames,
          isFullContent: true,
        },
      });

      // Remove old symbol appearances (they were empty before so skip decrement)
      // Add new symbol appearances
      for (const { name, description, manifests, triggers } of allSymbols) {
        const existing = await db.symbol.findFirst({
          where: { userId: userPayload.id, symbolName: name },
        });
        if (existing) {
          await db.symbol.update({
            where: { id: existing.id },
            data: { appearances: existing.appearances + 1 },
          });
        } else {
          await db.symbol.create({
            data: {
              userId: userPayload.id,
              symbolName: name,
              symbolDescription: description,
              manifests,
              triggers,
              appearances: 1,
            },
          });
        }
      }

      // Clear PROCESSING status on success
      await db.chatSession.update({
        where: { sessionId, userId: userPayload.id },
        data: {
          statusCode: null,
          errorMessage: null,
        },
      });

      return sendResponse(res, 200, "Force insight generated successfully!");
    } catch (error: any) {
      console.log(error);
      try {
        await db.chatSession.update({
          where: { sessionId, userId: (req as any).user?.id },
          data: {
            statusCode: "500",
            errorMessage: error?.message || "Internal server error",
          },
        });
      } catch (dbError) {
        console.log("DB update failed in catch block of force-insight:", dbError);
      }
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

export default router;

