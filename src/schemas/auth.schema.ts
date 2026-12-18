import { z } from "zod";
import {
  codeValidator,
  emailValidator,
  firstNameValidator,
  lastNameValidator,
  passwordValidator,
  timezoneValidator,
} from "../validators/authValidators";

const preprocessString = (message: string) =>
  z.preprocess(
    (val) => (typeof val === "undefined" ? "" : val),
    z.string().nonempty({ message })
  );

const preprocessNumber = (message: string) =>
  z.preprocess(
    (val) => (typeof val === "undefined" ? "" : val),
    z.number({ invalid_type_error: message })
  );

export const loginSchema = z.object({
  email: preprocessString("Email is required!").pipe(emailValidator),
  password: preprocessString("Password is required!").pipe(passwordValidator),
});

export const signupSchema = z.object({
  firstName: preprocessString("First name is required!").pipe(
    firstNameValidator
  ),
  lastName: preprocessString("Last name is required!").pipe(lastNameValidator),
  email: preprocessString("Email is required!").pipe(emailValidator),
  password: preprocessString("Password is required!").pipe(passwordValidator),
  timezone: preprocessString("Timezone is required!").pipe(timezoneValidator),
});

export const verifyEmailSchema = z.object({
  code: preprocessNumber("Code is required and must be a number!").pipe(
    codeValidator
  ),
});

export const forgotPasswordSchema = z.object({
  email: preprocessString("Email is required!").pipe(emailValidator),
});

export const setPasswordSchema = z.object({
  password: preprocessString("Password is required!").pipe(passwordValidator),
});
