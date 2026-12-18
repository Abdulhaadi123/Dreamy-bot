import { z } from "zod";
import moment from "moment-timezone";

export const firstNameValidator = z
  .string()
  .trim()
  .min(3, { message: "First name must be at least 3 characters long." })
  .max(50, { message: "First name must be at most 50 characters long." })
  .regex(/^(?=.*[A-Za-z])[A-Za-z0-9 ]+$/, {
    message:
      "First name must contain at least one letter and may include numbers.",
  });

export const lastNameValidator = z
  .string()
  .trim()
  .min(3, { message: "Last name must be at least 3 characters long." })
  .max(50, { message: "Last name must be at most 50 characters long." })
  .regex(/^(?=.*[A-Za-z])[A-Za-z0-9 ]+$/, {
    message:
      "Last name must contain at least one letter and may include numbers.",
  });

export const emailValidator = z
  .string()
  .email({ message: "Please provide a valid email address." })
  .trim()
  .max(254, { message: "Email must be at most 254 characters long." });

export const passwordValidator = z
  .string()
  .trim()
  .min(8, { message: "Password must be at least 8 characters long." })
  .max(100, { message: "Password must be at most 100 characters long." })
  .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/, {
    message:
      "Password must include at least one uppercase letter, one lowercase letter, one digit, and one special character.",
  });

export const codeValidator = z
  .number()
  .refine((val) => val >= 100000 && val <= 999999, {
    message: "Verification code must be exactly 6 digits",
  });

export const timezoneValidator = z
  .string({ required_error: "Timezone is required!" })
  .trim()
  .refine((val) => moment.tz.names().includes(val), {
    message:
      'Timezone must be a valid IANA identifier, e.g. "America/New_York".',
  });
