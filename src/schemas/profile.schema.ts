import { z } from "zod";
import {
  currentPasswordValidator,
  dateValidator,
  gender,
  newPasswordValidator,
  onBoardingSummaryValidator,
} from "../validators/profileValidators";
import {
  firstNameValidator,
  lastNameValidator,
} from "../validators/authValidators";

const preprocessString = (message: string) =>
  z.preprocess(
    (val) => (typeof val === "undefined" ? "" : val),
    z.string().nonempty({ message })
  );

export const profileSetUpSchema = z.object({
  birthday: preprocessString(
    "Birthday is required and must be a valid date in string format!"
  ).pipe(dateValidator),
  gender,
});

export const profileUpdateSchema = z
  .object({
    firstName: firstNameValidator.optional(),
    lastName: lastNameValidator.optional(),
    birthday: dateValidator.optional(),
    gender,
    currentPassword: currentPasswordValidator.optional(),
    newPassword: newPasswordValidator.optional(),
    onBoardingSummary: onBoardingSummaryValidator.optional(),
  })
  .refine(
    (data) =>
      (!data.currentPassword && !data.newPassword) ||
      (data.currentPassword && data.newPassword),
    {
      message:
        "Both currentPassword and newPassword are required to update password.",
      path: ["currentPassword"],
    }
  );

export const termsConsentSchema = z.object({
  consent: z.boolean({
    required_error: "Consent is required.",
    invalid_type_error: "Consent must be a boolean value.",
  }),
});
