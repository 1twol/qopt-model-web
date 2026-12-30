import { study, stamp } from "./research-data.js?v=research1-0";
import { position, dragConfiguration, rise, contributions, decimal as fmt } from "./research-math.js?v=research1-0";

const get = id => document.getElementById(id);
const set = (id, v) => { get(id).textContent=v; };
const dom = (tag, content) => { const node=document.createElement(tag); node.textContent=content; return node; };
const svgNS = "http://www.w3.org/2000/svg";
function svg(parent,tag,attrs={},content=null) {
  const el=document.createElementNS(svgNS,tag);
  for (const [k,v] of Object.entries(attrs)) el.setAttribute(k,String(v));
  if (content!==null) el.textContent=content;
  parent.appendChild(el);
  return el;
}
const line=(parent,x1,y1,x2,y2,cls)=>svg(parent,"line",{x1,y1,x2,y2,class:cls});
const dot=(parent,cx,cy,r,cls)=>svg(parent,"circle",{cx,cy,r,class:cls});
const label=(parent,x,y,txt,cls="",anchor="middle")=>
  svg(parent,"text",{x,y,class:cls,"text-anchor":anchor},txt);
const path=(parent,points,cls)=>svg(parent,"polyline",{class:cls,points:points.map(p=>p.join(",")).join(" ")});
const percent=(v,n=1)=>fmt(100*v,n)+"%";
const fm=(v,n=2)=>fmt(v,n)+" fm";
const sign=(v,n=2)=>fmt(v,n,true);
const targetNames={Bi209:"²⁰⁹Bi",Nb93:"⁹³Nb"};
const angles=[35,45,70];
const schemes={
  random:["初始构型","point","先看孤立的锂核。所有朝向一视同仁，紧凑和伸展的摆法则由内部波函数决定。"],
  point:["只看 t 中心","random","氚中心靠近靶核表面时，给这一种摆法更大的权重。看看长间距构型的占比怎样变化。"],
  finite:["考虑 t 大小","point","现在氚本身占有空间。即使它的中心离靶面稍远，靠近靶的那部分也能与表面重叠。"],
  finite_out:["加 α 外侧条件","finite","保持氚的尺寸条件，只降低 α 靠近靶核内部时的权重。两条曲线非常接近，可以看下方的差值。"]
};
const state={target:"Nb93",mode:"finite",angle:45};
const target=()=>study.targets[state.target];
const current=()=>target().points[Number(get("radius").value)];
const R=()=>current().R;
function press(name,value) {
  document.querySelectorAll("[data-"+name+"]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset[name]===String(value))));
}
function buttons(name,fn) {
  document.querySelectorAll("[data-"+name+"]").forEach(b=>b.addEventListener("click",()=>fn(b.dataset[name])));
}

// All x and y positions have the same scale. Marker radii are deliberately legible.
const origin=[179,193];
const scale=()=>state.target==="Bi209"?24.7:27;
function drawGeometry() {
  const info=target(), r=R(), s=Number(get("gap").value), phi=Number(get("phi").value);
  const p=position(info.A,r,s,phi);
  const g=get("drawing"), [ox,oy]=origin;
  const map=([x,y])=>[ox+x*scale(),oy-y*scale()];
  const [ax,ay]=map(p.alpha), [tx,ty]=map(p.triton), [hx,hy]=map(p.heavy);
  const lx=ox+scale()*r, cr=info.C*scale();
  g.replaceChildren();
  dot(g,ox,oy,cr,"nucleus");
  dot(g,ox,oy,cr-7,"surface-line");
  label(g,ox-68,oy-30,targetNames[state.target],"target-title");
  label(g,ox-68,oy-4,"原靶核","small-label");
  line(g,ox,oy,lx,oy,"axis-line");
  line(g,ox,oy,ox,35,"guide");
  line(g,lx,oy,lx,35,"guide");
  line(g,ox,37,lx,37,"r-line");
  for (const x of [ox,lx]) line(g,x,29,x,45,"r-line tick");
  label(g,(ox+lx)/2,26,"R = "+fm(r),"r-text");
  label(g,lx+10,55,"⁷Li 质心","li-name","start");
  line(g,hx,hy,ax,ay,"d-line");
  // Keep the whole label on a parallel, on the side opposite t, even at short D.
  const angle=Math.atan2(ay-hy,ax-hx)*180/Math.PI;
  const distanceLabel=svg(g,"g",{transform:"translate("+hx+" "+hy+") rotate("+angle+")"});
  label(distanceLabel,Math.max(109,p.D*scale()*.47),-34,"D = "+fm(p.D),"d-text");
  dot(g,ox,oy,5,"old-dot");
  line(g,ox-3,oy+5,ox-42,oy+62,"stem");
  label(g,ox-44,oy+84,"旧靶心","small-label");
  line(g,hx,hy+5,ox+38,oy+108,"stem after");
  dot(g,hx,hy,4.4,"new-dot");
  label(g,ox+40,oy+132,"重核新质心","small-label after");
  line(g,tx,ty,ax,ay,"link-line");
  dot(g,lx,oy,5.6,"li-dot");
  dot(g,tx,ty,18,"t-body");
  label(g,tx,ty+7,"t","t-text");
  const handle=svg(g,"g",{"data-grab":"alpha"});
  dot(handle,ax,ay,25,"alpha-halo");
  dot(handle,ax,ay,20,"alpha-body");
  label(handle,ax,ay+7,"α","alpha-text");
  dot(handle,ax,ay,28,"handle");
  set("s-value",fm(s,1)); set("phi-value",phi+"°"); press("phi",phi);
  set("distance",sign(p.d)+" fm");
  set("subtraction",fm(p.D,3)+" − "+fm(r,3));
  set("x-length",fm(p.x)); set("y-length",fm(p.y)); set("shift",fm(p.shift,3));
  const condition=phi===0?"t 正对靶核。轻端向外移 "+fm(3*s/7)+"，重核质心向 α 移 "+fm(p.shift)+"，两者相减。":
    phi===180?"把方向翻过来，α 现在更靠近靶核。":phi===90?"此时两个团簇横放，必须比较两条线段的实际长度。":"斜放时，轻端向外的投影只是变化的一部分。";
  const result=Math.abs(p.d)<.005?"两段距离几乎相等。":("两端间距"+(p.d>0?"增大":"缩短")+"约 "+fm(Math.abs(p.d))+"。");
  set("position-note",condition+result+" 这是重新计算质心的结果，不需要 α 在这一瞬间跳到别处。");
  set("scene-description",targetNames[state.target]+"，R "+fm(r)+"，s "+fm(s,1)+"，φ "+phi+" 度。"+condition+result);
}
let pointer=null;
const scene=get("geometry-svg");
function drag(e) {
  if (e.pointerId!==pointer) return;
  const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(scene.getScreenCTM().inverse());
  const a=dragConfiguration((p.x-origin[0])/scale(),(origin[1]-p.y)/scale(),R());
  get("gap").value=a.s; get("phi").value=a.phi;
  drawGeometry();
}
scene.addEventListener("pointerdown",e=>{
  if (!e.target.closest("[data-grab]") || e.button!==0 || pointer!==null) return;
  pointer=e.pointerId;
  scene.setPointerCapture(pointer);
  scene.classList.add("is-dragging");
});
scene.addEventListener("pointermove",drag);
for (const type of ["lostpointercapture","pointerup","pointercancel"]) scene.addEventListener(type,e=>{
  if (pointer===e.pointerId) { pointer=null; scene.classList.remove("is-dragging"); }
});


function graph(id,title,xmin,xmax,ymin,ymax,xticks,yticks,xtitle,ytitle) {
  const chart=get(id), w=Math.max(268,Math.round(chart.getBoundingClientRect().width));
  const h=id==="s-chart"?272:257;
  const left=36, right=w-16, top=35, bottom=h-53;
  chart.setAttribute("viewBox","0 0 "+w+" "+h);
  chart.replaceChildren();
  svg(chart,"title",{},title);
  const x=v=>left+(v-xmin)/(xmax-xmin)*(right-left);
  const y=v=>bottom-(v-ymin)/(ymax-ymin)*(bottom-top);
  for(const v of yticks) {
    line(chart,left,y(v),right,y(v),"grid");
    label(chart,left-7,y(v)+4,v,"tick-label","end");
  }
  line(chart,left,bottom,right,bottom,"chart-axis");
  for(const v of xticks) {
    line(chart,x(v),bottom,x(v),bottom+5,"chart-axis");
    label(chart,x(v),bottom+21,v,"tick-label");
  }
  label(chart,2,16,ytitle,"axis-title","start");
  label(chart,(left+right)/2,h-4,xtitle,"axis-title");
  return {x,y,chart,w};
}
function massPlot(id,values,other,interval,start,end) {
  const spatial=id==="s-chart";
  const ymax=Math.ceil(Math.max(...values,...other)*100/5+.02)*5;
  const xTicks=spatial?[0,2,4,6,8,10,12,14]:[13,15,17,19,21,23,25,26];
  if (!spatial&&get(id).getBoundingClientRect().width<380) xTicks.splice(6,1);
  const dy=ymax>25?10:5;
  const ticks=Array.from({length:Math.floor(ymax/dy)+1},(_,i)=>i*dy);
  const {x,y,chart}=graph(id,spatial?"团簇间距分布":"⁹⁶Mo 激发能分布",start,end,0,ymax,xTicks,ticks,
    spatial?"团簇间距 s / fm":"激发能 E* / MeV","每 "+interval+" "+(spatial?"fm":"MeV")+" 的占比 / %");
  const width=x(start+interval)-x(start);
  for(let i=0;i<values.length;i++) {
    const left=start+i*interval;
    const bar=svg(chart,"rect",{x:x(left)+1,y:y(100*values[i]),width:Math.max(width-2,.1),
      height:y(0)-y(100*values[i]),class:"mass-bar",rx:1});
    svg(bar,"title",{},left+"–"+(left+interval)+(spatial?" fm":" MeV")+"　"+percent(values[i],2));
  }
  const points=other.map((v,i)=>[x(start+(i+.5)*interval),y(100*v)]);
  path(chart,points,spatial?"comparison-line":"data-line");
  points.forEach(([cx,cy],i)=>{
    const node=dot(chart,cx,cy,spatial?2.6:3.4,spatial?"reference-dot":"data-dot");
    svg(node,"title",{},(spatial?"对照":"论文读图")+"　"+percent(other[i],2));
  });
}
function distributions() {
  const info=target(), groups=current().methods, key=state.mode;
  const [name,control,why]=schemes[key];
  const a=groups[key], b=groups[control], diff=a.mean_d-b.mean_d;
  set("fixed-R",targetNames[state.target]+" · R = "+fm(R()));
  press("mode",key);
  document.querySelectorAll("[data-mode]").forEach(b=>{
    b.querySelector("strong").textContent=sign(groups[b.dataset.mode].mean_d,3);
  });
  set("method-explain",why);
  set("legend-s-current",name);
  set("legend-s-other",schemes[control][0]);
  massPlot("s-chart",a.s_mass.slice(0,-1),b.s_mass.slice(0,-1),.5,0,14);
  set("s-caption","每根柱子是一段间距内的占比。两组都按全部间距归一。图外 s ≥ 14 fm 的占比分别为 "+
    percent(a.s_mass.at(-1),3)+" 和 "+percent(b.s_mass.at(-1),3)+"。");
  set("avg-s",fm(a.mean_s)); set("s-tail",percent(a.remote,2)); set("y-out",percent(a.y_outside_R,2));
  const notes={
    random:"未挑选时，氚朝近侧和远侧的机会各占一半。平均 d 可以略小于零，因为还要计入靶端质心的移动。",
    point:"优先挑出氚靠近靶面的构型后，氚朝近侧的占比从 50% 升到 "+percent(a.near)+"。与不挑选相比，平均 d 增加 "+fm(diff)+"。",
    finite:"氚有大小时，较短的间距也有机会参与。s ≥ 7 fm 的占比从 "+percent(b.remote)+" 降到 "+percent(a.remote)+"，平均 d 从 "+fm(b.mean_d)+" 降到 "+fm(a.mean_d)+"。",
    finite_out:"两条曲线几乎重合。在加入这项条件前，就已经有 "+percent(b.y_outside_R,2)+" 的 α 比锂核质心更远。附加权重使平均 d 改变 "+sign(diff,6)+" fm。这只能说明本次空间筛选的影响很小。"
  };
  set("population-note",notes[key]);
  set("surface-values","当前 C = "+fm(info.C,3)+"，a = "+fm(info.a,3)+"。");
  set("sensitivity-note","另一项检查更重要。只看氚中心时，若把表面权重从 W 换成 W²，平均 d 从 "+
    fm(groups.point.mean_d)+" 变为 "+fm(groups.point2.mean_d)+"。换成 W² 会更偏向靶面，现有质心推导无法指定哪种权重正确。");
}

function risePlot(calc,data) {
  const {x,y,chart,w}=graph("rise-chart","三个实验室角度的激发能重心",30,75,16,23,
    angles,[16,18,20,22],"α 实验室出射角 / °","激发能重心 / MeV");
  for(const [values,cls] of [[data,"data"],[calc,"model"]]) {
    const points=angles.map(a=>[x(a),y(values[a].mean)]);
    path(chart,points,cls+"-line");
    for(const [i,a] of angles.entries()) {
      const [cx,cy]=points[i], v=values[a].mean;
      const high=calc[a].mean>=data[a].mean;
      const dy=(cls==="model")===high?-11:19;
      if(cls==="data") dot(chart,cx,cy,4.3,"data-dot");
      else svg(chart,"rect",{x:cx-4,y:cy-4,width:8,height:8,class:"model-dot"});
      const offset=w<365&&a===35?-7:w<365&&a===45?8:0;
      label(chart,cx+offset,cy+dy,fmt(v),cls+"-value");
    }
  }
}
function row(parent,values) {
  const tr=dom("tr","");
  values.forEach((value,i)=>{
    const el=dom(i?"td":"th",value);
    if (!i) el.scope="row";
    tr.append(el);
  });
  parent.append(tr);
}
const modelSummary={
  orbit:"原经验模型同时给距离和动量设了宽度。这里拿它作参照，保留之前在铋靶上确定的参数。",
  random:"去掉对方向的筛选后，35° 和 45° 的谱偏向低能。直接使用孤立锂核的构型分布会遗漏反应的选择作用。",
  point:"只看氚中心时，45° 的重心比较接近读图值。换到 70°，模型仍偏高。单个角度吻合还不能判定模型可靠。",
  finite:"和只看氚中心相比，35° 和 45° 的重心偏差变大，70° 的偏差变小。氚的大小主要影响整体位置，没能解释随角度变化的幅度。",
  finite_out:"再给 α 加外侧权重，重心变化小到在图上难以区分。这里检验的是瞬间几何，飞行途中的吸收没有包含在内。",
  finite_equalT:"关闭出口动量展宽后，重心随角度的变化减小，但谱变得太窄。只比较重心会漏掉这个问题。",
  finite_axis:"保留两端的距离变化，强制出口连线与入口同向。这样做不能消除模型和读图之间的角度差异。"
};
function spectra() {
  const key=get("spectral-mode").value, a=state.angle;
  const data=study.spectra.figure, calc=study.spectra[key], ref=study.spectra.finite;
  press("angle",a);
  risePlot(calc,data);
  massPlot("spectrum",calc[a].mass,data[a].mass,1,13,26);
  set("rise-note","从 35° 到 70°，模型重心升高 "+fmt(rise(calc))+" MeV，论文读图升高 "+fmt(rise(data))+" MeV。");
  set("shape-note",a+"° 的谱宽　模型 "+fmt(calc[a].sd)+" MeV，论文读图 "+fmt(data[a].sd)+" MeV。");
  set("spectral-note",modelSummary[key]);
  const gate=ref[a].selection;
  set("gate-note","以有限尺寸方案为例，落入 "+a+"° ± 2° 的模型事件中，中间 80% 的入口距离在 "+
    fmt(gate.R10)+"–"+fm(gate.R90)+" 之间。同一个探测角会选到许多不同的构型。");
  set("table-mode","当前模型采用“"+get("spectral-mode").selectedOptions[0].textContent+"”。");
  const table=get("numbers");
  table.replaceChildren();
  for(const a of angles) row(table,[a+"°",fmt(data[a].mean),fmt(calc[a].mean),fmt(data[a].sd),fmt(calc[a].sd)]);
}


function notes() {
  const ref=study.spectra.finite, p=study.parameters;
  for(const win of study.windows.filter(v=>v.model==="finite")) {
    const exp=study.windows.find(v=>v.model==="figure" && v.lo===win.lo && v.hi===win.hi);
    row(get("windows"),[win.lo+"–"+win.hi,fmt(exp.rise),fmt(win.rise),
       fmt(Math.min(...win.replay))+"–"+fmt(Math.max(...win.replay))]);
  }
  for(const a of angles) {
    const g=ref[a].selection;
    row(get("selection-table"),[a+"°",fmt(g.mean_R),fmt(g.R10)+"–"+fmt(g.R90),fmt(g.actual_d)]);
  }
  const terms=contributions(ref);
  set("accounting","从 35° 组到 70° 组，入射库仑项贡献 "+sign(terms.entry,3)+" MeV，出射库仑项贡献 "+
    sign(terms.exit,3)+" MeV，局域动能差贡献 "+sign(terms.extra,3)+" MeV。相加约 "+fmt(terms.mean)+" MeV。");
  set("params","主计算每组 "+p.n/10000+" 万个 Halton 抽样点，跳过前 "+p.skip+" 个。r₀ = "+p.r0+
    " fm，入口 a = "+p.a+" fm，κ = "+fmt(p.kappa,4)+" fm⁻¹。铌靶质心系能量 "+fmt(p.ecm)+
    " MeV，Qgg = "+fmt(p.qgg,4)+" MeV。出口相对动量的标准差为 "+p.sdP+" MeV/c。t 和 α 的电荷均方根半径分别取 "+
    p.T_rms+" 和 "+p.alpha_rms+" fm。三维高斯的单轴标准差取各自半径除以 √3。");
  set("version","研究版本 "+study.version+" · 分析指纹 "+study.analysis.slice(0,12)+
    " · 汇总指纹 "+stamp.slice(0,12)+" · 站点数据快照 b5b67a5。生成脚本为 scripts/research/build.mjs。");
}
function changeTarget(key) {
  state.target=key;
  press("target",key);
  const radius=get("radius");
  radius.replaceChildren(...target().points.map(({R},i)=>new Option(fm(R, R%1===0?1:2),String(i))));
  radius.value="1";
  drawGeometry(); distributions();
}
buttons("target",v=>{ if(state.target!==v) changeTarget(v); });
buttons("mode",v=>{state.mode=v;distributions();});
buttons("angle",v=>{state.angle=Number(v);spectra();});
buttons("phi",v=>{get("phi").value=v;drawGeometry();});
get("radius").addEventListener("change",()=>{drawGeometry();distributions();});
for(const id of ["gap","phi"]) get(id).addEventListener("input",drawGeometry);
get("spectral-mode").addEventListener("change",spectra);
get("reset").addEventListener("click",()=>{
  get("phi").value="0";get("gap").value="5";
  state.mode="finite";changeTarget("Nb93");
});
notes(); changeTarget(state.target); spectra();
const widths=new WeakMap();
const observer=new ResizeObserver(entries=>{
  let shape=false,space=false;
  for(const e of entries) {
    const width=Math.round(e.contentRect.width);
    if (widths.get(e.target)===width) continue;
    widths.set(e.target,width);
    if (e.target.id==="s-chart") space=true;
    else shape=true;
  }
  if (space) distributions();
  if (shape) spectra();
});
for (const id of ["s-chart","rise-chart","spectrum"]) observer.observe(get(id));
