import { z } from "zod";
import {
  pageValidator,
  queryValidator,
  sessionIdValidator,
} from "../validators/chatValidators";
import {
  memoryIdValidator,
  summaryValidator,
} from "../validators/memoryBankValidator";

const preprocessString = (message: string) =>
  z.preprocess(
    (val) => (typeof val === "undefined" ? "" : val),
    z
      .string({
        invalid_type_error: message,
      })
      .nonempty({ message })
  );

export const saveMBSchema = z.object({
  summary: preprocessString("Summary is required and must be a string!").pipe(
    summaryValidator
  ),
});

export const historyMBSchema = z.object({
  page: pageValidator,
});

export const searchMBSchema = z.object({
  query: preprocessString("Query is required and must be a string!").pipe(
    queryValidator
  ),
  page: pageValidator,
});

export const updateMBSchema = z.object({
  memoryId: preprocessString(
    "Memory ID is required and must be a string!"
  ).pipe(memoryIdValidator),
  summary: preprocessString("Summary is required and must be a string!").pipe(
    summaryValidator
  ),
});
