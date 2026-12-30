import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const input = new URL("summary.json", import.meta.url);
const output = new URL("../../public/scripts/research-data.js", import.meta.url);
export async function serialize() {
  const raw = await readFile(input, "utf8");
  const pack = JSON.parse(raw);
  const hash = createHash("sha256").update(raw).digest("hex");
  if (pack.version !== "space-1" || !/^[a-f0-9]{64}$/.test(pack.analysis)) throw Error("研究版本不明确");
  return "// 由 scripts/research/build.mjs 从派生汇总生成。\nexport const stamp = " +
    JSON.stringify(hash) + ";\nexport const study = " + JSON.stringify(pack) + ";\n";
}
export async function verifySnapshot() {
  if (await serialize() !== await readFile(output, "utf8")) throw Error("研究页数据与汇总版本不一致");
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes("--check")) await verifySnapshot();
  else await writeFile(output, await serialize());
}
