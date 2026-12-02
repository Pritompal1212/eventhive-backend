import { z } from "zod";
import { AppError } from "./AppError.js";

export function validate<T extends z.ZodType>(
  schema: T,
  input: unknown,
): z.infer<T> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;

  throw new AppError(
    400,
    "Validation Error",
    result.error.issues.map((issue) => ({
      field: issue.path.length ? issue.path.join(".") : "body",
      message: issue.message,
    })),
  );
}

export const idSchema = z.string()
  .regex(/^[1-9]\d*$/, "Must be a positive integer")
  .transform(Number)
  .pipe(z.number().int().safe().max(2_147_483_647));
