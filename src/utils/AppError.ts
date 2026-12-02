export interface FieldError {
  field: string;
  message: string;
}

export class AppError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public errors?: FieldError[],
  ) {
    super(message);
    this.name = "AppError";
  }
}
