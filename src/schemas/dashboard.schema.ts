import { z } from "zod";
import { pageValidator } from "../validators/chatValidators";
import {
  ageFilter,
  createdAtFilter,
  discussionsTypeValidator,
  genderFilter,
  searchValidator,
  subscriptionFilter,
} from "../validators/dashboardValidators";

export const DBUsersSchema = z.object({
  page: pageValidator,
  subscription: subscriptionFilter,
  search: searchValidator,
  gender: genderFilter,
  age: ageFilter,
});

export const DBDreamLogSchema = z.object({
  page: pageValidator,
  search: searchValidator,
  createdAt: createdAtFilter,
  updatedAt: createdAtFilter,
});

export const DBDiscussionsSchema = z.object({
  page: pageValidator,
  search: searchValidator,
  createdAt: createdAtFilter,
  type: discussionsTypeValidator,
});

export const DBUserStatusSchema = z.object({
  status: z.boolean({
    required_error: "Status is required",
    invalid_type_error: "Status must be a boolean",
  }),
});
