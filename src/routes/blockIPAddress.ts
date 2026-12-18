import express, { Request, Response } from "express";
import db from "../lib/db";
import { sendResponse } from "../utils/response";
import { verifyToken } from "../middleware/verifyToken";
import verifyAdmin from "../middleware/verifyAdmin";
import {
  createBlockedIpValidator,
  deleteBlockedIpValidator,
  listBlockedIpValidator,
} from "../validators/blockedIpValidators";

const router = express.Router();

router.get(
  "/",
  verifyToken,
  verifyAdmin,
  listBlockedIpValidator,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const rawPage = (req.query as any).page as string | undefined;
      const rawIsActive = (req.query as any).isActive as string | undefined;
      const page = rawPage ? parseInt(rawPage, 10) : 1;
      const limit = 10;
      const skip = (page - 1) * limit;

      const whereClause: any = {};
      if (rawIsActive !== undefined) {
        whereClause.isActive = rawIsActive === "true";
      }

      const total = await db.blockedIp.count({ where: whereClause });
      const blockedIps = await db.blockedIp.findMany({
        where: whereClause,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        select: {
          id: true,
          ipAddress: true,
          blockedBy: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      const totalPages = Math.ceil(total / limit);
      const nextPage = page < totalPages;

      sendResponse(res, 200, "Blocked IP list fetched", {
        page,
        nextPage,
        totalPages,
        total,
        blockedIps,
      });
    } catch (error: any) {
      console.error("Error fetching blocked IPs:", error);
      sendResponse(res, 500, error?.message);
    }
  }
);

router.post(
  "/",
  verifyToken,
  verifyAdmin,
  createBlockedIpValidator,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const requester = (req as any).user;
      const { ipAddress, blockedBy } = req.body;

      const existing = await db.blockedIp.findUnique({
        where: { ipAddress: ipAddress.trim() },
      });

      if (existing) {
        sendResponse(res, 409, "IP address is already in the blocked list");
        return;
      }

      const created = await db.blockedIp.create({
        data: {
          ipAddress: ipAddress.trim(),
          blockedBy: blockedBy || requester.id,
          isActive: true,
        },
        select: {
          id: true,
          ipAddress: true,
          blockedBy: true,
          isActive: true,
          createdAt: true,
        },
      });

      sendResponse(res, 201, "IP address blocked successfully", created);
    } catch (error: any) {
      if (error?.code === "P2002") {
        sendResponse(res, 409, "IP address is already in the blocked list");
        return;
      }
      console.error("Error blocking IP:", error);
      sendResponse(res, 500, error?.message);
    }
  }
);

router.delete(
  "/:id",
  verifyToken,
  verifyAdmin,
  deleteBlockedIpValidator,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const id = req.params.id as string;

      const existing = await db.blockedIp.findUnique({
        where: { id },
      });

      if (!existing) {
        sendResponse(res, 404, "Blocked IP not found");
        return;
      }

      await db.blockedIp.delete({
        where: { id },
      });

      sendResponse(res, 200, "IP address unblocked successfully");
    } catch (error: any) {
      console.error("Error unblocking IP:", error);
      sendResponse(res, 500, error?.message);
    }
  }
);

export default router;
