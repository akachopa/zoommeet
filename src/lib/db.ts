import { PrismaClient } from "@/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import path from "path";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function resolveDbPath(): string {
  const url = process.env.DATABASE_URL ?? "file:./dev.db";
  if (!url.startsWith("file:")) return url;

  const relative = url.replace(/^file:/, "").replace(/^\.\//, "");
  // Keep path statically scoped under prisma/ or project data folder
  if (relative.includes("..")) {
    throw new Error("Invalid DATABASE_URL path");
  }

  // Prefer prisma/dev.db; fall back to project-root relative for local migrate output
  const underPrisma = path.join(process.cwd(), "prisma", relative);
  const atRoot = path.join(process.cwd(), relative);

  try {
    // turbopackIgnore: avoid tracing entire project for exists checks
    const fs = require("fs") as typeof import("fs");
    if (fs.existsSync(/*turbopackIgnore: true*/ underPrisma)) return underPrisma;
    if (fs.existsSync(/*turbopackIgnore: true*/ atRoot)) return atRoot;
  } catch {
    // ignore
  }

  return atRoot;
}

function createPrismaClient() {
  const dbPath = resolveDbPath();
  const adapter = new PrismaBetterSqlite3({ url: dbPath });
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
