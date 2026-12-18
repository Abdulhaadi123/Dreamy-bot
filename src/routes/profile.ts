import express, { Request, Response } from "express";
const router = express.Router();
import bcrypt from "bcrypt";
import multer from "multer";

import db from "../lib/db";
import { zValidator } from "../utils/validator-wrapper";
import { sendResponse } from "../utils/response";
import { verifyToken } from "../middleware/verifyToken";
import {
  profileSetUpSchema,
  profileUpdateSchema,
  termsConsentSchema,
} from "../schemas/profile.schema";
import { deleteFile, MulterFile, uploadFile } from "../lib/s3";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith("image/")) cb(null, true);
    else cb(null, false);
  },
});

router.put(
  "/setup",
  verifyToken,
  zValidator(profileSetUpSchema),
  async (req: Request, res: Response): Promise<void> => {
    const { birthday, gender } = req.body;
    try {
      const userPayload = (req as any).user;

      const foundUser = await db.user.findUnique({
        where: { id: userPayload.id },
      });

      if (!foundUser) {
        sendResponse(res, 404, "User not found");
        return;
      }

      const updatedUser = await db.user.update({
        where: { id: userPayload.id },
        data: {
          birthday: new Date(birthday),
          ...(gender ? { gender } : {}),
        },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          birthday: true,
          gender: true,
          verified: true,
          profilePic: true,
          onBoardingSummary: true,
          createdAt: true,
          subscribedPlans: {
            select: {
              productId: true,
              purchasedAt: true,
              expirationAt: true,
            },
          },
        },
      });

      const hasPreorder = await db.preOrderUser.findUnique({
        where: { email: updatedUser.email },
      });

      const plansToSend = hasPreorder ? updatedUser.subscribedPlans : [];

      sendResponse(res, 200, "Account setup completed successfully", {
        user: {
          ...updatedUser,
          subscribedPlans: plansToSend,
        },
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
  upload.single("profilePic"),
  zValidator(profileUpdateSchema),
  async (req: Request, res: Response): Promise<void> => {
    const {
      firstName,
      lastName,
      birthday,
      gender,
      currentPassword,
      newPassword,
      onBoardingSummary,
    } = req.body;
    try {
      const userPayload = (req as any).user;
      const foundUser = await db.user.findUnique({
        where: { id: userPayload.id },
        select: { profilePic: true, password: true },
      });

      if (!foundUser) {
        sendResponse(res, 404, "User not found");
        return;
      }

      const updateData: Record<string, any> = {};
      if (firstName) updateData.firstName = firstName;
      if (lastName) updateData.lastName = lastName;
      if (birthday) updateData.birthday = new Date(birthday);
      if (gender) updateData.gender = gender;
      if (onBoardingSummary) updateData.onBoardingSummary = onBoardingSummary;

      if (currentPassword && newPassword) {
        const isMatch = await bcrypt.compare(
          currentPassword,
          foundUser.password
        );
        if (!isMatch) {
          sendResponse(res, 400, "Current password is incorrect");
          return;
        }
        updateData.password = await bcrypt.hash(newPassword, 10);
      }

      if (req.file) {
        const url = await uploadFile(req.file as MulterFile);
        updateData.profilePic = url;

        if (foundUser.profilePic) {
          const url = new URL(foundUser.profilePic);
          const oldKey = url.pathname.slice(1);
          await deleteFile(oldKey);
        }
      }

      if (Object.keys(updateData).length === 0) {
        sendResponse(res, 400, "No data provided to update");
        return;
      }

      const updatedUser = await db.user.update({
        where: { id: userPayload.id },
        data: updateData,
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          birthday: true,
          gender: true,
          verified: true,
          profilePic: true,
          onBoardingSummary: true,
          createdAt: true,
          subscribedPlans: {
            select: {
              productId: true,
              purchasedAt: true,
              expirationAt: true,
            },
          },
        },
      });

      const hasPreorder = await db.preOrderUser.findUnique({
        where: { email: updatedUser.email },
      });
      const plansToSend = hasPreorder ? updatedUser.subscribedPlans : [];

      sendResponse(res, 200, "Profile updated successfully", {
        user: {
          ...updatedUser,
          subscribedPlans: plansToSend,
        },
      });
    } catch (error: any) {
      console.log(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

router.get(
  "/statistics",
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

      const latestDream = await db.dreamLog.findFirst({
        where: { userId: userPayload.id },
        orderBy: { createdAt: "desc" },
        select: { createdAt: true, description: true },
      });

      const totalDiscussions = await db.chatSession.count({
        where: { userId: userPayload.id },
      });

      const totalDreams = await db.dreamLog.count({
        where: { userId: userPayload.id },
      });

      const totalSymbols = await db.symbol.count({
        where: { userId: userPayload.id },
      });

      const foundSymbol = await db.symbol.findFirst({
        where: { userId: userPayload.id },
        orderBy: { appearances: "desc" },
        select: { symbolName: true, appearances: true },
      });

      const latestDreamChat = await db.chatSession.findFirst({
        where: {
          userId: userPayload.id,
          type: "dream_description",
          memorySummary: null,
        },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          type: true,
          sessionId: true,
          chats: true,
          createdAt: true,
        },
      });

      const latestWalkingChat = await db.chatSession.findFirst({
        where: {
          userId: userPayload.id,
          type: "walking_life_context",
          memorySummary: null,
        },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          type: true,
          sessionId: true,
          chats: true,
          createdAt: true,
        },
      });

      return sendResponse(res, 200, "User statistics fetched successfully", {
        recentDreamDate: latestDream?.createdAt || null,
        recentDreamDesc: latestDream?.description || null,
        totalDreams,
        totalDiscussions,
        totalSymbols,
        mostCommonSymbol: foundSymbol || { symbolName: null, appearances: 0 },
        recentChat: {
          dreamDescription: latestDreamChat,
          walkingLifeContext: latestWalkingChat,
        },
      });
    } catch (error: any) {
      console.log(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

router.get(
  "/delete",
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

      if (foundUser.profilePic) {
        const url = new URL(foundUser.profilePic);
        const key = url.pathname.slice(1);
        await deleteFile(key);
      }

      await db.user.delete({ where: { id: userPayload.id } });
      sendResponse(res, 200, "Account deleted successfully");
    } catch (error: any) {
      console.log(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

router.put(
  "/terms-consent",
  verifyToken,
  zValidator(termsConsentSchema),
  async (req: Request, res: Response): Promise<void> => {
    const { consent } = req.body;
    try {
      const userPayload = (req as any).user;

      const foundUser = await db.user.findUnique({
        where: { id: userPayload.id },
      });

      if (!foundUser) {
        sendResponse(res, 404, "User not found");
        return;
      }

      if (consent !== true) {
        sendResponse(
          res,
          400,
          "You must agree to the terms and conditions to continue further."
        );
        return;
      }

      if (foundUser.termsConsent === true) {
        sendResponse(res, 200, "Terms and conditions accepted successfully.");
        return;
      }

      await db.user.update({
        where: { id: userPayload.id },
        data: {
          termsConsent: true,
          termsConsentAt: new Date(),
        },
      });

      return sendResponse(
        res,
        200,
        "Terms and conditions accepted successfully."
      );
    } catch (error: any) {
      console.log(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

export default router;
