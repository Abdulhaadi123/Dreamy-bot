import express, { Request, Response } from "express";
const router = express.Router();

import db from "../lib/db";
import { zValidator } from "../utils/validator-wrapper";
import { sendResponse } from "../utils/response";
import { verifyToken } from "../middleware/verifyToken";
import {
  createIpSchema,
  updateIpSchema,
  toggleIpSchema,
  deleteIpSchema,
  listIpSchema,
} from "../schemas/ipManageSchema";

const pdb = db as any;

// List IPs (with optional userId filter, paginated)
router.get(
  "/",
  verifyToken,
  zValidator(listIpSchema, "query"),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const userPayload = (req as any).user;
      const rawPage = (req.query as any).page as string | undefined;
      const page = rawPage ? parseInt(rawPage, 10) : 1;
      const limit = 10;
      const skip = (page - 1) * limit;

      // Always list IPs for the authenticated user
      const whereClause: any = { userId: userPayload.id };

      const total = await pdb.ipManage.count({ where: whereClause });
      const ips = await pdb.ipManage.findMany({
        where: whereClause,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        select: {
          id: true,
          userId: true,
          ipAddress: true,
          isActive: true,
          createdAt: true,
        },
      });

      const totalPages = Math.ceil(total / limit);
      const nextPage = page < totalPages;
      sendResponse(res, 200, "IP list fetched", {
        page,
        nextPage,
        totalPages,
        ips,
      });
    } catch (error: any) {
      console.log(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

// Create new IP binding to a user
router.post(
  "/",
  verifyToken,
  zValidator(createIpSchema),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const requester = (req as any).user;
      const { ipAddress, isActive } = req.body;

      const created = await pdb.ipManage.create({
        data: {
          userId: requester.id,
          ipAddress: ipAddress.trim(),
          isActive: typeof isActive === "boolean" ? isActive : true,
        },
        select: {
          id: true,
          userId: true,
          ipAddress: true,
          isActive: true,
          createdAt: true,
        },
      });

      sendResponse(res, 201, "IP created", created);
    } catch (error: any) {
      if (error?.code === "P2002") {
        sendResponse(res, 409, "IP already exists for this user");
        return;
      }
      console.log(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

// Update IP address or isActive by id
router.put(
  "/",
  verifyToken,
  zValidator(updateIpSchema),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const requester = (req as any).user;
      const { id, ipAddress, isActive } = req.body;

      const existing = await pdb.ipManage.findUnique({ where: { id } });
      if (!existing) {
        sendResponse(res, 404, "IP not found");
        return;
      }
      if (requester.id !== existing.userId) {
        sendResponse(res, 403, "Forbidden");
        return;
      }

      const updated = await pdb.ipManage.update({
        where: { id },
        data: {
          ipAddress:
            typeof ipAddress === "string" ? ipAddress.trim() : undefined,
          isActive: typeof isActive === "boolean" ? isActive : undefined,
        },
        select: {
          id: true,
          userId: true,
          ipAddress: true,
          isActive: true,
          updatedAt: true,
        },
      });
      sendResponse(res, 200, "IP updated", updated);
    } catch (error: any) {
      if (error?.code === "P2002") {
        sendResponse(res, 409, "IP already exists for this user");
        return;
      }
      console.log(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

// Toggle active state by id
router.patch(
  "/toggle",
  verifyToken,
  zValidator(toggleIpSchema),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const requester = (req as any).user;
      const { id, isActive } = req.body;

      const existing = await pdb.ipManage.findUnique({ where: { id } });
      if (!existing) {
        sendResponse(res, 404, "IP not found");
        return;
      }
      if (requester.id !== existing.userId) {
        sendResponse(res, 403, "Forbidden");
        return;
      }

      const updated = await pdb.ipManage.update({
        where: { id },
        data: { isActive },
        select: {
          id: true,
          userId: true,
          ipAddress: true,
          isActive: true,
          updatedAt: true,
        },
      });
      sendResponse(res, 200, "IP toggled", updated);
    } catch (error: any) {
      console.log(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

// Delete IP by id
router.delete(
  "/",
  verifyToken,
  zValidator(deleteIpSchema),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const requester = (req as any).user;
      const { id } = req.body;

      const existing = await pdb.ipManage.findUnique({ where: { id } });
      if (!existing) {
        sendResponse(res, 404, "IP not found");
        return;
      }
      if (requester.id !== existing.userId) {
        sendResponse(res, 403, "Forbidden");
        return;
      }

      await pdb.ipManage.delete({ where: { id } });
      sendResponse(res, 200, "IP deleted");
    } catch (error: any) {
      console.log(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);
//ip list for python api
router.get("/python", async (req: Request, res: Response): Promise<void> => {
  try {
    const ips = await pdb.ipManage.findMany({
      where: { isActive: true },
      select: {
        ipAddress: true,
      },
    });
    sendResponse(res, 200, "IP list fetched", ips);
  } catch (error: any) {
    console.log(error);
    sendResponse(res, 500, error?.message);
  }
});

export default router;
