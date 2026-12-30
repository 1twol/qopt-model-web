import { record } from "./motion-data.js?v=research1-0";
import { angles, fmt } from "./motion-math.js?v=research1-0";

const sources = [
  ["figure", "论文读图", "observed"],
  ["old", "固定宽度", "baseline"],
  ["joint", "按构型配对", "paired"]
];
const metrics = {
  sd: { label: "谱宽", definition: "谱宽用标准差表示，数值越大，激发能越分散。", ticks: [1.8,2.1,2.4,2.7,3] },
  mean: { label: "谱重心", definition: "谱重心是平均激发能。看它从 35° 到 70° 上升了多少。", ticks: [17,18,19,20,21] }
};

export function comparison(measure) {
  const series = sources.map(([key,name,style]) => ({
    key, name, style, values: angles.map(a => record.traces[key][a][measure])
  }));
  const [reading,fixed,paired] = series;
  const absoluteError = line => line.values.reduce((acc,v,i) => acc + Math.abs(v-reading.values[i]),0)/angles.length;
  const rise = line => line.values.at(-1)-line.values[0];
  const before = absoluteError(fixed), after = absoluteError(paired);
  const detail = measure==="sd"
    ? "70° 变化最明显，35° 的固定宽度反而更接近实验。"
    : "论文读图上升 "+fmt(rise(reading))+" MeV，按构型配对上升 "+fmt(rise(paired))+" MeV。";
  return { ...metrics[measure], series, before, after, detail };
}

function shape(parent,tag,attributes,content) {
  const node = document.createElementNS("http://www.w3.org/2000/svg",tag);
  for(const [k,v] of Object.entries(attributes)) node.setAttribute(k,v);
  if(content!==undefined) node.textContent=content;
  parent.append(node);
  return node;
}

function draw(plot,item) {
  const w=Math.max(234,Math.round(plot.getBoundingClientRect().width)), h=w<390 ? 228 : 252;
  const left=43, right=w-54, top=29, bottom=h-49;
  const { ticks, series, label }=item;
  const x=a=>left+(a-angles[0])*(right-left)/(angles.at(-1)-angles[0]);
  const y=v=>bottom-(v-ticks[0])*(bottom-top)/(ticks.at(-1)-ticks[0]);
  plot.setAttribute("viewBox",[0,0,w,h].join(" "));
  plot.setAttribute("aria-label",label+"，单位 MeV。"+series.map(line=>
    line.name+" "+line.values.map((v,i)=>angles[i]+"° 为 "+fmt(v)).join("，")).join("。"));
  plot.replaceChildren();
  const text=(px,py,str,anchor="middle",cl="")=>shape(plot,"text",{
    x:px, y:py, "text-anchor":anchor, class:cl
  },str);
  text(0,14,label+" (MeV)","start");
  for(const t of ticks){
    shape(plot,"line",{x1:left-6,y1:y(t),x2:right+6,y2:y(t),class:"guide"});
    text(left-13,y(t)+4,fmt(t,ticks[0]===17 ? 0 : 1),"end");
  }
  for(const a of angles){
    shape(plot,"line",{x1:x(a),x2:x(a),y1:top,y2:bottom,class:"guide vertical"});
    text(x(a),bottom+19,a+"°");
  }
  text((left+right)/2,h-5,"α 出射角（实验室系）");
  for(const {style,values} of series){
    const group=shape(plot,"g",{class:style});
    const points=values.map((v,i)=>[x(angles[i]),y(v)]);
    if(style!=="observed")shape(group,"polyline",{points:points.map(p=>p.join(",")).join(" ")});
    for(const [cx,cy] of points){
      if(style==="baseline")shape(group,"rect",{x:cx-3.7,y:cy-3.7,width:7.4,height:7.4});
      else if(style==="paired")shape(group,"path",{d:"M"+cx+" "+(cy-5.3)+"l5.3 5.3 -5.3 5.3 -5.3 -5.3Z"});
      else shape(group,"circle",{cx,cy,r:4.6});
    }
    text(right+10,y(values.at(-1))+4,fmt(values.at(-1)),"start",style+" label-end");
  }
}

function init(){
  const plot=document.getElementById("comparison-plot");
  const buttons=document.querySelectorAll("[data-measure]");
  const output=document.getElementById("comparison-result");
  const body=document.getElementById("overview-values");
  for(const angle of angles){
    for(const [key,name] of sources){
      const tr=body.insertRow(), v=record.traces[key][angle];
      const head=document.createElement("th");
      head.scope="row";
      head.textContent=angle+"°";
      tr.append(head);
      for(const val of [name,fmt(v.sd,3),fmt(v.mean,3)])tr.insertCell().textContent=val;
    }
  }
  let active;
  function show(measure){
    active=comparison(measure);
    for(const b of buttons)b.setAttribute("aria-pressed",String(b.dataset.measure===measure));
    const description=document.createElement("span");
    description.textContent=active.definition;
    const headline=document.createElement("strong");
    const score=document.createElement("span");
    for(const [value,style] of [[active.before,"baseline"],[active.after,"paired"]]){
      const metric=document.createElement("b");
      metric.className=style;
      metric.textContent=fmt(value);
      if(score.childNodes.length)score.append(" → ");
      score.append(metric);
    }
    score.append(" MeV");
    headline.append("平均绝对误差",score);
    output.replaceChildren(description,headline,document.createTextNode(active.detail));
    draw(plot,active);
  }
  for(const b of buttons)b.addEventListener("click",()=>show(b.dataset.measure));
  show("sd");
  let lastWidth;
  new ResizeObserver(([entry])=>{
    if(entry.contentRect.width!==lastWidth){
      lastWidth=entry.contentRect.width;
      draw(plot,active);
    }
  }).observe(plot);
}

export function savedSection(hash){
  return ["#geometry","#selection","#spectra","#record"].includes(hash)
    ? "/research/geometry/"+hash : null;
}

if(typeof document!=="undefined"){
  // A saved fragment can be opened from an already loaded overview.
  const followBookmark=()=>{
    const target=savedSection(location.hash);
    if(target)location.replace(target);
    return Boolean(target);
  };
  if(!followBookmark()){
    init();
    window.addEventListener("hashchange",followBookmark);
    window.addEventListener("pageshow",e=>{ if(e.persisted)followBookmark(); });
  }
}
