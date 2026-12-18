import express, { Request, Response } from "express";
const router = express.Router();
import moment from "moment-timezone";

import db from "../lib/db";
import { zValidator } from "../utils/validator-wrapper";
import { sendResponse } from "../utils/response";
import { verifyToken } from "../middleware/verifyToken";
import {
  historyMBSchema,
  saveMBSchema,
  searchMBSchema,
  updateMBSchema,
} from "../schemas/memoryBank.schema";

router.post(
  "/save",
  verifyToken,
  zValidator(saveMBSchema),
  async (req: Request, res: Response): Promise<void> => {
    const { summary } = req.body;
    try {
      const userPayload = (req as any).user;

      const foundUser = await db.user.findUnique({
        where: { id: userPayload.id },
      });

      if (!foundUser) {
        sendResponse(res, 404, "User not found");
        return;
      }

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
            summary: summary.trim(),
          },
        });
        return sendResponse(res, 201, "Memory bank created");
      } else {
        const updatedSummary = [existingMB.summary.trim(), summary.trim()]
          .filter(Boolean)
          .join("\n");

        await db.memoryBank.update({
          where: { userId_date: { userId: userPayload.id, date: today } },
          data: { summary: updatedSummary },
        });
        return sendResponse(res, 200, "Memory bank updated");
      }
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
  zValidator(historyMBSchema, "query"),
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

      const total = await db.memoryBank.count({
        where: { userId: userPayload.id },
      });

      const banks = await db.memoryBank.findMany({
        where: { userId: userPayload.id },
        orderBy: { date: "desc" },
        skip,
        take: limit,
        select: {
          id: true,
          date: true,
          summary: true,
        },
      });

      const totalPages = Math.ceil(total / limit);
      const nextPage = page < totalPages;

      return sendResponse(res, 200, "Memory bank history fetched", {
        page,
        nextPage,
        totalPages,
        memories: banks,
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
  zValidator(searchMBSchema),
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

      const currentPage = page ? parseInt(page, 10) : 1;
      const limit = 10;
      const skip = (currentPage - 1) * limit;

      const allBanks = await db.memoryBank.findMany({
        where: { userId: userPayload.id },
        orderBy: { date: "desc" },
        select: { id: true, date: true, summary: true },
      });

      const normalized = query.trim().toLowerCase();
      const matching = allBanks.filter((bank) =>
        bank.summary.toLowerCase().includes(normalized)
      );

      const total = matching.length;
      const totalPages = Math.ceil(total / limit);
      const paged = matching.slice(skip, skip + limit);
      const nextPage = currentPage < totalPages;

      return sendResponse(res, 200, "Search results", {
        page: currentPage,
        nextPage,
        totalPages,
        memories: paged,
      });
    } catch (error: any) {
      console.log(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

router.put(
  "/update",
  verifyToken,
  zValidator(updateMBSchema),
  async (req: Request, res: Response): Promise<void> => {
    const { memoryId, summary } = req.body;
    try {
      const userPayload = (req as any).user;

      const foundUser = await db.user.findUnique({
        where: { id: userPayload.id },
      });

      if (!foundUser) {
        sendResponse(res, 404, "User not found");
        return;
      }

      const existing = await db.memoryBank.findUnique({
        where: { id: memoryId, userId: userPayload.id },
      });

      if (!existing) {
        return sendResponse(
          res,
          404,
          "Memory record not found or unauthorized"
        );
      }

      await db.memoryBank.update({
        where: { id: memoryId },
        data: { summary: summary.trim() },
      });

      return sendResponse(res, 200, "Memory summary updated");
    } catch (error: any) {
      console.log(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

export default router;
