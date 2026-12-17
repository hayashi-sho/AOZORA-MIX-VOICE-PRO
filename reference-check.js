(function(root){'use strict';
const V=typeof module!=='undefined'?require('./engine'):root.Vocal,Q=typeof module!=='undefined'?require('./precision'):root.Precision,F=Number.isFinite,vs=['a','i','u','e','o'];
const fail=reason=>({pos:null,kind:'unknown',reason});
const valid=x=>!!x&&[x.f,x.h12,x.high,x.rms,x.period,x.dev].every(F)&&x.f>=65&&x.f<=1150&&x.rms>=-45&&x.rms<=0&&x.period>=.82&&x.period<=1&&x.dev>=0&&x.dev<=.45&&Math.abs(x.h12)<=80&&Math.abs(x.high)<=80;
const dist=(a,b)=>Math.hypot((a.h12-b.h12)/6,(a.high-b.high)/6);
function takes(p){return p?.schema===5&&vs.includes(p.vowel)&&Array.isArray(p.takes)&&p.takes.length<=3&&p.takes.every(valid)?p.takes:[]}
function signature(data,sr){let h=2166136261;for(let i=0;i<data.length;i++){let n=Math.round(data[i]*32767);h=Math.imul(h^(n&65535),16777619)}return sr+':'+data.length+':'+(h>>>0).toString(16)}
function collect(p,s,vowel){if(!vs.includes(vowel)||!valid(s))throw Error('基準の入力品質不足');let prev=takes(p);if(prev.length&&(p.vowel!==vowel||prev.some(x=>Math.abs(V.midi(x.f)-V.midi(s.f))>.5)))throw Error('同じ母音・音程（±50 cent以内）で再登録してください');if(typeof s.signature==='string'&&prev.some(x=>x.signature===s.signature))throw Error('同一音源は繰り返し登録できません。別の録音を使用してください');let a=[...prev,{f:s.f,h12:s.h12,high:s.high,rms:s.rms,period:s.period,dev:s.dev,...(typeof s.signature==='string'?{signature:s.signature}:{})}].slice(-3);let profile=Object.fromEntries(['f','h12','high','rms','period','dev'].map(k=>[k,V.median(a.map(x=>x[k]))]));return {...profile,schema:5,vowel,takes:a}}
function audit(pair){let a=pair?.chest,b=pair?.head,aa=takes(a),bb=takes(b);let out={ok:false,chest:aa.length,head:bb.length};const no=reason=>({...out,reason});if(!a||!b||a.vowel!==b.vowel||!vs.includes(a.vowel))return no('同じ母音の地声・裏声を登録');const signatures=[...aa,...bb].map(x=>x.signature).filter(x=>typeof x==='string');if(new Set(signatures).size!==signatures.length)return no('同一音源の重複登録');if(aa.length<2||bb.length<2)return no('地声・裏声をそれぞれ別の録音で2回以上登録');let all=[...aa,...bb],ms=all.map(x=>V.midi(x.f));if(Math.max(...ms)-Math.min(...ms)>.5)return no('基準音程の差が50 centを超えています');let levels=all.map(x=>x.rms);if(Math.max(...levels)-Math.min(...levels)>8)return no('基準音量差が8 dBを超えています');let spread=g=>Math.max(...g.flatMap(x=>g.map(y=>dist(x,y))));let sa=spread(aa),sb=spread(bb);if(sa>.65||sb>.65)return no('同じ発声の倍音差が大きい');let sep=Math.min(...aa.flatMap(x=>bb.map(y=>dist(x,y))));if(sep<1.5||sep<2*Math.max(sa,sb)+.5)return no('地声・裏声の音響差が不足');return {...out,ok:true,reason:'繰り返し比較条件を満たしています',vowel:a.vowel,m:V.median(ms),separation:sep,spread:Math.max(sa,sb),aa,bb}}
function compile(cal,bank){let seen=new Set(),rows=[];for(let pair of [cal,...(Array.isArray(bank)?bank.slice(0,75):[])]){let r=audit(pair);if(!r.ok)continue;let k=JSON.stringify([r.vowel,r.aa,r.bb]);if(seen.has(k))continue;seen.add(k);rows.push(r)}return rows}
function assess(f,rows,context){if(!f?.valid||![f.m,f.h12,f.high,f.p,f.rms,f.clip,f.residual].every(F)||f.p<.82||f.p>1||f.rms< -45||f.rms>0||f.clip<0||f.clip>=.01||f.residual>.32||f.residual<0)return fail('入力品質不足');if(!vs.includes(context)&&context!=='explore')return fail('母音条件未指定');let near=(Array.isArray(rows)?rows:[]).filter(r=>(context==='explore'||context===r.vowel)&&Math.abs(r.m-f.m)<=.5);if(!near.length)return fail('近い音程の再現性確認済み基準なし（各2回登録）');const highNote=f.m>=V.midi(500);
if(highNote&&(f.p<.90||f.residual>.12))return fail('高音の周期性または倍音の明瞭さが不足');
let worstOff=0,variation=0,detune=0;
let found=[];for(let r of near){
 variation=Math.max(variation,r.spread/r.separation);
 detune=Math.max(detune,Math.abs(r.m-f.m));let ps=[],all=[...r.aa,...r.bb],lo=Math.min(...all.map(x=>x.rms)),hi=Math.max(...all.map(x=>x.rms));if(f.rms<lo-6||f.rms>hi+6)return fail('基準音量との差が大きい');for(let a of r.aa)for(let b of r.bb){let dx=(b.h12-a.h12)/6,dy=(b.high-a.high)/6,x=(f.h12-a.h12)/6,y=(f.high-a.high)/6,n=dx*dx+dy*dy,p=(x*dx+y*dy)/n,off=Math.hypot(x-p*dx,y-p*dy);worstOff=Math.max(worstOff,off);if(p<-.25||p>1.25||off>.75)return fail('基準の音響範囲外');ps.push(V.clamp(p,0,1))}found.push({v:r.vowel,ps})}if(context==='explore'&&new Set(found.map(r=>r.v)).size<2)return fail('探索には確認済みの異なる母音が2種以上必要');let ps=found.flatMap(r=>r.ps),lo=Math.min(...ps),hi=Math.max(...ps);if(hi-lo>.2||Q.band(lo)!==Q.band(hi))return fail('基準の組合せで比較区分が不一致');// Conservative comparison margins. These are heuristics, not calibrated probabilities.
const pos=V.median(ps),width=hi-lo
const edge=Math.min(...[.2,.4,.6,.8].map(x=>Math.min(Math.abs(lo-x),Math.abs(hi-x))))
const margin=.01+Math.min(.035,variation*.12)+(highNote ? .015 : 0)
const base={low:lo,high:hi,n:found.length,pairs:ps.length,scope:context+'|'+near.map(r=>rows.indexOf(r)).join(','),highNote}
if(edge<margin)return {...base,...fail('区分の境界に近いため保留'),bridge:true}
if(highNote&&(detune>.35||worstOff>.5||width>.13))return fail('高音の基準との差が大きいため保留')
const firm=context!=='explore'&&width<=.09&&worstOff<=.35&&detune<=.25&&f.p>=.93&&f.residual<=.09&&edge>=margin+.02&&variation<=.18
const evidence=firm?'一致度 高':'一致度 参考'
return {...base,pos,kind:Q.band(pos),evidence,reason:evidence+' ｜ '+found.length+'組・'+ps.length+'通りの位置 '+Math.round(lo*100)+'〜'+Math.round(hi*100)+'（確率ではありません）'}
}
// Use only sustained runs from the same reference set. Compare the last stable
// frame before a change with the first stable frame after it, never across input loss.
function changes(frames){
 const events=[]
 let run=null,prior=null,prev=null
 for(const f of frames){
  if(!f?.valid||!F(f.t)||!F(f.m)||f.guard?.state!=='clear'||!f.scope||f.scope.startsWith('explore|')){
   run=prior=prev=null;continue
  }
  if(prev&&(f.t<=prev.t||f.t-prev.t>.065||prev.scope!==f.scope||Math.abs(f.m-prev.m)>.45))run=prior=null
  prev=f
  if(!F(f.pos)){
   if(!f.bridge&&!f.warming){run=prior=null;continue}
   run=null;continue
  }
  if(!run||run.kind!==f.kind)run={kind:f.kind,start:f.t,first:f}
  if(f.t-run.start<.18)continue
  if(prior&&prior.kind!==run.kind&&run.start-prior.t<=.35&&Math.abs(prior.m-run.first.m)<=.35){
   events.push({from:prior.kind,to:run.kind,start:prior.t,end:run.start,m:run.first.m})
  }
  prior=f
 }
 return events
}
const api={valid,takes,signature,collect,audit,compile,assess,changes};if(typeof module!=='undefined')module.exports=api;else root.ReferenceCheck=api;
})(globalThis);
