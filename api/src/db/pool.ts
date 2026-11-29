import "dotenv/config";
import pg from "pg";

const url =
  process.env.NODE_ENV === "test"
    ? process.env.TEST_DATABASE_URL
    : process.env.DATABASE_URL;

if (!url) {
  throw new Error("DATABASE_URL (or TEST_DATABASE_URL in test) is not set");
}

export const pool = new pg.Pool({ connectionString: url });
