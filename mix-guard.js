(function(root){'use strict';
const F=Number.isFinite;
// Conservative mixture screening, NOT source separation or singer identification.
function inspect(raw,spectrum,policy='strict'){
 const result=(state,reason,extra={})=>({state,reason,blocked:state==='mixed'||state==='uncertain'&&policy==='strict',...extra});
 if(!raw||!F(raw.rms)||raw.rms< -50)return result('quiet','無音・入力不足');
 if(raw.clip>=.015)return result('uncertain','音割れ');
 if(!spectrum||!F(raw.f)||raw.f<65||raw.f>1150)return result('uncertain','単一音程を検出できない');
 const residual=F(spectrum.residual)?spectrum.residual:null,peaks=spectrum.peaks||[],max=Math.max(0,...peaks.map(p=>p.power));
 const off=peaks.filter(p=>Math.abs(p.hz-Math.max(1,Math.round(p.hz/raw.f))*raw.f)>Math.max(1.25*spectrum.df,.018*p.hz));
 const strongest=max?Math.max(0,...off.map(p=>p.power))/max:null;const fundamental=max?Math.max(0,...peaks.filter(p=>Math.abs(p.hz-raw.f)<=Math.max(1.25*spectrum.df,.018*p.hz)).map(p=>p.power))/max:null;
 // Independent strong spectral peak; common harmonics cannot be distinguished.
 if((F(residual)&&residual>.32)||(F(strongest)&&strongest>=.25&&residual!==null&&residual>.10))return result('mixed','別の周波数成分が強い',{residual,strongest});
 if(F(fundamental)&&fundamental<.01&&raw.p<.98)return result('uncertain','基音が弱く音程の取り違えの可能性',{residual,strongest});
 if(raw.p<.82||residual===null)return result('uncertain',residual===null?'低音等で混入評価が困難':'周期性不足',{residual,strongest});
 if(residual>.16||(F(strongest)&&strongest>=.10&&residual>.055))return result('uncertain','非倍音成分・別音の可能性',{residual,strongest});
 return result('clear','顕著な混入指標なし（単独歌声の保証なし）',{residual,strongest});
}
function summarize(frames){const seconds={clear:0,mixed:0,uncertain:0,quiet:0,demo:0},segments=[];let run=null;for(let i=0;i<frames.length;i++){let f=frames[i],n=frames[i+1],dt=n?n.t-f.t:0;if(!F(dt)||dt<=0||dt>.25){run=null;continue}let state=f.guard?.state;if(!(state in seconds))continue;seconds[state]+=dt;if(state!=='mixed'&&state!=='uncertain'){run=null;continue}if(!run||run.state!==state||f.t-run.end>.08){run={start:f.t,end:f.t+dt,state,reason:f.guard.reason};segments.push(run)}else run.end=f.t+dt;}
 const active=seconds.clear+seconds.mixed+seconds.uncertain;return {seconds,active,clearRate:active?seconds.clear/active:null,segments:segments.filter(s=>s.end-s.start>=.12)};}
function nearest(frames,t){if(!frames.length||!F(t))return null;let l=0,r=frames.length-1;while(l<r){let m=(l+r)>>1;if(frames[m].t<t)l=m+1;else r=m;}return l&&Math.abs(frames[l-1].t-t)<Math.abs(frames[l].t-t)?frames[l-1]:frames[l];}
const api={inspect,summarize,nearest};if(typeof module!=='undefined')module.exports=api;else root.MixGuard=api;
})(globalThis);
