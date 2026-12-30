/**
 * Lets the page read and save your own circuits as files in circuits/custom.
 * A web page cannot write files by itself, so the dev server does it.
 * The examples in circuits/examples are never written to.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const LIMIT = 1_000_000;

class Refused extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

/** "My first LED!" becomes "my-first-led", which is safe as a file name. */
export function fileId(name) {
  const id = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 50).replace(/^-+|-+$/g, "");
  // Windows does not allow files called con, nul, com1 and so on.
  return !id || /^(con|prn|aux|nul|com\d|lpt\d)$/.test(id) ? `circuit${id && `-${id}`}` : id;
}

export function store(folder) {
  const path = (id) => join(folder, `${id}.json`);
  const checked = (c) => {
    if (typeof c?.name !== "string" || !c.name.trim() || c.name.length > 60) throw new Refused(400, "Give the circuit a name of up to 60 characters.");
    if (!Array.isArray(c.parts) || !Array.isArray(c.wires)) throw new Refused(400, "That is not a circuit.");
    const description = c.description ?? "";
    if (typeof description !== "string" || description.length > 2000) throw new Refused(400, "Keep the description under 2000 characters.");
    return { name: c.name.trim(), ...(description.trim() && { description: description.trim() }), parts: c.parts, wires: c.wires };
  };
  const write = (id, c, flag) => writeFileSync(path(id), JSON.stringify(c, null, 2) + "\n", { flag });
  const list = () => !existsSync(folder) ? [] : readdirSync(folder).filter((f) => /^[a-z0-9-]+\.json$/.test(f)).flatMap((f) => {
    try { return [{ id: f.slice(0, -5), ...checked(JSON.parse(readFileSync(join(folder, f), "utf8"))) }]; }
    catch { console.warn(`Skipped ${f}: it is not a readable circuit.`); return []; }
  }).sort((a, b) => a.name.localeCompare(b.name));
  const unique = (name, id) => {
    if (list().some((x) => x.id !== id && x.name.toLowerCase() === name.toLowerCase())) throw new Refused(409, "You already have a circuit with that name.");
  };
  return {
    list,
    create(input) {
      const c = checked(input);
      unique(c.name);
      mkdirSync(folder, { recursive: true });
      const base = fileId(c.name);
      let id = base;
      for (let n = 2; existsSync(path(id)); n++) id = `${base}-${n}`;
      write(id, c, "wx");
      return { id, ...c };
    },
    /** A renamed circuit keeps its file name. */
    update(id, input) {
      if (!/^[a-z0-9-]+$/.test(id) || !existsSync(path(id))) throw new Refused(404, "That circuit's file no longer exists.");
      const c = checked(input);
      unique(c.name, id);
      write(id, c, "w");
      return { id, ...c };
    },
  };
}

async function body(req) {
  // Other websites cannot send JSON here without permission, so this keeps them out.
  if (!req.headers["content-type"]?.startsWith("application/json")) throw new Refused(415, "Send JSON.");
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    if ((size += chunk.length) > LIMIT) throw new Refused(413, "That circuit is too big to save.");
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw new Refused(400, "That is not valid JSON."); }
}

/** Vite plugin: GET and POST /api/circuits, PUT /api/circuits/<id>. */
export function circuitFiles(folder) {
  const files = store(folder);
  return {
    name: "circuit-files",
    configureServer(server) {
      server.middlewares.use("/api/circuits", async (req, res) => {
        const send = (status, data) => {
          res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
          res.end(JSON.stringify(data));
        };
        try {
          const id = req.url.split("?")[0].slice(1);
          if (req.method === "GET" && !id) send(200, files.list());
          else if (req.method === "POST" && !id) send(201, files.create(await body(req)));
          else if (req.method === "PUT" && id) send(200, files.update(id, await body(req)));
          else throw new Refused(405, "Not supported.");
        } catch (e) {
          if (!(e instanceof Refused)) console.error(e);
          send(e.status ?? 500, { error: e instanceof Refused ? e.message : "The file could not be written." });
        }
      });
    },
  };
}
