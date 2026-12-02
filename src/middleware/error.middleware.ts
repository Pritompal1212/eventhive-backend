import type { ErrorRequestHandler } from "express";
import { AppError } from "../utils/AppError.js";

const globalErrorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  // errors we throw ourselves (404, 403, 409, validation, etc.)
  if (error instanceof AppError) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
      ...(error.errors && { errors: error.errors }),
    });
  }

  // broken json in the req body
  if (error.type === "entity.parse.failed") {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON request body",
    });
  }

  // unexpected: log it and return a generic 500 error
  console.error(error);
  res.status(500).json({
    success: false,
    message: "Internal Server Error",
  });
};

export default globalErrorHandler;