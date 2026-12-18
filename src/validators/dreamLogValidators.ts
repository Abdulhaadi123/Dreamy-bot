import { z } from "zod";

export const symbolNameValidator = z.string().trim().min(1, {
  message: "Name must not be empty or just spaces",
});
