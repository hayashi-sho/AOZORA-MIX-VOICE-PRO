(function(root){'use strict';
const F=Number.isFinite, median=a=>{let s=a.filter(F).sort((x,y)=>x-y);return s.length?(s[(s.length-1)>>1]+s[s.length>>1])/2:null};
const usable=f=>!!f?.valid&&F(f.t)&&F(f.m)&&f.guard?.state==='clear'&&f.p>=.82;
// Review candidates only. Do not infer vocal-fold mechanism or diagnose a register break.
function analyze(frames,{practice='free',vowel='unknown',demo=false}={}){
 if(demo||practice!=='glide')return {status:'not-applicable',events:[],coverage:null,seconds:0};
 if(!Array.isArray(frames)||frames.length<12)return {status:'insufficient',events:[],coverage:null,seconds:0};
 let total=0,good=0,events=[];const explicit=['a','i','u','e','o'].includes(vowel);
 for(let i=1;i<frames.length;i++){let dt=frames[i].t-frames[i-1].t;if(F(dt)&&dt>0&&dt<=.12){total+=dt;if(usable(frames[i])&&usable(frames[i-1]))good+=dt}}
 const coverage=total?good/total:0;if(good<1||coverage<.55)return {status:'insufficient',events,coverage,seconds:good};
 function stable(a){return a.length>=3&&a.every(usable)&&a.at(-1).t-a[0].t>=.055&&a.every((f,i)=>!i||(f.t-a[i-1].t>0&&f.t-a[i-1].t<=.075))}
 function emit(e){let last=events.at(-1);if(last&&e.t-last.t<.45){if(e.type==='jump'&&last.type!=='jump')events[events.length-1]=e;return}events.push(e)}
 for(let i=4;i<frames.length-4;i++){
  let l=frames.slice(i-4,i),r=frames.slice(i,i+4),a=l.at(-1),b=r[0];if(!stable(l)||!stable(r)||b.t-a.t<=0||b.t-a.t>.075)continue;
  let lm=median(l.map(f=>f.m)),rm=median(r.map(f=>f.m)),jump=(b.m-a.m)*100,delta=(rm-lm)*100;
  let ls=Math.abs(l.at(-1).m-l[0].m),rs=Math.abs(r.at(-1).m-r[0].m);
  if(Math.abs(jump)>=150&&Math.abs(delta)>=170&&ls<.65&&rs<.65&&Math.sign(jump)===Math.sign(delta)){emit({t:b.t,type:'jump',from:lm,to:rm,delta,jump});continue}
  if(!explicit||Math.abs(delta)>65||Math.abs(jump)>70||!l.concat(r).every(f=>F(f.h12)&&F(f.rms)&&F(f.residual)&&f.residual<=.16))continue;
  let h=median(r.map(f=>f.h12))-median(l.map(f=>f.h12)),p=median(r.map(f=>f.p))-median(l.map(f=>f.p)),level=median(r.map(f=>f.rms))-median(l.map(f=>f.rms));
  if(Math.abs(h)>=8&&Math.abs(p)>=.10&&Math.abs(level)<=4&&ls<.5&&rs<.5)emit({t:b.t,type:'texture',from:lm,to:rm,delta,h,p});
 }
 // A brief loss of periodic signal between two clear runs, not silence at the ends.
 for(let i=4;i<frames.length-4;i++){if(usable(frames[i])||!usable(frames[i-1]))continue;let j=i;while(j<frames.length&&!usable(frames[j]))j++;let a=frames[i-1],b=frames[j];if(!b)break;let gap=b.t-a.t;if(gap>=.10&&gap<=.35&&stable(frames.slice(i-4,i))&&stable(frames.slice(j,j+4))&&Math.abs(b.m-a.m)<=3&&frames.slice(i,j).every((f,k,arr)=>f.guard?.state==='quiet'&&F(f.t)&&f.t-(k?arr[k-1].t:a.t)>0&&f.t-(k?arr[k-1].t:a.t)<=.075)){events.push({t:frames[i].t,type:'gap',from:a.m,to:b.m,gap});}i=j-1;}
 events.sort((a,b)=>a.t-b.t);return {status:'ok',events,coverage,seconds:good};
}
const api={analyze};if(typeof module!=='undefined')module.exports=api;else root.TransitionCore=api;
})(globalThis);
