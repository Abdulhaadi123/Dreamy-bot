import axios from "axios";
import db from "../lib/db";
import generatePdfBuffer from "../lib/pdfGenerator";
import { uploadPdfBuffer } from "../lib/s3";

export interface ExportResult {
  pdfUrl: string;
  cached: boolean;
  pdfBuffer: Buffer;
  dreamTitle: string;
}

export async function handleChatExport(
  userId: string,
  dreamLogId: string
): Promise<ExportResult> {
  const dreamLog = await db.dreamLog.findUnique({
    where: { id: dreamLogId },
    include: {
      chatSession: {
        select: {
          id: true,
          sessionId: true,
          type: true,
          chats: true,
          memorySummary: true,
          createdAt: true,
          user: {
            select: {
              firstName: true,
              lastName: true,
              email: true,
              timeZone: true,
            },
          },
        },
      },
    },
  });

  if (!dreamLog) {
    throw new ExportError(404, "Dream log not found");
  }

  if (dreamLog.userId !== userId) {
    throw new ExportError(403, "You do not own this dream log");
  }

  const chatSession = dreamLog.chatSession;

  const existingExport = await db.pdfExport.findFirst({
    where: {
      chatSessionId: chatSession.id,
      status: "completed",
    },
    orderBy: {
      sessionUpdatedAt: "desc",
    },
  });

  if (
    existingExport &&
    existingExport.pdfUrl &&
    existingExport.completedAt &&
    existingExport.completedAt.getTime() >= dreamLog.updatedAt.getTime()
  ) {
    try {
      const response = await axios.get(existingExport.pdfUrl, {
        responseType: "arraybuffer",
      });

      const pdfBuffer = Buffer.from(response.data);

      return {
        cached: true,
        dreamTitle: dreamLog.title,
        pdfUrl: existingExport.pdfUrl,
        pdfBuffer,
      };
    } catch {
      // PDF no longer exists on S3, fall through to regenerate
    }
  }

  const isReportProcessing = await db.pdfExport.findFirst({
    where: {
      chatSessionId: chatSession.id,
      status: {
        in: ["pending", "processing"],
      },
    },
  });

  if (isReportProcessing) {
    throw new ExportError(400, "Export already in progress for this session");
  }

  const pdfExport = await db.pdfExport.upsert({
    where: {
      chatSessionId_sessionUpdatedAt: {
        chatSessionId: chatSession.id,
        sessionUpdatedAt: chatSession.createdAt,
      },
    },
    update: {
      status: "processing",
      pdfUrl: null,
      completedAt: null,
    },
    create: {
      userId,
      chatSessionId: chatSession.id,
      status: "processing",
      sessionUpdatedAt: chatSession.createdAt,
    },
  });

  const chats = chatSession.chats as Array<{
    query: string;
    response: string;
  }>;

  const emailTemplateData = {
    chatSessionId: chatSession.id,
    userId,
    sessionId: chatSession.sessionId,
    type: chatSession.type,
    chats,
    memorySummary: chatSession.memorySummary || undefined,
    createdAt: chatSession.createdAt,
    dreamLog: {
      title: dreamLog.title,
      shortText: dreamLog.shortText,
      dreamEntry: dreamLog.dreamEntry,
      summarizedAnalysis: dreamLog.summarizedAnalysis,
      thoughtReflection: dreamLog.thoughtReflection,
      alignedAction: dreamLog.alignedAction,
      themes: dreamLog.themes,
      visualSymbols: dreamLog.visualSymbols,
      tones: dreamLog.tones,
      dreamDate: dreamLog.dreamDate,
    },
    userName: chatSession.user
      ? `${chatSession.user.firstName} ${chatSession.user.lastName}`
      : undefined,
    userEmail: chatSession.user?.email,
    timeZone: chatSession.user?.timeZone || "UTC",
  };

  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error("PDF generation timed out")), 15000);
    });

    const pdfBuffer = await Promise.race([
      generatePdfBuffer(emailTemplateData),
      timeoutPromise,
    ]);

    const pdfUrl = await uploadPdfBuffer(pdfBuffer, chatSession.sessionId);

    await db.pdfExport.update({
      where: { id: pdfExport.id },
      data: {
        status: "completed",
        pdfUrl,
        completedAt: new Date(),
      },
    });

    return {
      pdfUrl,
      cached: false,
      pdfBuffer,
      dreamTitle: dreamLog.title,
    };
  } catch (pdfError: any) {
    await db.pdfExport.update({
      where: { id: pdfExport.id },
      data: { status: "failed" },
    });

    console.error("Error during PDF generation/upload:", pdfError);

    if (pdfError.message === "PDF generation timed out") {
      throw new ExportError(409, "PDF generation timed out. Please try again.");
    }

    throw new ExportError(
      500,
      pdfError.message || "Failed to export chat to PDF"
    );
  }
}

export class ExportError extends Error {
  statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}
