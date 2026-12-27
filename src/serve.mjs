// Xem trang trên máy: npm run demo && npm run serve
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
const root = resolve(import.meta.dirname, "../site");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };
createServer(async (req, res) => {
  try {
    const path = resolve(root, "." + decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/\/$/, "/index.html"));
    if (!path.startsWith(root + sep)) throw 0;
    const body = await readFile(path);
    res.writeHead(200, { "Content-Type": `${types[extname(path)] ?? "application/octet-stream"}; charset=utf-8` }).end(body);
  } catch { res.writeHead(404).end(); }
}).listen(4173, "localhost", () => console.log("http://localhost:4173"));
