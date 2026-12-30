import assert from "node:assert/strict";
import { study } from "../../public/scripts/research-data.js";
import { position, dragConfiguration, rise, contributions } from "../../public/scripts/research-math.js";
import { verifySnapshot } from "./build.mjs";

const near=(a,b,e=1e-8)=>assert(Math.abs(a-b)<e,String(a)+" ≠ "+String(b));
function mass(series) {
  assert(series.every(q=>q>=0 && q<=1));
  near(series.reduce((a,b)=>a+b,0),1,1e-6);
}

export async function checkResearch() {
  await verifySnapshot();
  let count=0;
  for (const target of Object.values(study.targets)) {
    const { A }=target;
    for(const {R,methods} of target.points) {
      for(const s of [2.5,3.9,5,6.2,8.7,9]) {
        for(let phi=0;phi<=180;phi+=3) {
          const p=position(A,R,s,phi);
          const [x,y]=p.alpha;
          near(4*x+3*p.triton[0],7*R);
          near(4*y+3*p.triton[1],0);
          near(4*p.y**2+3*p.x**2,7*R**2+12*s**2/7);
          const c=A/(A+3),b=1-4*c/7;
          near(p.D**2,(c*R)**2+(b*s)**2+2*c*R*b*s*Math.cos(phi*Math.PI/180));
          near(p.d,R*(-1)+p.D);
          if(phi===0) near(p.d,3*s/7-3*p.x/(A+3));
          if(p.x<=R) assert(p.y>=R);
          if(phi===180) assert(p.d<0);
          assert.deepEqual(dragConfiguration(x,y,R),{phi,s});
          count++;
        }
      }
      near(methods.random.near,.5);
      for(const m of Object.values(methods)) {
        mass(m.s_mass);
        near(m.remote,m.s_mass.slice(14).reduce((a,b)=>a+b,0),1e-6);
        assert(m.sd_d>0 && m.near>0 && m.near<1);
      }
      assert(methods.finite.mean_d<methods.point.mean_d);
      assert(Math.abs(methods.finite_out.mean_d-methods.finite.mean_d)<.004);
    }
  }
  for (const angles of Object.values(study.spectra)) {
    for (const v of Object.values(angles)) {
      mass(v.mass);
      assert(v.mass.length===13 && v.sd>0);
      const rough=v.mass.reduce((sum,w,k)=>sum+w*(13.5+k),0);
      near(rough,v.mean,.08);
      if (v.terms) {
        const t=v.terms;
        near(study.parameters.qgg+t.entry+t.exit+t.extra,t.mean,5e-7);
        near(t.mean,v.mean,.025);
      }
    }
  }
  const { figure,point,finite,finite_equalT:off }=study.spectra;
  const t=contributions(finite);
  near(t.entry+t.exit+t.extra,t.mean,2e-7);
  near(rise(figure),1.296,.001);
  near(rise(finite),2.84,.001);
  assert(off[45].sd<finite[45].sd);
  for(const a of [35,45,70]) near(point[a].mean-finite[a].mean,.22,.03);
  assert(study.windows.length===12);
  for(const win of study.windows.filter(w=>w.model==="finite")) {
    const paper=study.windows.find(v=>v.model==="figure"&&v.lo===win.lo&&v.hi===win.hi);
    assert(win.replay.length===3);
    assert(Math.min(...win.replay,win.rise)>paper.rise);
  }
  assert.throws(()=>position(93,0,3,45),RangeError);
  return count+" 个构型、空间归一化、能量闭合、三角度谱形和汇总版本";
}
