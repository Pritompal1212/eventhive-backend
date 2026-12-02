import dotenv from "dotenv";

dotenv.config();

// stop early if a required variable is missing
const required = (name: string): string => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing environment variable: ${name}`);
  }
  return value;
};

const config = {
  port: Number(process.env.PORT) || 3000,
  connection_string: required("DATABASE_URL"),
  jwt_secret: required("JWT_SECRET"),
  jwt_expires_in: process.env.JWT_EXPIRES_IN ?? "7d",
};

export default config;