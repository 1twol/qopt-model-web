import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { record, profile } from "../../public/scripts/motion-data.js";
import { study } from "../../public/scripts/research-data.js";
import { models, modes, angles, ring, totalVariation, varianceShare } from "../../public/scripts/motion-math.js";
import { verifyMotion } from "./motion-build.mjs";

function near(x,y,eps=2e-7){
  assert(Number.isFinite(x) && Number.isFinite(y) && Math.abs(x-y)<eps, String(x)+" ≠ "+String(y));
}
const sum=arr=>arr.reduce((x,y)=>x+y,0);
const avg=arr=>sum(arr)/arr.length;
function probabilities(a) {
  assert(a.every(x=>x>=0 && x<=1));
  near(sum(a),1);
}
export async function checkMotion(){
  await verifyMotion();
  assert.equal(record.params.A,93);
  assert.equal(record.params.lab,24);
  near(record.params.beta,1-record.params.c*4/7);
  assert.equal(profile.parent,record.analysis);
  assert.deepEqual(profile.half,[.25,.5,.75]);
  assert.deepEqual(profile.rows.map(v=>v.R),record.radii.map(v=>v.R));
  for (const row of profile.rows) {
    near(row.dNode,record.params.beta*profile.node-(1-record.params.c)*row.R);
    for (const m of Object.keys(modes)) {
      const intervals=row.configs[m];
      assert.equal(intervals.length,3);
      for(const [i,pair] of intervals.entries()) {
        assert.equal(pair.length,2);
        pair.forEach((v,k)=>assert(v>=0&&v<=1&&(!i||v>=intervals[i-1][k])));
      }
      if(row.R===9.5 && m==="finite"){
        near(intervals[1][0],.01365939);
        near(intervals[1][1],.18151443);
      }
    }
  }
  let count=0;
  for(const {R,configs} of record.radii) {
    for(const m of Object.keys(modes)) {
      const {groups,mean_d,sd_d}=configs[m];
      const [all,...parts]=groups;
      assert.equal(parts.length,6);
      probabilities(parts.map(v=>v.mass));
      const shares=parts.map(v=>varianceShare(v,all));
      probabilities(shares);
      if (m==="finite" && R===9.5) {
        near(parts[0].mass+parts[1].mass,.33612,.00001);
        near(shares[0]+shares[1],.5455,.0002);
      }
      near(sum(parts.map(v=>v.width*v.width*v.mass)),all.width**2,.001);
      near(sum(parts.map(v=>v.mass*v.mean_s)),all.mean_s,1e-6);
      near(sum(parts.map(v=>v.mass*v.tail)),all.tail);
      for(const [i,g] of groups.entries()) {
        count++;
        assert(g.width>0 && g.phase_width>=g.width);
        assert(g.min_s>=0 && g.mean_s>=g.min_s && g.tail>=0 && g.tail<=1);
        if(i>=2)near(g.min_s,((i-2)+(1-record.params.c)*R)/record.params.beta);
        if(g.min_s>=6) near(g.tail,1);
        assert.equal(g.bins.length,13);
        probabilities(g.bins);
      }
      const previous=study.targets.Nb93.points.find(p=>p.R===R)?.methods[m];
      if(previous) {
        near(mean_d,previous.mean_d,.0003);
        near(sd_d,previous.sd_d,.0003);
      }
    }
  }
  const ref=record.traces.figure;
  for (const ang of angles) {
    probabilities(ref[ang].bins);
    near(ref[ang].mean,study.spectra.figure[ang].mean);
    near(ref[ang].sd,study.spectra.figure[ang].sd);
    const g=record.diagnostic.joint[ang];
    near(g.within+g.under+g.over,1);
    near(g.within,record.traces.joint[ang].inside);
    for(const key of ["mean","sd"]) near(record.traces.dwidth[ang][key],record.traces.joint[ang][key],.01);
  }
  for(const name of Object.keys(models)){
    const score=record.scores[name], a=record.traces[name];
    for (const ang of angles) {
      probabilities(a[ang].bins);
      assert(a[ang].inside>0 && a[ang].inside<=1);
      near(totalVariation(a[ang].bins,ref[ang].bins),a[ang].tv);
    }
    near(avg(angles.map(k=>Math.abs(a[k].mean-ref[k].mean))),score.mean_abs_error);
    near(avg(angles.map(k=>Math.abs(a[k].sd-ref[k].sd))),score.width_abs_error);
    near(avg(angles.map(k=>a[k].tv)),score.mean_tv);
    near(a[70].mean-a[35].mean,score.rise);
  }
  for(const key of ["q_mean","q_sd"]) near(record.scores.joint[key],record.scores.shuffle[key],1e-8);
  assert(record.checks.strong.shuffle.mean_tv<record.checks.strong.joint.mean_tv);
  assert(record.checks.main.shuffle.mean_tv>record.checks.main.joint.mean_tv);
  for(let a=-52;a<=52;a++) {
    const {origin,point,tip}=ring(a);
    const d=point.map((x,i)=>x-origin[i]),q=tip.map((x,i)=>x-point[i]);
    near(Math.hypot(...d),105);
    near(d[0]*q[0]+d[1]*q[1],0);
  }
  const page=await readFile(new URL("../../public/research/motion/index.html",import.meta.url),"utf8");
  const entry=await readFile(new URL("../../public/research/index.html",import.meta.url),"utf8");
  assert(entry.includes('href="/research/motion/"') && page.includes('href="/research/"'));
  assert.equal(new Set([...page.matchAll(/\bid="([^"]+)"/g)].map(p=>p[1])).size,[...page.matchAll(/\bid="([^"]+)"/g)].length);
  return count+" 组条件分布、105 个方位、6 种计算与三角度谱形";
}
