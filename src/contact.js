// Resolve overlaps along the shallowest track-space axis; wrap across the finish line.
export function contact(a,b,L){
 const gap=(a.d-b.d)-L*Math.round((a.d-b.d)/L),side=a.lane-b.lane;
 const depth=((a.length||4.8)+(b.length||4.8))/2-Math.abs(gap),width=2.15-Math.abs(side);
 if(depth<=0||width<=0)return false;
 if(width<depth){
  const shift=(Math.sign(side)||1)*width/2;
  a.lane=Math.max(-9.5,Math.min(9.5,a.lane+shift));b.lane=Math.max(-9.5,Math.min(9.5,b.lane-shift));
 }else{
  const dir=Math.sign(gap)||1;a.d+=dir*depth/2;b.d-=dir*depth/2;
  const closing=(b.v-a.v)*dir;
  if(closing>0){const impulse=.58*closing*dir;a.v+=impulse;b.v-=impulse}
 }return true;
}
