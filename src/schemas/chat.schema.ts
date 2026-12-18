import { z } from "zod";
import {
  // alignedActionValidator,
  chatModeValidator,
  chatTypeValidator,
  ipValidator,
  // dreamDescValidator,
  // dreamEntryValidator,
  // memorySummaryValidator,
  pageValidator,
  queryValidator,
  responseValidator,
  sessionIdValidator,
  // shortTextValidator,
  // sumAnalysisValidator,
  // themeDescValidator,
  // themeManifestsValidator,
  // themeNameValidator,
  // themeTriggersValidator,
  // thoughtRefValidator,
  // titleValidator,
  // toneDescValidator,
  // toneManifestsValidator,
  // toneNameValidator,
  // toneTriggersValidator,
  userTypeValidator,
  // visualSymbolsValidator,
  // vsDescValidator,
  // vsManifestsValidator,
  // vsNameValidator,
  // vsTriggersValidator,
} from "../validators/chatValidators";

const preprocessString = (message: string) =>
  z.preprocess(
    (val) => (typeof val === "undefined" ? "" : val),
    z
      .string({
        invalid_type_error: message,
      })
      .nonempty({ message })
  );

export const guestSchema = z.object({
  query: preprocessString("Query is required and must be a string!").pipe(
    queryValidator
  ),
  response: preprocessString("Response is required and must be a string!").pipe(
    responseValidator
  ),
  sessionId: preprocessString(
    "Session ID is required and must be string!"
  ).pipe(sessionIdValidator),
  userIP: preprocessString("User IP is required must be a string!").pipe(
    ipValidator
  ),
});

export const querySchema = z.object({
  query: preprocessString("Query is required and must be a string!").pipe(
    queryValidator
  ),
  response: preprocessString("Response is required and must be a string!").pipe(
    responseValidator
  ),
  sessionId: preprocessString(
    "Session ID is required and must be string!"
  ).pipe(sessionIdValidator),
  type: chatTypeValidator,
});

export const historySchema = z.object({ page: pageValidator });

export const searchSchema = z.object({
  query: preprocessString("Query is required and must be a string!").pipe(
    queryValidator
  ),
  page: pageValidator,
});

export const exportSchema = z.object({
  dreamLogId: z
    .string({
      required_error: "dreamLogId is required",
      invalid_type_error: "dreamLogId must be a string",
    })
    .nonempty({ message: "dreamLogId is required" })
    .regex(/^c[a-z0-9]{24}$/, { message: "dreamLogId must be a valid cuid" }),
  email: z
    .string()
    .email({ message: "email must be a valid email address" })
    .optional()
    .nullable(),
});

export const endChatSchema = z.object({
  sessionId: preprocessString(
    "Session ID is required and must be string!"
  ).pipe(sessionIdValidator),
  user_type: userTypeValidator,
  chat_mode: chatModeValidator,
  messages: z
    .array(
      z.object({
        query: preprocessString("Query is required and must be a string!").pipe(
          queryValidator
        ),
        response: z
          .string({
            invalid_type_error: "Response must be a string!",
          })
          .trim()
          .optional(),
        isUser: z.boolean({
          required_error: "isUser flag is required",
          invalid_type_error: "isUser must be a boolean",
        }),
      }),
      {
        invalid_type_error:
          "Messages must be an array of valid message objects",
        required_error: "Messages array is required",
      }
    )
    .min(1, { message: "At least one message must be provided" }),
});

export const forceInsightSchema = z.object({
  sessionId: preprocessString(
    "Session ID is required and must be string!"
  ).pipe(sessionIdValidator),
});
