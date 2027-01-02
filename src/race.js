import {contact} from './contact.js';
export class Race {
 constructor(curve,motorway=false,pace=1){this.motorway=motorway;this.pace=pace;this.path=curve;this.L=curve.getLength();this.points=curve.getSpacedPoints(800);this.reset()}
 reset(){this.civil=this.motorway?Array.from({length:12},(_,i)=>({kind:i%3,length:[4,4.8,6][i%3],lane:[-6,0,6][i%3],d:(i+.5)*this.L/12,v:[18,15,13][i%3]})):[];this.time=-3;this.distance=0;this.index=0;this.finish=null;this.place=8;this.lane=0;this.bots=[-4,0,4,-4,0,4,-2].map((lane,i)=>({lane,d:8+i*6,v:0,target:lane}))}
 pose(d,lane){const u=((d/this.L)%1+1)%1,p=this.path.getPointAt(u),t=this.path.getTangentAt(u);p.x+=lane*t.z;p.z-=lane*t.x;p.y=this.path.elevated?p.y+.04:.04;return {p,a:Math.atan2(t.x,t.z)}}
 step(dt,car){
  if(this.finish!==null)return;
  this.time+=dt;if(this.time<0)return;
  // Unwrapped nearest sample prevents a shortcut or reversing over the line from awarding a lap.
  let nearest=Infinity,next=this.index;
  for(let i=this.index-6;i<=this.index+6;i++){const r=this.points[(i%800+800)%800].distanceToSquared(car.pos);if(r<nearest){nearest=r;next=i}}
  this.index=next;const {p,a}=this.pose(next*this.L/800,0),dx=car.pos.x-p.x,dz=car.pos.z-p.z;
  this.distance=next*this.L/800+dx*Math.sin(a)+dz*Math.cos(a);this.lane=dx*Math.cos(a)-dz*Math.sin(a);
  // Only the physical guard rail stops a car, and it never takes speed away: the nose is guided along it.
  const rail=8.7; // car flank meets the visible barrier at about 9.6 m
  if(Math.abs(this.lane)>rail){
   const side=Math.sign(this.lane),adjust=side*rail-this.lane;car.pos.x+=adjust*Math.cos(a);car.pos.z-=adjust*Math.sin(a);this.lane=side*rail;
   const h=car.heading??a,vx=car.localV.x,vy=car.localV.y||0,wx=vx*Math.sin(h)-vy*Math.cos(h),wz=vx*Math.cos(h)+vy*Math.sin(h);
   if((wx*Math.cos(a)-wz*Math.sin(a))*side>0){
    const along=Math.cos(h-a)>=0?a:a+Math.PI;
    car.heading=h+Math.atan2(Math.sin(along-h),Math.cos(along-h))*Math.min(1,dt*10);
    car.localV.y*=Math.exp(-10*dt);car.yawRate*=Math.exp(-6*dt);
   }
  }
  for(const o of this.civil){o.v+=([18,15,13][o.kind]-o.v)*dt*.5;o.d+=o.v*dt}
  const angle=(car.heading??a)-a,player={d:this.distance,lane:this.lane,v:car.localV.x*Math.cos(angle)-(car.localV.y||0)*Math.sin(angle)};
  const field=[...this.bots,...this.civil,player];
  this.bots.forEach((b,i)=>{
   const gap=o=>((o.d-b.d+1.5*this.L)%this.L+this.L)%this.L-.5*this.L;
   const traffic=field.filter(o=>o!==b&&gap(o)>0&&gap(o)<18&&Math.abs(o.lane-b.lane)<2.5);
   if(traffic.length&&Math.abs(b.target-b.lane)<.2){const free=[-6,-2,2,6].find(x=>Math.abs(x-b.lane)>3&&field.every(o=>o===b||Math.abs(gap(o))>20||Math.abs(o.lane-x)>3));if(free!=null)b.target=free}
   b.lane+=Math.sign(b.target-b.lane)*Math.min(dt*3,Math.abs(b.target-b.lane));
   const bend=Math.abs(Math.sin(this.pose(b.d+22,0).a-this.pose(b.d,0).a));
   // Rubber band keeps the pack around the player, so rivals stay on screen.
   const band=1+Math.max(-.22,Math.min(.7,(this.distance-b.d)/140));
   let goal=this.pace*((this.motorway?37:31)+i*1.1-15*bend)*band;for(const o of traffic)if(gap(o)<11)goal=Math.min(goal,Math.max(0,o.v-2));
   b.boost=bend<.05&&b.v>18&&((this.time+i*2.3)%11)<2.2;if(b.boost)goal*=1.14;
   b.v+=Math.max(-16*dt,Math.min(8*dt,goal-b.v));b.d+=b.v*dt;
  });
  {
   const initial=player.v;
   for(let i=0;i<field.length;i++)for(let j=i+1;j<field.length;j++)contact(field[i],field[j],this.L);
   const dd=player.d-this.distance,dl=player.lane-this.lane,dv=player.v-initial;
   car.pos.x+=dd*Math.sin(a)+dl*Math.cos(a);car.pos.z+=dd*Math.cos(a)-dl*Math.sin(a);
   car.localV.x+=dv*Math.cos(angle);car.localV.y-=dv*Math.sin(angle);
   this.distance=player.d;this.lane=player.lane;
  }
  this.place=1+this.bots.filter(b=>b.d>this.distance).length;
  if(this.distance>=2*this.L)this.finish=this.time;
 }
}
