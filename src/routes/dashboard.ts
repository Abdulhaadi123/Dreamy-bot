import express, { Request, Response } from "express";
import moment from "moment-timezone";
const router = express.Router();

import db from "../lib/db";
import { zValidator } from "../utils/validator-wrapper";
import { sendResponse } from "../utils/response";
import { verifyToken } from "../middleware/verifyToken";
import {
  DBDiscussionsSchema,
  DBDreamLogSchema,
  DBUsersSchema,
  DBUserStatusSchema,
} from "../schemas/dashboard.schema";

router.get(
  "/verify-jwt",
  verifyToken,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const userPayload = (req as any).user;
      const foundUser = await db.user.findUnique({
        where: { id: userPayload.id },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          verified: true,
          birthday: true,
          gender: true,
          profilePic: true,
          isAdmin: true,
          createdAt: true,
        },
      });

      if (!foundUser) {
        sendResponse(res, 404, "User not found");
        return;
      }

      if (!foundUser.verified) {
        sendResponse(res, 403, "User is not verified");
        return;
      }

      if (!foundUser.isAdmin) {
        sendResponse(res, 403, "Access denied. Admin only.");
        return;
      }

      return sendResponse(res, 200, "Token is valid and user is authorized", {
        user: foundUser,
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
      if (!userPayload.isAdmin) {
        sendResponse(res, 403, "Access denied. Admins only.");
        return;
      }

      const foundUser = await db.user.findUnique({
        where: { id: userPayload.id, isAdmin: true },
      });

      if (!foundUser) {
        sendResponse(res, 404, "No admin account found with this email.");
        return;
      }

      const totalUsers = await db.user.count({ where: { isAdmin: false } });

      const firstDayOfThisMonth = moment().startOf("month").toDate();
      const totalUsersLastMonth = await db.user.count({
        where: { isAdmin: false, createdAt: { lt: firstDayOfThisMonth } },
      });

      let newUsersPercentage: string;
      if (totalUsersLastMonth === 0) {
        if (totalUsers === 0) {
          newUsersPercentage = "0%";
        } else {
          newUsersPercentage = "All new";
        }
      } else {
        const rawChange =
          ((totalUsers - totalUsersLastMonth) / totalUsersLastMonth) * 100;
        const rounded = Math.round(rawChange);
        newUsersPercentage = "+" + rounded + "%";
      }

      const now = moment();
      const dreamLogsThisWeek = await db.dreamLog.count({
        where: {
          createdAt: {
            gte: now.clone().startOf("isoWeek").toDate(),
            lte: now.clone().endOf("isoWeek").toDate(),
          },
        },
      });

      const totalDreamLogs = await db.dreamLog.count();
      const totalDreamLogsLastMonth = await db.dreamLog.count({
        where: { createdAt: { lt: firstDayOfThisMonth } },
      });

      let newDreamLogsPercentage: string;
      if (totalDreamLogsLastMonth === 0) {
        if (totalDreamLogs === 0) {
          newDreamLogsPercentage = "0%";
        } else {
          newDreamLogsPercentage = "All new";
        }
      } else {
        const rawChange =
          ((totalDreamLogs - totalDreamLogsLastMonth) /
            totalDreamLogsLastMonth) *
          100;
        const rounded = Math.round(rawChange);
        newDreamLogsPercentage = "+" + rounded + "%";
      }

      const rawTopSymbols = await db.symbol.groupBy({
        by: ["symbolName"],
        _sum: { appearances: true },
        orderBy: { _sum: { appearances: "desc" } },
        take: 10,
      });

      const topSymbols = rawTopSymbols.map((r) => ({
        symbolName: r.symbolName,
        appearances: r._sum.appearances ?? 0,
      }));

      const labels: string[] = [];
      const counts: number[] = [];
      const today = moment().startOf("day");

      for (let i = 29; i >= 0; i--) {
        const day = today.clone().subtract(i, "days");
        const nextDay = day.clone().add(1, "day");

        const countForDay = await db.dreamLog.count({
          where: { createdAt: { gte: day.toDate(), lt: nextDay.toDate() } },
        });

        labels.push(day.format("MMM D"));
        counts.push(countForDay);
      }

      return sendResponse(res, 200, "Statistics fetched successfully", {
        totalUsers,
        newUsersPercentage,
        dreamLogsThisWeek,
        newDreamLogsPercentage,
        topSymbols,
        dreamLogChart: { labels, counts },
      });
    } catch (error: any) {
      console.log(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

router.get(
  "/users",
  verifyToken,
  zValidator(DBUsersSchema, "query"),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const userPayload = (req as any).user;
      if (!userPayload.isAdmin) {
        sendResponse(res, 403, "Access denied. Admins only.");
        return;
      }

      const foundUser = await db.user.findUnique({
        where: { id: userPayload.id, isAdmin: true },
      });

      if (!foundUser) {
        sendResponse(res, 404, "No admin account found with this email.");
        return;
      }

      const rawPage = (req.query as any).page as string | undefined;
      const page = rawPage ? parseInt(rawPage, 10) : 1;
      const limit = 10;
      const skip = (page - 1) * limit;

      const { subscription, search, gender, age } = req.query as {
        subscription?: string;
        search?: string;
        gender?: string;
        age?: string;
      };

      const andConditions: any[] = [];
      if (search) {
        const term = search.trim();
        andConditions.push({
          OR: [
            { firstName: { contains: term, mode: "insensitive" } },
            { lastName: { contains: term, mode: "insensitive" } },
            { email: { contains: term, mode: "insensitive" } },
          ],
        });
      }

      if (gender) {
        andConditions.push({
          gender: { equals: gender.trim(), mode: "insensitive" },
        });
      }

      if (age) {
        const now = new Date();
        const [minAgeStr, maxAgeStr] = age.split("-");
        if (maxAgeStr) {
          const minAge = parseInt(minAgeStr, 10);
          const maxAge = parseInt(maxAgeStr, 10);

          const upperBoundBirthday = new Date(
            now.getFullYear() - minAge,
            now.getMonth(),
            now.getDate() + 1
          );

          const lowerBoundBirthday = new Date(
            now.getFullYear() - maxAge - 1,
            now.getMonth(),
            now.getDate() + 1
          );

          andConditions.push({
            birthday: { gte: lowerBoundBirthday, lt: upperBoundBirthday },
          });
        } else {
          const ageNum = parseInt(minAgeStr, 10);
          const cutoffBirthday = new Date(
            now.getFullYear() - ageNum,
            now.getMonth(),
            now.getDate()
          );
          andConditions.push({ birthday: { lte: cutoffBirthday } });
        }
      }

      if (subscription) {
        andConditions.push({
          subscribedPlans: {
            [subscription === "Premium" ? "some" : "none"]: {
              expirationAt: { gt: new Date() },
            },
          },
        });
      }

      const baseWhere: any = { isAdmin: false };
      if (andConditions.length > 0) baseWhere.AND = andConditions;

      const total = await db.user.count({ where: baseWhere });
      const totalPages = Math.ceil(total / limit);
      const nextPage = page < totalPages;

      const users = await db.user.findMany({
        where: baseWhere,
        skip,
        take: limit,
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          birthday: true,
          gender: true,
          timeZone: true,
          updatedAt: true,
          status: true,
          termsConsent: true,
          termsConsentAt: true,
          chatSessions: {
            select: { type: true },
            orderBy: { createdAt: "desc" },
          },
          subscribedPlans: { select: { expirationAt: true } },
        },
        orderBy: { updatedAt: "desc" },
      });

      if (users.length === 0) {
        return sendResponse(res, 200, "No users found.", {
          page,
          nextPage,
          totalPages,
          users,
        });
      }

      const now = new Date();
      const transformed = users.map((u) => {
        let ageValue: number | null = null;
        if (u.birthday) {
          const diffMs = now.getTime() - u.birthday.getTime();
          const ageDate = new Date(diffMs);
          ageValue = Math.abs(ageDate.getUTCFullYear() - 1970);
        }

        const totalChats = u.chatSessions.length;
        const totalDreams = u.chatSessions.filter(
          (cs) => cs.type === "dream_description"
        ).length;

        const expirationAt = u.subscribedPlans?.[0]?.expirationAt ?? null;
        const isActivePremium = expirationAt !== null && expirationAt > now;

        return {
          id: u.id,
          name: `${u.firstName} ${u.lastName}`,
          email: u.email,
          age: ageValue,
          gender: u.gender,
          timeZone: u.timeZone,
          updatedAt: u.updatedAt,
          status: u.status,
          termsConsent: u.termsConsent,
          termsConsentAt: u.termsConsentAt,
          subscription: isActivePremium ? "Premium" : "Free",
          totalChats,
          totalDreams,
        };
      });

      return sendResponse(res, 200, "Users fetched successfully.", {
        page,
        nextPage,
        totalPages,
        users: transformed,
      });
    } catch (error: any) {
      console.log(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

router.put(
  "/user/status/:id",
  verifyToken,
  zValidator(DBUserStatusSchema),
  async (req: Request, res: Response): Promise<void> => {
    const { status } = req.body;
    try {
      const userPayload = (req as any).user;
      if (!userPayload.isAdmin) {
        sendResponse(res, 403, "Access denied. Admins only.");
        return;
      }

      const foundUser = await db.user.findUnique({
        where: { id: userPayload.id, isAdmin: true },
      });

      if (!foundUser) {
        sendResponse(res, 404, "No admin account found with this email.");
        return;
      }

      const userId = req.params.id as string;
      const targetUser = await db.user.findUnique({
        where: { id: userId },
      });

      if (!targetUser) {
        sendResponse(
          res,
          404,
          "The user you are trying to update does not exist."
        );
        return;
      }

      await db.user.update({ where: { id: userId }, data: { status } });

      return sendResponse(
        res,
        200,
        `User account has been ${
          status ? "activated" : "deactivated"
        } successfully.`
      );
    } catch (error: any) {
      console.log(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

router.get(
  "/dream-logs",
  verifyToken,
  zValidator(DBDreamLogSchema, "query"),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const userPayload = (req as any).user;
      if (!userPayload.isAdmin) {
        sendResponse(res, 403, "Access denied. Admins only.");
        return;
      }

      const foundUser = await db.user.findUnique({
        where: { id: userPayload.id, isAdmin: true },
      });

      if (!foundUser) {
        sendResponse(res, 404, "No admin account found with this email.");
        return;
      }

      const rawPage = (req.query as any).page as string | undefined;
      const page = rawPage ? parseInt(rawPage, 10) : 1;
      const limit = 10;
      const skip = (page - 1) * limit;

      const { search, createdAt, updatedAt } = req.query as {
        search?: string;
        createdAt?: string;
        updatedAt?: string;
      };

      const where: any = {};

      if (search) {
        const term = search.trim();
        where.OR = [
          { title: { contains: term, mode: "insensitive" } },
          { dreamEntry: { contains: term, mode: "insensitive" } },
          { summarizedAnalysis: { contains: term, mode: "insensitive" } },
          { themes: { has: term.toLocaleLowerCase() } },
          { visualSymbols: { has: term.toLocaleLowerCase() } },
          { tones: { has: term.toLocaleLowerCase() } },
          { user: { firstName: { contains: term, mode: "insensitive" } } },
          { user: { lastName: { contains: term, mode: "insensitive" } } },
          { user: { email: { contains: term, mode: "insensitive" } } },
        ];
      }

      const getThresholdDate = (label: string): Date | null => {
        const now = new Date();
        switch (label) {
          case "Last 7 days":
            return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          case "Last 30 days":
            return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
          case "Last 90 days":
            return new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
          default:
            return null;
        }
      };

      if (createdAt) {
        const threshold = getThresholdDate(createdAt);
        if (threshold) where.createdAt = { gte: threshold };
      }

      if (updatedAt) {
        const threshold = getThresholdDate(updatedAt);
        if (threshold) where.updatedAt = { gte: threshold };
      }

      const total = await db.dreamLog.count({ where });
      const totalPages = Math.ceil(total / limit);
      const nextPage = page < totalPages;

      const logs = await db.dreamLog.findMany({
        where,
        skip,
        take: limit,
        select: {
          id: true,
          title: true,
          dreamEntry: true,
          summarizedAnalysis: true,
          themes: true,
          visualSymbols: true,
          tones: true,
          createdAt: true,
          updatedAt: true,
          user: { select: { firstName: true, lastName: true, email: true } },
        },
        orderBy: { createdAt: "desc" },
      });

      return sendResponse(res, 200, "Dream logs fetched successfully.", {
        page,
        nextPage,
        totalPages,
        dreamLogs: logs,
      });
    } catch (error: any) {
      console.log(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

router.get(
  "/dream-log/:id",
  verifyToken,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const userPayload = (req as any).user;

      if (!userPayload.isAdmin) {
        sendResponse(res, 403, "Access denied. Admins only.");
        return;
      }

      const foundUser = await db.user.findUnique({
        where: { id: userPayload.id, isAdmin: true },
      });

      if (!foundUser) {
        sendResponse(res, 404, "No admin account found with this email.");
        return;
      }

      const dreamLogId = req.params.id as string;
      const dreamLog = await db.dreamLog.findUnique({
        where: { id: dreamLogId },
        select: {
          title: true,
          dreamEntry: true,
          summarizedAnalysis: true,
          alignedAction: true,
          thoughtReflection: true,
          shortText: true,
          themes: true,
          visualSymbols: true,
          tones: true,
          createdAt: true,
          updatedAt: true,
          user: { select: { firstName: true, lastName: true, email: true } },
          chatSession: { select: { chats: true } },
        },
      });

      if (!dreamLog) {
        sendResponse(res, 404, "Dream Log not found.");
        return;
      }

      sendResponse(res, 200, "Dream Log fetched successfully.", { dreamLog });
    } catch (error: any) {
      console.error(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

router.get(
  "/discussions",
  verifyToken,
  zValidator(DBDiscussionsSchema, "query"),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const userPayload = (req as any).user;

      if (!userPayload.isAdmin) {
        sendResponse(res, 403, "Access denied. Admins only.");
        return;
      }

      const foundUser = await db.user.findUnique({
        where: { id: userPayload.id, isAdmin: true },
      });

      if (!foundUser) {
        sendResponse(res, 404, "No admin account found with this email.");
        return;
      }

      const rawPage = (req.query as any).page as string | undefined;
      const page = rawPage ? parseInt(rawPage, 10) : 1;
      const limit = 10;
      const skip = (page - 1) * limit;

      const { search, createdAt, type } = req.query as {
        search?: string;
        createdAt?: string;
        type?: string;
      };

      const where: any = {};

      const TYPE_MAP: Record<string, string> = {
        "dream description": "dream_description",
        "waking life context": "walking_life_context",
      };

      if (type) where.type = TYPE_MAP[type.toLowerCase()];

      if (search) {
        const term = search.trim();

        if (
          term.toLowerCase() === "guest user" ||
          term.toLowerCase() === "guest"
        ) {
          where.user = null;
        } else {
          where.OR = [
            { userIP: { contains: term, mode: "insensitive" } },
            { user: { email: { contains: term, mode: "insensitive" } } },
            { user: { firstName: { contains: term, mode: "insensitive" } } },
            { user: { lastName: { contains: term, mode: "insensitive" } } },
          ];
        }
      }

      const getThresholdDate = (label: string): Date | null => {
        const now = new Date();
        switch (label) {
          case "Last 7 days":
            return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          case "Last 30 days":
            return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
          case "Last 90 days":
            return new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
          default:
            return null;
        }
      };

      if (createdAt) {
        const threshold = getThresholdDate(createdAt);
        if (threshold) where.createdAt = { gte: threshold };
      }

      const total = await db.chatSession.count({ where });
      const totalPages = Math.ceil(total / limit);
      const nextPage = page < totalPages;

      const sessions = await db.chatSession.findMany({
        where,
        skip,
        take: limit,
        select: {
          id: true,
          type: true,
          userIP: true,
          createdAt: true,
          user: {
            select: {
              firstName: true,
              lastName: true,
              email: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      });

      return sendResponse(res, 200, "Discussions fetched successfully.", {
        page,
        nextPage,
        totalPages,
        chatHistory: sessions,
      });
    } catch (error: any) {
      console.error(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

router.get(
  "/admin/discussions",
  verifyToken,
  zValidator(DBDiscussionsSchema, "query"),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const userPayload = (req as any).user;

      if (!userPayload.isAdmin) {
        sendResponse(res, 403, "Access denied. Admins only.");
        return;
      }

      const foundUser = await db.user.findUnique({
        where: { id: userPayload.id, isAdmin: true },
      });

      if (!foundUser) {
        sendResponse(res, 404, "No admin account found with this email.");
        return;
      }

      const rawPage = (req.query as any).page as string | undefined;
      const page = rawPage ? parseInt(rawPage, 10) : 1;
      const limit = 10;
      const skip = (page - 1) * limit;

      const { search, createdAt, type } = req.query as {
        search?: string;
        createdAt?: string;
        type?: string;
      };

      const where: any = {};

      const TYPE_MAP: Record<string, string> = {
        "dream description": "dream_description",
        "waking life context": "walking_life_context",
      };

      if (type) where.type = TYPE_MAP[type.toLowerCase()];

      if (search) {
        const term = search.trim();

        if (
          term.toLowerCase() === "guest user" ||
          term.toLowerCase() === "guest"
        ) {
          where.user = null;
        } else {
          where.OR = [
            { sessionId: { contains: term, mode: "insensitive" } },
            { userIP: { contains: term, mode: "insensitive" } },
            { user: { email: { contains: term, mode: "insensitive" } } },
            // { user: { firstName: { contains: term, mode: "insensitive" } } },
            // { user: { lastName: { contains: term, mode: "insensitive" } } },
          ];
        }
      }

      const getThresholdDate = (label: string): Date | null => {
        const now = new Date();
        switch (label) {
          case "Last 7 days":
            return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          case "Last 30 days":
            return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
          case "Last 90 days":
            return new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
          default:
            return null;
        }
      };

      if (createdAt) {
        const threshold = getThresholdDate(createdAt);
        if (threshold) where.createdAt = { gte: threshold };
      }

      const total = await db.chatSession.count({ where });
      const totalPages = Math.ceil(total / limit);
      const nextPage = page < totalPages;

      const sessions = await db.chatSession.findMany({
        where,
        skip,
        take: limit,
        select: {
          id: true,
          type: true,
          userIP: true,
          createdAt: true,
          sessionId: true,
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              onBoardingSummary: true,
              birthday: true,
              gender: true,
              subscribedPlans: { select: { expirationAt: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      });

      const now = new Date();
      const transformedSessions = sessions.map((session) => {
        let subscription = "Free";
        if (session.user) {
          const expirationAt = session.user.subscribedPlans?.[0]?.expirationAt ?? null;
          subscription = expirationAt !== null && expirationAt > now ? "paid" : "free";
        }

        return {
          ...session,
          user: session.user ? { ...session.user, subscription } : session.user,
        };
      });

      return sendResponse(res, 200, "Discussions fetched successfully.", {
        page,
        nextPage,
        totalPages,
        chatHistory: transformedSessions,
      });
    } catch (error: any) {
      console.error(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

router.get(
  "/discussion/:id",
  verifyToken,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const userPayload = (req as any).user;

      if (!userPayload.isAdmin) {
        sendResponse(res, 403, "Access denied. Admins only.");
        return;
      }

      const foundUser = await db.user.findUnique({
        where: { id: userPayload.id, isAdmin: true },
      });

      if (!foundUser) {
        sendResponse(res, 404, "No admin account found with this email.");
        return;
      }

      const id = req.params.id as string;

      const session = await db.chatSession.findUnique({
        where: { id },
        select: {
          id: true,
          type: true,
          userIP: true,
          sessionId: true,
          createdAt: true,
          chats: true,
          user: {
            select: {
              firstName: true,
              lastName: true,
              email: true,
            },
          },
        },
      });

      if (!session) {
        sendResponse(res, 404, "Discussion not found.");
        return;
      }

      sendResponse(res, 200, "Discussion fetched successfully.", session);
    } catch (error: any) {
      console.error(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

router.get(
  "/admin/discussion/:id",
  verifyToken,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const userPayload = (req as any).user;

      if (!userPayload.isAdmin) {
        sendResponse(res, 403, "Access denied. Admins only.");
        return;
      }

      const foundUser = await db.user.findUnique({
        where: { id: userPayload.id, isAdmin: true },
      });

      if (!foundUser) {
        sendResponse(res, 404, "No admin account found with this email.");
        return;
      }

      const id = req.params.id as string;

      const session = await db.chatSession.findUnique({
        where: { id },
        select: {
          id: true,
          type: true,
          userIP: true,
          sessionId: true,
          createdAt: true,
          chats: true,
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              onBoardingSummary: true,
              birthday: true,
              gender: true,
              subscribedPlans: { select: { expirationAt: true } },
            },
          },
        },
      });

      if (!session) {
        sendResponse(res, 404, "Discussion not found.");
        return;
      }

      const now = new Date();
      let subscription = "Free";
      if (session.user) {
        const expirationAt = session.user.subscribedPlans?.[0]?.expirationAt ?? null;
        subscription = expirationAt !== null && expirationAt > now ? "paid" : "free";
      }

      const transformedSession = {
        ...session,
        user: session.user ? { ...session.user, subscription } : session.user,
      };

      sendResponse(res, 200, "Discussion fetched successfully.", transformedSession);
    } catch (error: any) {
      console.error(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

router.get(
  "/ai-models",
  verifyToken,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const userPayload = (req as any).user;

      if (!userPayload.isAdmin) {
        sendResponse(res, 403, "Access denied. Admins only.");
        return;
      }

      const foundUser = await db.user.findUnique({
        where: { id: userPayload.id, isAdmin: true },
      });
      
      if (!foundUser) {
        sendResponse(res, 404, "No admin account found with this email.");
        return;
      }

      const aiModels = await db.aiModels.findMany({});

      return sendResponse(res, 200, "AI Models fetched successfully", {
        aiModels,
      });
    } catch (error: any) {
      console.log(error);
      sendResponse(res, 500, error?.message);
      return;
    }
  }
);

export default router;
