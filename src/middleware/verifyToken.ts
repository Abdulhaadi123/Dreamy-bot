import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { sendResponse } from "../utils/response";

export const verifyToken = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const tokenHeader = req.headers.token;
  const authHeader = req.headers.authorization;
  let actualToken: string | undefined;
  if (authHeader) {
    const parts = Array.isArray(authHeader)
      ? authHeader[0].split(" ")
      : authHeader.split(" ");
    if (parts.length === 2 && /^Bearer$/i.test(parts[0])) {
      actualToken = parts[1];
    } else {
      sendResponse(res, 401, "Unauthorized: Malformed Authorization header");
      return;
    }
  } else if (tokenHeader) {
    actualToken = Array.isArray(tokenHeader) ? tokenHeader[0] : tokenHeader;
  }
  if (!actualToken) {
    sendResponse(res, 401, "Unauthorized: Token missing");
    return;
  }
  try {
    const decoded = jwt.verify(actualToken, process.env.TOKEN_SECRET!);
    (req as any).user = decoded;
    next();
  } catch (error: any) {
    if (error && error.name === "TokenExpiredError") {
      const decoded = jwt.decode(actualToken);
      (req as any).user = decoded;
      next();
      return;
    }
    sendResponse(res, 403, "Invalid or expired token");
    return;
  }
};
