import express, { Request, Response } from "express";
const router = express.Router();

import db from "../lib/db";
import { sendResponse } from "../utils/response";

router.post("/insert", async (req: Request, res: Response): Promise<void> => {
  const { firstName, lastName, email, system, termLengthMonths, country } =
    req.body;
  try {
    if (
      !firstName ||
      typeof firstName !== "string" ||
      !lastName ||
      typeof lastName !== "string" ||
      !email ||
      typeof email !== "string" ||
      !system ||
      !["ios", "android"].includes(system) ||
      !termLengthMonths ||
      typeof termLengthMonths !== "number" ||
      !country ||
      typeof country !== "string"
    ) {
      sendResponse(res, 400, "Invalid or missing fields");
      return;
    }

    await db.preOrderUser.create({
      data: {
        firstName: firstName.trim().slice(0, 50),
        lastName: lastName.trim().slice(0, 50),
        email: email.toLowerCase(),
        system: system as "ios" | "android",
        termLengthMonths: termLengthMonths,
        country: country.trim(),
      },
    });

    return sendResponse(res, 200, "PreOrderUser created successfully");
  } catch (error: any) {
    console.error(error);
    if (error.code === "P2002" && error.meta?.target?.includes("email")) {
      return sendResponse(res, 409, "Email already in use");
    } else {
      return sendResponse(res, 500, error?.message);
    }
  }
});

export default router;
