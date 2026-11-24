import { pool } from "@workspace/db";
import { AppError } from "./errors";

// PostgreSQL locks coordinate across server instances, not just one JS process.
export async function withUserLock<T>(userId: string, operation: () => Promise<T>): Promise<T> {
  const connection = await pool.connect();
  const lockName = `sentry:${userId}`;
  let locked = false;
  try {
    const result = await connection.query("SELECT pg_try_advisory_lock(hashtext($1)) AS locked", [lockName]);
    locked = result.rows[0]?.locked === true;
    if (!locked) throw new AppError(409, "Another operation is running. Please wait before trying again.");
    return await operation();
  } finally {
    if (locked) await connection.query("SELECT pg_advisory_unlock(hashtext($1))", [lockName]);
    connection.release();
  }
}
