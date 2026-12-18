import { Request, Response, NextFunction } from "express";
import db from "../lib/db";
import { sendResponse } from "../utils/response";

const normalizeIpAddress = (ip: string): string => {
  if (ip === "::1") return "127.0.0.1";

  // Handle IPv6-mapped IPv4 addresses (::ffff:192.168.1.1)
  if (ip.startsWith("::ffff:")) return ip.substring(7);

  return ip;
};

const getClientIP = (req: Request): string => {
  return (
    (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
    req.ip ||
    req.socket.remoteAddress ||
    ""
  );
};

const verifyIPAddress = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const clientIP = getClientIP(req);

    if (!clientIP) return next();

    const normalizedIp = normalizeIpAddress(clientIP);

    const blockedIp = await db.blockedIp.findFirst({
      where: {
        ipAddress: normalizedIp,
        isActive: true,
      },
    });

    if (blockedIp) {
      console.warn(
        `[BLOCKED] IP ${normalizedIp} attempted to access ${req.method} ${req.originalUrl}`
      );

      return sendResponse(
        res,
        403,
        "Access denied: Your IP address has been blocked from accessing this service"
      );
    }

    next();
  } catch (error) {
    console.error("Error in blockIp middleware:", error);

    next();
  }
};

export default verifyIPAddress;
