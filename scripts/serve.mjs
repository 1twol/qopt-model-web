#!/usr/bin/env node
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createStaticServer } from "./lib/static-server.mjs";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const portFlag = process.argv.find((argument) => argument.startsWith("--port="));
const port = Number(portFlag ? portFlag.split("=")[1] : process.env.PORT ?? 8787);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error(`无效端口：${port}`);
  process.exit(1);
}

const server = createStaticServer({ root: path.join(projectRoot, "public") });

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(`端口 ${port} 已被占用，请使用 --port=<端口> 或设置 PORT。`);
    process.exit(1);
  }
  throw error;
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Qopt Model Web 本地预览：http://127.0.0.1:${port}`);
});

