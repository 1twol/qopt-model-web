import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const source = new URL("motion.json", import.meta.url);
const nodeSource = new URL("node-profile.json", import.meta.url);
const output = new URL("../../public/scripts/motion-data.js", import.meta.url);
async function serialize() {
  const raw = await readFile(source, "utf8");
  const data = JSON.parse(raw);
  if (data.version !== "motion-1" || !/^[0-9a-f]{64}$/.test(data.analysis)) throw Error("缺少计算版本");
  const stamp = createHash("sha256").update(raw).digest("hex");
  const nodeRaw = await readFile(nodeSource, "utf8");
  const profile = JSON.parse(nodeRaw);
  if (profile.parent !== data.analysis || profile.version !== "node-1" ||
      !/^[0-9a-f]{64}$/.test(profile.analysis)) throw Error("节点检验与主汇总不匹配");
  const nodeStamp = createHash("sha256").update(nodeRaw).digest("hex");
  return "// 由 scripts/research/motion-build.mjs 生成，按源汇总复核。\n" +
    "export const nodeStamp = " + JSON.stringify(nodeStamp) + ";\nexport const profile = " + JSON.stringify(profile) + ";\n" +
    "export const stamp = " + JSON.stringify(stamp) + ";\nexport const record = " + JSON.stringify(data) + ";\n";
}
export async function verifyMotion() {
  if (await serialize() !== await readFile(output, "utf8")) throw Error("动量摘要有变化，请重建并复核");
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes("--check")) await verifyMotion();
  else await writeFile(output, await serialize());
}
