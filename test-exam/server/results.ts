/**
 * Saves each finished test as a file in results/ and reads them back.
 * A web page cannot write files by itself, so the dev server does it.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import type { IncomingMessage } from "node:http";
import { join } from "node:path";
import type { Plugin } from "vite";
import type { Result } from "../src/exam";

class Refused extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

const whole = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;

function checked(input: unknown): Result {
  const r = (input ?? {}) as Partial<Result>;
  const ok = typeof r.examId === "string" && /^[a-z0-9-]{1,80}$/.test(r.examId)
    && typeof r.finishedAt === "string" && !Number.isNaN(Date.parse(r.finishedAt))
    && whole(r.seconds) && whole(r.score) && whole(r.total) && r.score <= r.total
    && typeof r.answers === "object" && r.answers !== null && !Array.isArray(r.answers) && Object.values(r.answers).every(whole);
  if (!ok) throw new Refused(400, "That is not a test result.");
  const { examId, finishedAt, seconds, score, total, answers } = r as Result;
  return { examId, finishedAt: new Date(finishedAt).toISOString(), seconds, score, total, answers };
}

export function store(folder: string) {
  return {
    /** Newest first. */
    list(): Result[] {
      if (!existsSync(folder)) return [];
      return readdirSync(folder).filter((f) => f.endsWith(".json")).flatMap((f) => {
        try { return [checked(JSON.parse(readFileSync(join(folder, f), "utf8")))]; }
        catch { console.warn(`Skipped ${f}: it is not a readable result.`); return []; }
      }).sort((a, b) => b.finishedAt.localeCompare(a.finishedAt));
    },
    add(input: unknown): Result {
      const r = checked(input);
      mkdirSync(folder, { recursive: true });
      // "wx" refuses to replace a file that is already there.
      writeFileSync(join(folder, `${r.examId}_${r.finishedAt.replace(/[:.]/g, "-")}.json`), JSON.stringify(r, null, 2) + "\n", { flag: "wx" });
      return r;
    },
  };
}

async function body(req: IncomingMessage): Promise<unknown> {
  // Other websites cannot send JSON here without permission, so this keeps them out.
  if (!req.headers["content-type"]?.startsWith("application/json")) throw new Refused(415, "Send JSON.");
  let text = "";
  for await (const chunk of req.setEncoding("utf8")) {
    if ((text += chunk).length > 100_000) throw new Refused(413, "That result is too big to save.");
  }
  try { return JSON.parse(text); }
  catch { throw new Refused(400, "That is not valid JSON."); }
}

/** Vite plugin: GET and POST /api/results. */
export function resultFiles(folder: string): Plugin {
  const files = store(folder);
  return {
    name: "result-files",
    configureServer(server) {
      server.middlewares.use("/api/results", async (req, res) => {
        const send = (status: number, data: unknown) => {
          res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
          res.end(JSON.stringify(data));
        };
        try {
          if (req.method === "GET") send(200, files.list());
          else if (req.method === "POST") send(201, files.add(await body(req)));
          else throw new Refused(405, "Not supported.");
        } catch (e) {
          if (e instanceof Refused) return send(e.status, { error: e.message });
          console.error(e);
          send(500, { error: "The file could not be written." });
        }
      });
    },
  };
}
