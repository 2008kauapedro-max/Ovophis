// simulação 2D simplificada (NÃO é teste dentro do jogo): posição, alcance, área, esquiva, poções e pet
import * as B from '../js/balance.js';
const GEO = { espada:{ anim:[.42,.42,.55], hit:[.2,.2,.2], range:[2.7,2.7,3] }, pesada:{ anim:[.5,.48,.52,.6,.78], hit:[.2,.19,.22,.3,.41], range:[3.1,3.1,3.1,3.1,3.6] },
  martelo:{ anim:[.62,.6,.95], hit:[.31,.25,.8], range:[3.2,3.2,4] }, arco:{ anim:[.5], hit:[.26], range:[30], shot:{ v:34, life:1 } },
  cajado:{ anim:[.42,.42,.55], hit:[.18,.18,.18], range:[15,15,15], shot:{ v:19, life:.85 } }, varinha:{ anim:[.42,.42,.55], hit:[.18,.18,.18], range:[15,15,15], shot:{ v:19, life:.85 } } };
let seed=1; export const srand=s=>seed=s; const rnd=()=>((seed=(seed*16807)%2147483647)/2147483647);
const KIND={comum:{sp:3.2,r:.6,range:1.8},elite:{sp:3.6,r:.9,range:2.2},chefe:{sp:2.6,r:1.8,range:3.0}};
export function fight({L,cat,group,h=null,petK=null,dodge=null,speed=1,dr=0,arena=14,C=null}){
  h=h||B.hero(L); const c={...B.CAT[cat],...GEO[cat]}, coef=C??c.C, K=B.K(B.E(L));
  const mons=[]; group.forEach(([t,n])=>{for(let i=0;i<n;i++){const base=B.monster(L,t),a=rnd()*6.283,d=9+rnd()*3;mons.push({...base,...KIND[t],max:base.hp,x:Math.cos(a)*d,z:Math.sin(a)*d,cd:rnd(),wind:0,stun:0,toPet:false});}});
  let pet=petK?B.pet(petK,L,B.dps(h,cat)):null, petHp=pet?pet.hpMax:0, petT=0, spT=3, healT=0, petDown=0;
  let x=0,z=0,hp=h.hp,cd=0,busy=0,i=0,t=0,pots=3,potT=0,taken=0; const q=[],shots=[], dt=.05, a_n={v:0};
  const isBig=group.some(g=>g[0]==='chefe'), dg=dodge??(isBig?.5:group.some(g=>g[0]==='elite')?.3:0);
  const hurt=(m,v,mult=1)=>{ if(m.hp<=0)return; m.hp-=v*mult*K/(K+m.df); };
  const roll=()=>(.9+.2*rnd())*(rnd()<h.crit?h.cm:1);
  while(t<400){
    t+=dt; cd-=dt; busy-=dt; potT-=dt;
    const live=mons.filter(m=>m.hp>0); if(!live.length) return {win:true,t,hp:Math.max(0,hp)/h.hp,taken:taken/h.hp};
    let tg=null,best=1e9; for(const m of live){const d=Math.hypot(m.x-x,m.z-z)-m.r; if(d<best){best=d;tg=m;}}
    const dx=tg.x-x,dz=tg.z-z,dl=Math.hypot(dx,dz)||1, rng=c.range[i%c.w.length]+dr;
    const mv=(busy>0?2.4:6.2)*(1+(pet?.move||0))*dt;
    if(c.shot){ if(best<6){ let ax=-dx/dl,az=-dz/dl; const rr=Math.hypot(x,z); if(rr>arena-3){ const tx=-z/rr,tz=x/rr,s=(ax*tx+az*tz)>=0?1:-1; ax=tx*s-x/rr*.35; az=tz*s-z/rr*.35; } const l=Math.hypot(ax,az)||1; x+=ax/l*mv; z+=az/l*mv; } else if(best>12){x+=dx/dl*mv;z+=dz/dl*mv;} }
    else if(best>rng-.3){ x+=dx/dl*mv; z+=dz/dl*mv; }
    const rr=Math.hypot(x,z); if(rr>arena){x*=arena/rr;z*=arena/rr;}
    if(cd<=0 && (c.shot? best<(cat==='arco'?28:14) : best<rng)){
      const k=i%c.w.length; q.push({t:t+c.hit[k]/1,k,face:Math.atan2(tg.x-x,tg.z-z),tg,v:h.atk*coef/speed*c.w[k]});
      cd=c.cyc[k]/speed/h.speed; busy=c.anim[k]/speed; i++;
    }
    for(let j=q.length-1;j>=0;j--){ const a=q[j]; if(t<a.t)continue; q.splice(j,1);
      if(c.shot){ const f=Math.atan2(a.tg.x-x,a.tg.z-z); const nq=++a_n.v; const half=(B.VOLLEY.arrows-1)/2, fan=(cat==='arco'&&nq%B.VOLLEY.every===0)?Array.from({length:B.VOLLEY.arrows},(_,i)=>(i-half)*B.VOLLEY.angle):[0]; const done=new Set(); for(const o of fan) shots.push({x,z,vx:Math.sin(f+o)*c.shot.v,vz:Math.cos(f+o)*c.shot.v,life:c.shot.life,v:a.v,big:a.k===2,hit:done,n:0}); }
      else for(const m of live){ const ex=m.x-x,ez=m.z-z,d=Math.hypot(ex,ez), around=(cat==='pesada'&&a.k===3)||(cat==='martelo'&&a.k!==1);
        const reach=c.range[a.k]+dr; if(d<reach+m.r && (around||d<1.2+m.r||Math.cos(Math.atan2(ex,ez)-a.face)>.2)) hurt(m,a.v*roll()); } }
    for(let j=shots.length-1;j>=0;j--){ const s=shots[j]; s.life-=dt; s.x+=s.vx*dt; s.z+=s.vz*dt;
      const m=live.find(m=>m.hp>0&&!s.hit.has(m)&&Math.hypot(m.x-s.x,m.z-s.z)<m.r+.6);
      if(m){ if(cat==='arco'){ hurt(m,s.v*roll(),B.PIERCE[s.n]); s.hit.add(m); if(m.t!=='chefe') m.slow=B.VOLLEY.slowTime; if(++s.n>=B.PIERCE.length) shots.splice(j,1); }          // proposta: flecha atravessa até 3
             else { hurt(m,s.v*roll()); const sp=B.SPLASH[cat], rad=s.big?sp.big:sp.r, frac=s.big?1:sp.f; for(const o of live) if(o!==m&&Math.hypot(o.x-s.x,o.z-s.z)<rad+o.r) hurt(o,s.v*roll(),frac); shots.splice(j,1); } }  // proposta: magia estoura
      else if(s.life<=0) shots.splice(j,1); }
    if(pet){ if(petDown>0){ petDown-=dt; if(petDown<=0) petHp=pet.hpMax*.6; }
      else { petT-=dt; spT-=dt; healT-=dt;
        if(petT<=0){ petT=pet.int; hurt(tg,pet.autoHit*(.9+.2*rnd())); }
        if(pet.dot) hurt(tg,pet.dotDps*dt);
        if(pet.sp&&spT<=0){ spT=pet.sp.cd; if(pet.sp.pierce) tg.hp-=pet.spHit; else if(pet.sp.aoe){ for(const o of live) if(Math.hypot(o.x-tg.x,o.z-tg.z)<pet.sp.aoe+o.r) hurt(o,pet.spHit); } else hurt(tg,pet.spHit); if(pet.sp.stun&&tg.t!=='chefe') tg.stun=pet.sp.stun; }
        if(pet.heal&&healT<=0){ healT=5; hp=Math.min(h.hp,hp+pet.heal*h.hp); } } }
    for(const m of live){ if(m.hp<=0)continue; m.slow-=dt; if(m.stun>0){m.stun-=dt;continue;}
      const ex=x-m.x,ez=z-m.z,d=Math.hypot(ex,ez)||1; m.cd-=dt*(1-(pet&&petDown<=0?pet.slow||0:0));
      if(m.t==='chefe'){ m.rcd=(m.rcd??3)-dt; if(m.rtele>0){ m.rtele-=dt; if(m.rtele<=0 && rnd()>=dg){ const v=m.dmg*B.BOSS_RANGED.mult*K/(K+h.df)*(c.shot?1:1-B.GUARD); hp-=v; taken+=v; } } else if(m.rcd<=0 && d>m.range+2){ m.rcd=B.BOSS_RANGED.cd; m.rtele=B.BOSS_RANGED.tele; } }
      if(m.wind>0){ m.wind-=dt; if(m.wind<=0){
          if(m.toPet){ petHp-=m.dmg*(.9+.2*rnd())*K/(K+pet.df); if(petHp<=0){petDown=20;} }
          else if(d<m.range+.7+m.r*.3 && rnd()>=dg){ const v=m.dmg*(.9+.2*rnd())*K/(K+h.df)*(c.shot?1:1-B.GUARD); hp-=v; taken+=v; } } continue; }
      if(d>m.range){ const run=d>6?Math.max(m.sp*1.5,4.6):m.sp; const sl=m.slow>0?1-B.VOLLEY.slow:1; m.x+=ex/d*run*sl*dt; m.z+=ez/d*run*sl*dt; }
      else if(m.cd<=0){ m.cd=1.7; m.wind=.5; m.toPet=!!(pet&&petDown<=0&&pet.taunt&&rnd()<pet.taunt); }
      for(const o of live){ if(o===m||o.hp<=0)continue; const sx=m.x-o.x,sz=m.z-o.z,sd=Math.hypot(sx,sz)||.01,min=m.r+o.r; if(sd<min){m.x+=sx/sd*(min-sd)*.5;m.z+=sz/sd*(min-sd)*.5;} }
    }
    if(pots&&potT<=0&&hp>0&&hp<.55*h.hp){ hp=Math.min(h.hp,hp+.35*h.hp); pots--; potT=14; }
    if(hp<=0) return {win:false,t,hp:0,taken:taken/h.hp};
  }
  return {win:false,t,hp:hp/h.hp,taken:taken/h.hp};
}
export function sim(o,n=200){ srand(12345); let w=0,t=0,hp=0,tk=0,tw=0; for(let k=0;k<n;k++){const r=fight(o); if(r.win){w++;t+=r.t;hp+=r.hp;} tk+=r.taken;} return {win:w/n,t:w?t/w:NaN,hp:w?hp/w:0,taken:tk/n}; }
export const SC={'1 chefe':[['chefe',1]],'2 elites':[['elite',2]],'6 comuns':[['comum',6]],'1 comum':[['comum',1]]};
