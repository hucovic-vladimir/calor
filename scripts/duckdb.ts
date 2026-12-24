import { execFileSync } from "node:child_process";

export function runDuckDb(sql: string): void {
  try {
    execFileSync("duckdb", ["-c", sql], { stdio: ["ignore", "ignore", "pipe"] });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      throw new Error("DuckDB is not installed. Run: brew install duckdb");
    }
    throw error;
  }
}
