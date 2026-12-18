import { z } from "zod";
import { symbolNameValidator } from "../validators/dreamLogValidators";
import { pageValidator, queryValidator } from "../validators/chatValidators";

const preprocessString = (message: string) =>
  z.preprocess(
    (val) => (typeof val === "undefined" ? "" : val),
    z
      .string({
        invalid_type_error: message,
      })
      .nonempty({ message })
  );

export const symbolSchema = z.object({
  name: preprocessString("Name is required!").pipe(symbolNameValidator),
});

export const allSymbolSchema = z.object({
  page: pageValidator,
  sortby: z
    .enum(["alphabetically", "appearances"], {
      errorMap: () => ({
        message: 'sortby must be either "alphabetically" or "appearances"',
      }),
    })
    .optional(),
});

export const searchDLSchema = z.object({
  query: preprocessString("Query is required and must be a string!").pipe(
    queryValidator
  ),
  page: pageValidator,
  sortby: z
    .enum(["alphabetically", "appearances"], {
      errorMap: () => ({
        message: 'sortby must be "alphabetically" or "appearances"',
      }),
    })
    .optional(),
});

export const updateDreamLogSchema = z
  .object({
    title: z.string().min(1, "Title cannot be empty").optional(),
    dreamEntry: z.string().min(1, "Dream entry cannot be empty").optional(),
    summarizedAnalysis: z
      .string()
      .min(1, "Summarized analysis cannot be empty")
      .optional(),
    dreamDate: z.string().min(1, "Invalid date format").optional(),
  })
  .refine(
    (data) =>
      data.title ||
      data.dreamEntry ||
      data.summarizedAnalysis ||
      data.dreamDate,
    {
      message:
        "At least one field (title, dreamEntry, summarizedAnalysis, or dreamDate) must be provided",
    }
  );
