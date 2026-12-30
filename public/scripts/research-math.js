// Frozen configurations. The production trajectory engine is deliberately not imported.
export function position(A, R, s, phi) {
  if (![A,R,s,phi].every(Number.isFinite) || A<=0 || R<=0 || s<0 || phi<0 || phi>180) {
    throw new RangeError("构型超出几何范围");
  }
  const radians = phi*Math.PI/180;
  const z = Math.cos(radians), u = Math.sin(radians);
  const alpha = [R+3*s*z/7,3*s*u/7];
  const triton = [R-4*s*z/7,-4*s*u/7];
  const heavy = triton.map(v=>3*v/(A+3));
  const D = Math.hypot(alpha[0]-heavy[0],alpha[1]-heavy[1]);
  return { alpha, triton, heavy, D, d:D-R, x:Math.hypot(...triton),
    y:Math.hypot(...alpha), shift:Math.hypot(...heavy) };
}

export function dragConfiguration(x, y, R) {
  const dx=x-R;
  const phi = Math.round(Math.atan2(Math.abs(y),dx)*180/Math.PI);
  const distance=Math.hypot(dx,y)*7/3;
  return {phi, s:Math.max(2.5,Math.min(9,Math.round(distance*10)/10))};
}

export const rise = angles => angles[70].mean-angles[35].mean;
export function contributions(angles) {
  return Object.fromEntries(["entry","exit","extra","mean"].map(k=>
    [k,angles[70].terms[k]-angles[35].terms[k]]));
}

export function decimal(value, digits=2, plus=false) {
  const n=Math.abs(value)<.5*10**(-digits)?0:value;
  return (n<0?"−":plus&&n>0?"+":"")+Math.abs(n).toFixed(digits);
}
