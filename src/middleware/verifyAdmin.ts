import { Request, Response } from "express";
import { sendResponse } from "../utils/response";
import db from "../lib/db";

const verifyAdmin = async (
  req: Request,
  res: Response,
  next: Function
): Promise<void> => {
  try {
    const userPayload = (req as any).user;

    if (!userPayload || !userPayload.id) {
      return sendResponse(res, 401, "Unauthorized");
    }

    const user = await db.user.findUnique({
      where: { id: userPayload.id },
      select: { isAdmin: true },
    });

    if (!user || !user.isAdmin) {
      return sendResponse(res, 403, "Forbidden: Admin access required");
    }

    next();
  } catch (error: any) {
    console.error("Error in verifyAdmin middleware:", error);

    return sendResponse(res, 500, error?.message);
  }
};

export default verifyAdmin;
