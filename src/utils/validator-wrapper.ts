import { Request, Response, NextFunction } from "express";
import { ZodSchema } from "zod";
import { sendResponse } from "./response";

export const zValidator = <T>(
  schema: ZodSchema<T>,
  source: "body" | "query" | "params" = "body"
) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const toValidate = (req as any)[source];
    const result = schema.safeParse(toValidate);
    if (!result.success) {
      const message = result.error.errors[0]?.message || "Invalid request";
      sendResponse(res, 400, message);
      return;
    }
    if (source === "query") {
      (req as any).validatedQuery = result.data;
    } else if (source === "params") {
      (req as any).validatedParams = result.data;
    } else {
      req.body = result.data;
    }
    next();
  };
};
