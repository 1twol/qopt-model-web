export const bandNames = ["全部构型", "d < 0", "0–1 fm", "1–2 fm", "2–3 fm", "3–4 fm", "d ≥ 4 fm"];
export const fmt = (v,d=2) => Number(v).toFixed(d);
// The real, unpolarized state has a symmetric q distribution in each d bin.
export const varianceShare = (part,whole) => part.mass * (part.width / whole.width) ** 2;
export const pct = (v,d=1) => v>0 && 100*v<10**(-d) ? "<"+fmt(10**(-d),d)+"%" : fmt(100*v,d)+"%";
export const angles = [35,45,70];
export const models = {
  old:["固定宽度", "所有构型共用拟合得到的出口动量宽度 41.25 MeV/c。各组都沿同一规则选取圆周切线，便于单独比较动量的影响。"],
  joint:["保留配对", "按每个构型所在的圆周，抽取有正负号的动量 q。试取出口动量 p = p₀ + q，一次只抽一份动量。"],
  shuffle:["打乱配对", "把入口距离 R 相差不到 0.05 fm 的同组事件拿出来，随机交换 q。整批 q 的数值和每个事件的空间构型都保留。"],
  dwidth:["按 R 和 d 查表", "给定 R 和 d，直接算出 q 的条件方差并查表。忽略更细的形状，在 p₀ 附近用相同方差的高斯分布代替逐圈分解。"],
  constant_q:["统一新宽度", "把不同位置的 q 合在一起，得到约 88 MeV/c 的均方根。给所有位置使用这个新高斯宽度，检查单纯加宽的效果。"],
  spectator:["α 无额外冲量", "假设转移瞬间 α 保留已有动量。把入口整体运动中 α 分到的部分和内部运动投到圆周切线，检验另一种出射动量假设。"]
};
export const modes = {finite:"考虑氚的大小", point:"只看氚中心", finite2:"加强表面选择", random:"不作选择"};
export function totalVariation(a,b) {
  return a.reduce((s,v,i)=>s+Math.abs(v-b[i]),0)/2;
}
export function ring(angle) {
  const a = angle*Math.PI/180;
  const x = Math.cos(a), y = -Math.sin(a);
  const origin = [176,137];
  const point = [origin[0]+105*x,origin[1]+105*y];
  const tip = [point[0]+72*y,point[1]-72*x];
  return {origin,point,tip,unit:[x,y]};
}
export function interval(k,kind) {
  return kind==="q" ? (k===12?"≥ 240":(k*20)+"–"+((k+1)*20))+" MeV/c" : (k+13)+"–"+(k+14)+" MeV";
}
