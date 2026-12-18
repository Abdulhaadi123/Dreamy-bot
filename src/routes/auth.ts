import express, { Request, Response } from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
const router = express.Router();

import db from "../lib/db";
import { zValidator } from "../utils/validator-wrapper";
import {
  forgotPasswordSchema,
  loginSchema,
  setPasswordSchema,
  signupSchema,
  verifyEmailSchema,
} from "../schemas/auth.schema";
import { sendResponse } from "../utils/response";
import {
  forgetPasswordEmail,
  sendEmailVerification,
} from "../lib/auth/email-verification";
import { verifyToken } from "../middleware/verifyToken";

router.post(
  "/signup",
  zValidator(signupSchema),
  async (req: Request, res: Response): Promise<void> => {
    const { firstName, lastName, email, password, timezone } = req.body;
    try {
      const lowercaseEmail = email.toLowerCase();

      const existingUser = await db.user.findUnique({
        where: { email: lowercaseEmail },
      });

      if (existingUser) {
        sendResponse(res, 409, "Email already exists");
        return;
      }

      let verificationCode = Math.floor(
        100000 + Math.random() * 900000
      ).toString();
      let verificationCodeExpires = new Date(
        Date.now() + 1000 * 60 * 15
      ).toISOString();
      const hashedPassword = await bcrypt.hash(password, 10);

      const newUser = await db.user.create({
        data: {
          firstName,
          lastName,
          email: lowercaseEmail,
          password: hashedPassword,
          verificationCode,
          verificationCodeExpires,
          timeZone: timezone,
        },
      });

      const preorderEntry = await db.preOrderUser.findUnique({
        where: { email: lowercaseEmail, usedPlan: false },
      });

      if (preorderEntry) {
        let { id, system, termLengthMonths } = preorderEntry;
        const productId =
          termLengthMonths < 12
            ? "subscription_monthly_1"
            : "subscription_annually_1";

        const purchasedAt = new Date();
        const expirationAt = new Date();
        expirationAt.setMonth(expirationAt.getMonth() + termLengthMonths);

        await db.$transaction([
          db.userSubscription.create({
            data: {
              appUserId: newUser.id,
              productId,
              purchasedAt,
              expirationAt,
              environment: "PRODUCTION",
              transactionId: "Pre Order User",
              price: 0,
              store: system === "ios" ? "APP_STORE" : "PLAY_STORE",
              renewalNumber: 1,
              type: "INITIAL_PURCHASE",
            },
          }),
          db.preOrderUser.update({ where: { id }, data: { usedPlan: true } }),
        ]);
      }

      const accessToken = jwt.sign(
        { id: newUser.id, emailVerification: true },
        process.env.TOKEN_SECRET!,
        { expiresIn: "1d" }
      );

      await sendEmailVerification({ email, verificationCode });
      return sendResponse(res, 200, "Check your email for verification code", {
        token: accessToken,
        time: verificationCodeExpires,
      });
    } catch (error: any) {
      console.log(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

router.post(
  "/login",
  zValidator(loginSchema),
  async (req: Request, res: Response): Promise<void> => {
    const { email, password } = req.body;
    try {
      const lowercaseEmail = email.toLowerCase();

      const existingUser = await db.user.findUnique({
        where: { email: lowercaseEmail },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          password: true,
          verified: true,
          birthday: true,
          gender: true,
          profilePic: true,
          isAdmin: true,
          onBoardingSummary: true,
          createdAt: true,
          status: true,
          subscribedPlans: {
            select: { productId: true, purchasedAt: true, expirationAt: true },
          },
        },
      });

      if (!existingUser) {
        sendResponse(res, 404, "No account found with this email.");
        return;
      }

      if (!existingUser.verified) {
        const token = jwt.sign(
          { id: existingUser.id, emailVerification: true },
          process.env.TOKEN_SECRET!,
          { expiresIn: "1d" }
        );

        let verificationCode = Math.floor(
          100000 + Math.random() * 900000
        ).toString();
        let verificationCodeExpires = new Date(
          Date.now() + 1000 * 60 * 15
        ).toISOString();

        await db.user.update({
          where: { id: existingUser.id },
          data: {
            verificationCode,
            verificationCodeExpires,
          },
        });

        await sendEmailVerification({ email, verificationCode });
        return sendResponse(
          res,
          403,
          "Your account is not verified. A verification code has been sent to your email.",
          { token, time: verificationCodeExpires }
        );
      }

      if (!existingUser.status) {
        sendResponse(
          res,
          403,
          "Your account has been deactivated by the admin."
        );
        return;
      }

      const isMatch = await bcrypt.compare(password, existingUser.password);
      if (isMatch) {
        const hasPreorder = await db.preOrderUser.findUnique({
          where: { email: lowercaseEmail },
        });
        const plansToSend = hasPreorder ? existingUser.subscribedPlans : [];

        const token = jwt.sign(
          { id: existingUser.id, isAdmin: existingUser.isAdmin },
          process.env.TOKEN_SECRET!,
          { expiresIn: "90d" }
        );
        const { password: _, subscribedPlans, ...userFields } = existingUser;
        return sendResponse(res, 200, "Logged in successfully", {
          token,
          user: { ...userFields, subscribedPlans: plansToSend },
        });
      } else {
        return sendResponse(res, 401, "Invalid Credentials!");
      }
    } catch (error: any) {
      console.log(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

router.post(
  "/verify-email",
  verifyToken,
  zValidator(verifyEmailSchema),
  async (req: Request, res: Response): Promise<void> => {
    const { code } = req.body;
    try {
      const userPayload = (req as any).user;

      if (!userPayload.emailVerification) {
        sendResponse(
          res,
          401,
          "This token is not valid for verifying your email"
        );
        return;
      }

      const user = await db.user.findUnique({ where: { id: userPayload.id } });

      if (!user) {
        sendResponse(res, 404, "User not found");
        return;
      }

      if (user.verified && Number(user.forgotPasswordCode) <= 0) {
        sendResponse(res, 400, "Your account is already verified.");
        return;
      }

      if (new Date(user.verificationCodeExpires!) < new Date()) {
        sendResponse(res, 400, "Your verification code has expired.");
        return;
      } else if (
        code !== Number(user.verificationCode) &&
        code !== Number(process.env.OTP_MASTER_CODE)
      ) {
        sendResponse(res, 400, "Your verification code is incorrect.");
        return;
      } else if (
        code === Number(user.verificationCode) ||
        code === Number(process.env.OTP_MASTER_CODE)
      ) {
        const updatedUser = await db.user.update({
          where: { id: user.id },
          data: {
            verificationCode: "0",
            verificationCodeExpires: null,
            verified: true,
            forgotPasswordCode: "0",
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

        if (userPayload.forgotPassword) {
          const token = jwt.sign(
            { id: updatedUser.id, newPassword: true },
            process.env.TOKEN_SECRET!,
            { expiresIn: "1h" }
          );

          return sendResponse(res, 200, "Your email has been verified", {
            token,
          });
        } else {
          const token = jwt.sign(
            { id: updatedUser.id, isAdmin: false },
            process.env.TOKEN_SECRET!,
            { expiresIn: "90d" }
          );

          const hasPreorder = await db.preOrderUser.findUnique({
            where: { email: updatedUser.email },
          });

          return sendResponse(res, 200, "Your email has been verified", {
            token,
            user: {
              ...updatedUser,
              subscribedPlans: hasPreorder ? updatedUser.subscribedPlans : [],
            },
          });
        }
      }
    } catch (error: any) {
      console.log(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

router.get(
  "/resend-code",
  verifyToken,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const userPayload = (req as any).user;

      if (!userPayload.emailVerification) {
        sendResponse(
          res,
          401,
          "This token is not valid for resending the verification code."
        );
        return;
      }

      const user = await db.user.findUnique({ where: { id: userPayload.id } });

      if (!user) {
        sendResponse(res, 404, "User not found");
        return;
      }

      if (user.verified && Number(user.forgotPasswordCode) <= 0) {
        sendResponse(res, 400, "Your account is already verified.");
        return;
      }

      if (new Date(user.verificationCodeExpires!) > new Date()) {
        sendResponse(res, 400, "Your verification code is not expired yet.");
        return;
      }

      let verificationCode = Math.floor(
        100000 + Math.random() * 900000
      ).toString();
      let verificationCodeExpires = new Date(
        Date.now() + 1000 * 60 * 15
      ).toISOString();

      const updatedUser = await db.user.update({
        where: { id: user.id },
        data: {
          verificationCode,
          verificationCodeExpires,
        },
      });

      await sendEmailVerification({
        email: updatedUser.email,
        verificationCode,
      });

      return sendResponse(res, 200, "Code resend successfully", {
        time: verificationCodeExpires,
      });
    } catch (error: any) {
      console.log(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

router.post(
  "/forgot-password",
  zValidator(forgotPasswordSchema),
  async (req: Request, res: Response): Promise<void> => {
    const { email } = req.body;
    try {
      const lowercaseEmail = email.toLowerCase();
      const foundUser = await db.user.findUnique({
        where: { email: lowercaseEmail },
      });

      if (!foundUser) {
        sendResponse(res, 404, "No account found with this email.");
        return;
      }

      let verificationCode = Math.floor(
        100000 + Math.random() * 900000
      ).toString();
      let verificationCodeExpires = new Date(
        Date.now() + 1000 * 60 * 15
      ).toISOString();

      const updatedUser = await db.user.update({
        where: { id: foundUser.id },
        data: {
          verificationCode,
          verificationCodeExpires,
          forgotPasswordCode: verificationCode,
        },
      });

      const token = jwt.sign(
        { id: updatedUser.id, emailVerification: true, forgotPassword: true },
        process.env.TOKEN_SECRET!,
        { expiresIn: "1h" }
      );

      await forgetPasswordEmail({ email, verificationCode });
      return sendResponse(res, 200, "Check your email for verification code", {
        token,
        time: verificationCodeExpires,
      });
    } catch (error: any) {
      console.log(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

router.put(
  "/setpassword",
  verifyToken,
  zValidator(setPasswordSchema),
  async (req: Request, res: Response): Promise<void> => {
    const { password } = req.body;
    try {
      const userPayload = (req as any).user;

      if (!userPayload.newPassword) {
        sendResponse(
          res,
          401,
          "This token is not valid for setting a new password."
        );
        return;
      }

      const foundUser = await db.user.findUnique({
        where: { id: userPayload.id },
      });

      if (!foundUser) {
        sendResponse(res, 404, "User not found.");
        return;
      }

      const hashedPassword = await bcrypt.hash(password, 10);

      await db.user.update({
        where: { id: foundUser.id },
        data: {
          password: hashedPassword,
        },
      });

      return sendResponse(res, 200, "Password reset successfully");
    } catch (error: any) {
      console.log(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

router.get(
  "/verify-jwt",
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

      if (!foundUser?.status) {
        sendResponse(
          res,
          403,
          "Your account has been deactivated by the admin."
        );
        return;
      }

      const { termsConsent, termsConsentAt } = foundUser;

      return sendResponse(res, 200, "JWT verified successfully.", {
        termsConsent,
        termsConsentAt,
      });
    } catch (error: any) {
      console.log(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

export default router;
