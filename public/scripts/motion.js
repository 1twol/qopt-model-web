import { record, stamp, profile, nodeStamp } from "./motion-data.js?v=research1-0";
import { bandNames, fmt, pct, angles, models, modes, ring, interval, varianceShare } from "./motion-math.js?v=research1-0";

const get=id=>document.getElementById(id);
const put=(id,value)=>{get(id).textContent=value;};
const el=(tag,value)=>{const n=document.createElement(tag);if(value!==undefined)n.textContent=value;return n;};
const tag=(root,type,attrs,txt)=>{
  const n=document.createElementNS("http://www.w3.org/2000/svg",type);
  for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));
  if(txt!==undefined)n.textContent=txt;
  root.append(n);
  return n;
};
const line=(root,x1,y1,x2,y2,cls)=>tag(root,"line",{x1,y1,x2,y2,class:cls});
const label=(root,x,y,s,cls="",anchor="middle")=>tag(root,"text",{x,y,"text-anchor":anchor,class:cls},s);
const dot=(root,x,y,r,cls)=>tag(root,"circle",{cx:x,cy:y,r,class:cls});
const tableRow=(dest,cells,active=false)=>{
  const tr=el("tr");
  for(const [i,v] of cells.entries()) {
    const td=el(i?"td":"th");
    if(!i)td.scope="row";
    td.append(v);
    tr.append(td);
  }
  if(active)tr.className="active";
  get(dest).append(tr);
  return tr;
};
const state={group:2,angle:70,qBin:1,exBin:6};
const position=()=>record.radii[+get("radius").value];
const config=()=>position().configs[get("filter").value];
const obs=()=>record.traces.figure[state.angle];
const current=()=>record.traces[get("model").value][state.angle];
const plots=new Map();

function plot(kind) {
  const isQ=kind==="q";
  const id=kind+"-chart", g=get(id);
  const points=isQ?config().groups[state.group].bins:current().bins;
  const base=isQ?config().groups[0].bins:record.traces.old[state.angle].bins;
  const data=isQ?null:obs().bins;
  const useBase=isQ?state.group!==0:get("model").value!=="old";
  const w=Math.max(205,Math.round(g.clientWidth)),h=Math.round(g.clientHeight)||238;
  const max=Math.max(...points,...base,...(data||[]));
  const step=max>.41?.15:max>.23?.1:.05;
  const slots=Math.ceil((max+0.00005)/step);
  const left=w<350?34:42,top=24,right=w-8,bottom=h-51;
  const bw=(right-left)/points.length;
  const x=i=>left+(i+.5)*bw;
  const y=v=>bottom-(bottom-top)*v/(slots*step);
  g.setAttribute("viewBox",[0,0,w,h].join(" "));
  g.replaceChildren();
  label(g,left,14,"区间占比","","start");
  for (let i=0;i<=slots;i++) {
    const yy=y(step*i);
    line(g,left,yy,right,yy,"guide");
    label(g,left-6,yy+4,Math.round(100*i*step)+"%","","end");
  }
  if (isQ) {
    for(let i=0;i<points.length;i++) {
      tag(g,"rect",{x:x(i)-bw*.36,y:y(points[i]),width:bw*.72,height:Math.max(0,bottom-y(points[i])),rx:1.6,class:"hist"});
    }
    for(let i=0;i<12;i+=(w<400?3:2)) {
      line(g,left+i*bw,bottom,left+i*bw,bottom+4,"tick");
      label(g,left+i*bw,bottom+18,i*20);
    }
    label(g,right-1,bottom+18,"≥240","","end");
    label(g,(left+right)/2,h-6,"切向动量大小 |q|  (MeV/c)");
  } else {
    for(let i=0;i<=13;i++) {
      const tick=left+i*bw;
      line(g,tick,bottom,tick,bottom+4,"tick");
      if(i===13 || (i%2===0 && i<=10) || (i===12 && w>410))label(g,tick,bottom+18,i+13);
    }
    label(g,(left+right)/2,h-6,"重核激发能 E*  (MeV)");
  }
  const poly=(v,cls)=>tag(g,"polyline",{points:v.map((z,i)=>x(i)+","+y(z)).join(" "),class:cls});
  if(useBase)poly(base,"line-base");
  if(!isQ) {
    poly(points,"line-current");
    points.forEach((v,i)=>dot(g,x(i),y(v),2.7,"current-dot"));
    data.forEach((v,i)=>dot(g,x(i),y(v),w>400?4.4:3.7,"exp-dot"));
  }
  const peek=tag(g,"rect",{x:left,y:top,width:bw,height:bottom-top,class:"peek"});
  const mark=idx=>{
    const i=Math.max(0,Math.min(12,idx));
    state[kind+"Bin"]=i;
    peek.setAttribute("x",String(left+i*bw));
    const read=[interval(i,kind), (isQ?"本组 ":"模型 ")+pct(points[i])];
    if(isQ && useBase)read.push("全部 "+pct(base[i]));
    if(data)read.push("读图 "+pct(data[i]));
    put(kind+"-peek",read.join(" · "));
    g.setAttribute("aria-valuenow",String(i+1));
    g.setAttribute("aria-valuetext",read.join("，"));
  };
  plots.set(kind,{w,left,bw,mark});
  mark(state[kind+"Bin"]);
}

function activatePlot(kind) {
  const g=get(kind+"-chart");
  const read=el("p");
  read.id=kind+"-peek"; read.className="data-cursor";
  g.after(read);
  g.setAttribute("role","slider");
  g.setAttribute("tabindex","0");
  g.setAttribute("aria-valuemin","1");
  g.setAttribute("aria-valuemax","13");
  g.setAttribute("aria-describedby",read.id);
  function show(e) {
    const p=plots.get(kind),box=g.getBoundingClientRect();
    if(!p || box.width<=0)return;
    p.mark(Math.floor(((e.clientX-box.left)*p.w/box.width-p.left)/p.bw));
  }
  g.addEventListener("pointermove",e=>{if(e.pointerType==="mouse")show(e);});
  g.addEventListener("pointerdown",show);
  g.addEventListener("keydown",e=>{
    const n=state[kind+"Bin"], idx={ArrowRight:n+1,ArrowLeft:n-1,ArrowUp:n+1,ArrowDown:n-1,Home:0,End:12}[e.key];
    if(idx!==undefined) { e.preventDefault(); plots.get(kind).mark(idx); }
  });
}
function buildBands(){
  for (const i of [1,2,3,4,5,6,0]) {
    const b=el("button"); b.type="button";b.className="band"+(i===0?" all-band":"");
    b.dataset.band=String(i);
    b.append(el("span",bandNames[i]));
    const g=tag(b,"svg",{"aria-hidden":"true",viewBox:"0 0 100 8",preserveAspectRatio:"none"});
    tag(g,"rect",{x:0,y:0,width:100,height:8,rx:2,class:"track"});
    tag(g,"rect",{x:0,y:0,width:0,height:8,rx:2,class:"amount"});
    b.append(el("span"));
    b.addEventListener("click",()=>{state.group=i;pair();});
    get("band-buttons").append(b);
  }
}
function varianceBreakdown(groups) {
  const [all,negative,small]=groups;
  const fraction=v=>pct(v,v<.01?2:1);
  const share=v=>varianceShare(v,all);
  put("variance-reading","反冲距离小于 1 fm 的构型占 "+fraction(negative.mass+small.mass)+
    "，对内部切向动量总方差的贡献为 "+fraction(share(negative)+share(small))+"。换一个入口距离或空间选择，这两个比例会一起更新。");
  put("variance-caption","R = "+fmt(position().R,1)+" fm · "+modes[get("filter").value]);
  get("variance-rows").replaceChildren();
  groups.forEach((g,i)=>{
    if (i) tableRow("variance-rows",[bandNames[i],fraction(g.mass),fraction(share(g))],state.group===i);
  });
}
function nodeCheck() {
  const row=profile.rows[+get("radius").value];
  const mode=get("filter").value;
  const rows=row.configs[mode];
  const [mass,slope]=rows[1];
  put("node-distance","所用的 α–t 径向振幅在 s ≈ "+fmt(profile.node)+" fm 处过零。入口距离为 "+
    fmt(row.R,1)+" fm 时，这个间距最多让 d 增至 "+fmt(row.dNode)+" fm。再大的 d 就排除了节点和更短的间距。");
  put("node-reading","把节点左右各 0.50 fm 放在一起，这一段占空间概率的 "+pct(mass,2)+
      "，却占动量方差所用导数积分的 "+pct(slope,2)+"。");
  put("node-caption","R = "+fmt(row.R,1)+" fm · "+modes[mode]+" · 全部构型");
  get("node-rows").replaceChildren();
  rows.forEach(([p,q],i)=>tableRow("node-rows",["各 "+fmt(profile.half[i])+" fm",pct(p,2),pct(q,2)],i===1));
}
function pair(){
  const groups=config().groups,all=groups[0], g=groups[state.group];
  varianceBreakdown(groups);
  nodeCheck();
  for(const b of document.querySelectorAll("[data-band]")){
    const i=+b.dataset.band, v=groups[i];
    b.setAttribute("aria-pressed",String(i===state.group));
    b.querySelector(".amount").setAttribute("width",String(v.mass*100));
    b.lastChild.textContent=pct(v.mass,v.mass<.01?2:1);
    b.setAttribute("aria-label",bandNames[i]+"，占 "+b.lastChild.textContent+"，动量宽度 "+fmt(v.width,1)+" MeV/c");
  }
  put("d-totals","平均 d 为 "+fmt(config().mean_d)+" fm，标准差为 "+fmt(config().sd_d)+" fm。");
  put("picked-band",bandNames[state.group]);
  put("width-value",fmt(g.width,1));
  get("picked-band").nextElementSibling.hidden=state.group===0;
  const text=state.group===0 ? "全部构型合在一起，q 的均值为零，宽度为 "+fmt(all.width,1)+" MeV/c。选择上方一行，就能看出不同构型的差别。" :
    bandNames[state.group]+" 这一组占 "+pct(g.mass,g.mass<.01?2:1)+"，动量宽度比全部构型的 "+fmt(all.width,1)+" MeV/c "+
    (g.width>all.width?"大":"小")+"约 "+pct(Math.abs(g.width/all.width-1),0)+"。";
  put("pair-reading",text);
  const limit=g.min_s>0?"这组至少需要 α 与 t 相距约 "+fmt(g.min_s+1e-10)+" fm。":"";
  put("space-reading",limit+"平均内部间距 "+fmt(g.mean_s)+" fm，其中 "+pct(g.tail,g.tail<.01?2:1)+" 的构型位于 6 fm 及以外的波函数外推段。");
  put("phase-test","保持 R = "+fmt(position().R,1)+" fm，沿用上图的“"+modes[get("filter").value]+"”。给所有构型加上一项随内部间距变化的相位，d 的分布完全相同，整组 q 的宽度却从 "+fmt(all.width,1)+" 变为 "+fmt(all.phase_width,1)+" MeV/c。");
  plot("q");
}

function drawRing(){
  const angle=+get("rotation").value;
  const g=get("ring"),{origin:o,point:p,tip:t,unit:u}=ring(angle);
  g.replaceChildren();
  line(g,28,o[1],412,o[1],"axis-ring");
  dot(g,...o,105,"ring-trace");
  line(g,...o,...p,"link-D");
  dot(g,...o,5,"center-marker");
  dot(g,...p,7,"marker");
  const pt=[t[0]-u[1]*11,t[1]+u[0]*11];
  line(g,...p,...pt,"q-dir");
  tag(g,"polygon",{class:"marker",points:[t,[pt[0]+u[0]*5,pt[1]+u[1]*5],[pt[0]-u[0]*5,pt[1]-u[1]*5]].map(v=>v.join(",")).join(" ")});
  label(g,o[0]-12,o[1]+22,"新重核质心","","end");
  label(g,o[0]+u[0]*57,o[1]+u[1]*57-10,"D 不变","note-D");
  label(g,p[0]+12,p[1]+16,"α","note-q","start");
  label(g,t[0]+12,Math.max(22,t[1]+3),"q 的正方向","note-q","start");
  put("rotation-label",angle+"°");
}

function spectra(){
  const name=get("model").value;
  const s=current(),ref=obs(),before=record.traces.old[state.angle];
  const [title,description]=models[name];
  put("model-explain",description);
  put("method-label",title);
  get("old-label").hidden=name==="old";
  put("flip-method",name==="joint"?"试试打乱配对":"切回保留配对");
  for(const b of document.querySelectorAll("[data-detector]")) b.setAttribute("aria-pressed",String(+b.dataset.detector===state.angle));
  put("angle-heading",state.angle+"° 的读数");
  get("observations").replaceChildren();
  for(const [label,v] of [["论文读图",ref],...(name==="old"?[]:[["固定宽度",before]]),[title,s]]){
    tableRow("observations",[label,fmt(v.mean),fmt(v.sd)],v===s);
  }
  const bar=get("window-bar");
  bar.replaceChildren();
  const meter=tag(bar,"svg",{viewBox:"0 0 100 10",preserveAspectRatio:"none"});
  tag(meter,"rect",{x:0,y:0,width:100*s.inside,height:10});
  put("window-info","图内 "+pct(s.inside)+"，图外 "+pct(1-s.inside)+"。");
  const delta=(a,b)=>(a>b?"高":"低")+fmt(Math.abs(a-b));
  put("ex-reading",state.angle+"° 时，"+title+"的谱重心比论文读图"+delta(s.mean,ref.mean)+" MeV，谱宽"+(s.sd>ref.sd?"大":"小")+fmt(Math.abs(s.sd-ref.sd))+" MeV。");
  for(const b of document.querySelectorAll("[data-method]")) {
    const choice=b.dataset.method===name;
    b.setAttribute("aria-pressed",String(choice));
    b.closest("tr").classList.toggle("active",choice);
  }
  plot("ex");
}
function fillSummary(){
  for(const [m,values] of Object.entries(models)){
    const score=record.scores[m];
    const b=el("button",values[0]);
    b.type="button"; b.dataset.method=m;
    b.addEventListener("click",()=>{get("model").value=m;spectra();});
    tableRow("aggregate",[b,...[score.rise,score.mean_abs_error,score.width_abs_error].map(v=>fmt(v))]);
  }
  const captions={main:"默认设置",repeat:"换样本、加密圆周",point:"只看氚中心",strong:"表面权重 W²",tail5:"5 fm 拼接",tail7:"7 fm 拼接"};
  for(const [k,v] of Object.entries(captions)){
    const info=record.checks[k];
    tableRow("robust",[v,pct(info.joint.mean_tv,2),pct(info.shuffle.mean_tv,2)]);
  }
  for(const a of angles){
    const m=record.diagnostic.joint[a];
    tableRow("gates",[a+"°",...[m.q_all,m.q_angle,m.q_window].map(v=>fmt(v,1))]);
  }
  const p=record.params;
  put("calc-params","E入 = "+p.ecm+" MeV，入口窗 r₀ = "+p.entrance[0]+" fm，a = "+p.entrance[1]+" fm。铌靶表面 C = "+p.charge[0]+" fm、弥散度 "+p.charge[1]+" fm，氚电荷半径 "+p.rmsT+" fm。主计算 "+(p.main[0]/10000)+" 万条入射轨道、每圈 "+p.main[2]+" 点，复算 "+(p.replay[0]/10000)+" 万条、每圈 "+p.replay[2]+" 点。固定 R 的柱形图每圈 1024 点。");
  put("calc-stamp","版本 "+record.version+"　计算 "+record.analysis.slice(0,12)+"　汇总 "+stamp.slice(0,12)+"　站点数据快照 b5b67a5　joint_motion/summary.py → motion.json → motion-build.mjs");
  put("node-stamp","版本 "+profile.version+"　计算 "+profile.analysis.slice(0,12)+"　汇总 "+nodeStamp.slice(0,12)+"　joint_motion/node_analysis.py → node-profile.json → motion-build.mjs");
}
for(const key of ["q","ex"]) activatePlot(key);
buildBands();
fillSummary();
get("reset-pair").addEventListener("click",()=>{
  get("radius").value="1";get("filter").value="finite";state.group=2;state.qBin=1;pair();
});
for(const id of ["radius","filter"])get(id).addEventListener("change",pair);
get("rotation").addEventListener("input",drawRing);
get("model").addEventListener("change",spectra);
get("flip-method").addEventListener("click",()=>{
  get("model").value=get("model").value==="joint"?"shuffle":"joint";
  spectra();
});
for(const b of document.querySelectorAll("[data-detector]")) b.addEventListener("click",()=>{state.angle=+b.dataset.detector;spectra();});
pair();
drawRing();
spectra();
const sizes=new WeakMap();
const watch=new ResizeObserver(entries=>{
  for(const {target,contentRect} of entries) {
    const key=Math.round(contentRect.width)+"-"+Math.round(contentRect.height);
    if(key===sizes.get(target)) continue;
    sizes.set(target,key);
    plot(target.id.split("-")[0]);
  }
});
for(const id of ["q-chart","ex-chart"])watch.observe(get(id));
