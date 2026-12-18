import { zValidator } from "../utils/validator-wrapper";
import { chatExportSchema } from "../schemas/pdfExport.schema";

export const chatExportValidator = zValidator(chatExportSchema, "body");
