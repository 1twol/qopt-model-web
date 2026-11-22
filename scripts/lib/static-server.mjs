import { createReadStream } from "node:fs";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";

const MIME_TYPES = new Map([
  [".css", "text/css; charset=utf-8"],
  [".html", "text/html; charset=utf-8"],
  [".ico", "image/x-icon"],
  [".jpeg", "image/jpeg"],
  [".jpg", "image/jpeg"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".mjs", "text/javascript; charset=utf-8"],
  [".png", "image/png"],
  [".svg", "image/svg+xml"],
  [".txt", "text/plain; charset=utf-8"],
  [".webp", "image/webp"],
  [".woff2", "font/woff2"]
]);

const PLATFORM_FILES = new Set(["/_headers", "/_redirects"]);

function contentTypeFor(filePath) {
  return MIME_TYPES.get(path.extname(filePath).toLowerCase()) ?? "application/octet-stream";
}

function sendText(response, status, body) {
  response.writeHead(status, {
    "content-type": "text/plain; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff"
  });
  response.end(body);
}

export function createStaticServer({ root, cacheControl = "no-store" } = {}) {
  const publicRoot = path.resolve(root);

  async function sendNotFound(response) {
    try {
      const body = await readFile(path.join(publicRoot, "404.html"));
      response.writeHead(404, {
        "content-type": "text/html; charset=utf-8",
        "content-length": body.byteLength,
        "cache-control": cacheControl,
        "x-content-type-options": "nosniff"
      });
      response.end(body);
    } catch {
      sendText(response, 404, "Not Found");
    }
  }

  function sendFile(request, response, filePath, info) {
    response.writeHead(200, {
      "content-type": contentTypeFor(filePath),
      "content-length": info.size,
      "cache-control": cacheControl,
      "x-content-type-options": "nosniff"
    });

    if (request.method === "HEAD") {
      response.end();
      return;
    }

    const stream = createReadStream(filePath);
    stream.on("error", () => response.destroy());
    stream.pipe(response);
  }

  return createServer(async (request, response) => {
    if (request.method !== "GET" && request.method !== "HEAD") {
      response.writeHead(405, { allow: "GET, HEAD" });
      response.end("Method Not Allowed");
      return;
    }

    try {
      const url = new URL(request.url ?? "/", "http://localhost");
      let pathname;

      try {
        pathname = decodeURIComponent(url.pathname);
      } catch {
        sendText(response, 400, "Bad Request");
        return;
      }

      if (PLATFORM_FILES.has(pathname)) {
        await sendNotFound(response);
        return;
      }

      let relativePath = pathname.replace(/^\/+/, "");
      if (relativePath === "" || relativePath.endsWith("/")) {
        relativePath += "index.html";
      }

      const filePath = path.resolve(publicRoot, relativePath);
      if (filePath !== publicRoot && !filePath.startsWith(publicRoot + path.sep)) {
        await sendNotFound(response);
        return;
      }

      let info;
      try {
        info = await stat(filePath);
      } catch {
        await sendNotFound(response);
        return;
      }

      if (info.isDirectory()) {
        const indexPath = path.join(filePath, "index.html");
        try {
          info = await stat(indexPath);
        } catch {
          await sendNotFound(response);
          return;
        }
        sendFile(request, response, indexPath, info);
        return;
      }

      sendFile(request, response, filePath, info);
    } catch {
      sendText(response, 500, "Internal Server Error");
    }
  });
}

