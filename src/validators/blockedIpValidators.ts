import { zValidator } from "../utils/validator-wrapper";
import {
  createBlockedIpSchema,
  deleteBlockedIpSchema,
  listBlockedIpSchema,
} from "../schemas/blockedIp.schema";

export const createBlockedIpValidator = zValidator(
  createBlockedIpSchema,
  "body"
);

export const deleteBlockedIpValidator = zValidator(
  deleteBlockedIpSchema,
  "params"
);

export const listBlockedIpValidator = zValidator(listBlockedIpSchema, "query");
