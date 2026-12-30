import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { comparison, savedSection } from "../../public/scripts/overview.js";
import { record } from "../../public/scripts/motion-data.js";

export async function checkOverview() {
  for (const [mode, field] of [["sd", "width_abs_error"], ["mean", "mean_abs_error"]]) {
    const {series, ticks, before, after} = comparison(mode);
    assert.deepEqual(series.map(s=>s.key), ["figure", "old", "joint"]);
    for (const {key, values} of series) {
      assert.deepEqual(values, [35,45,70].map(a=>record.traces[key][a][mode]));
      assert(values.every(v=>Number.isFinite(v) && v>=ticks[0] && v<=ticks.at(-1)));
    }
    // Compare the independently recomputed equal-angle errors to the saved fine-grid summary.
    assert(Math.abs(before-record.scores.old[field]) < 1e-7);
    assert(Math.abs(after-record.scores.joint[field]) < 1e-7);
    assert(mode==="sd" ? after < before : after > before, "总览文字与比较结果不同");
  }
  const { series:[reference,old,joint] }=comparison("sd");
  const gains=reference.values.map((v,i)=>Math.abs(v-old.values[i])-Math.abs(v-joint.values[i]));
  assert(gains[0]<0 && gains[2]===Math.max(...gains));
  const pages = new Map();
  for (const path of ["/research/", "/research/geometry/", "/research/motion/"]) {
    const html=await readFile(new URL("../../public"+path+"index.html", import.meta.url),"utf8");
    const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
    assert.equal(new Set(ids).size,ids.length,"重复 ID "+path);
    pages.set(path, {html, ids});
  }
  for(const id of ["geometry","selection","spectra","record"]){
    assert.equal(savedSection("#"+id),"/research/geometry/#"+id);
    assert(pages.get("/research/geometry/").ids.includes(id));
  }
  for(const other of ["","#test","#other","#geometry/other"])assert.equal(savedSection(other),null);
  let sections=0;
  for(const [path,{html}] of pages){
    const main=html.slice(html.indexOf("<main"));
    for(const other of pages.keys()) if(other!==path) assert(main.includes('href="'+other+'"'),path+" 缺少 "+other);
    for(const [,link] of html.matchAll(/href="((?:\/research\/[^"#]*)?#[^"]+)"/g)){
      const [dest,id]=link.split("#");
      assert(pages.get(dest||path)?.ids.includes(id), path+" 锚点无目标 "+link);
      sections++;
    }
  }
  return "两项指标、18 个读数、三页互链、"+sections+" 个锚点";
}
