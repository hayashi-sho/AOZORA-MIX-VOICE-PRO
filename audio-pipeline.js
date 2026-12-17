(function(root){'use strict';
const PROTOCOL=34,MAX_PENDING=8,TIMEOUT=500;
class Pipeline{
 constructor({workerFactory,measure,onResult,now=()=>performance.now(),schedule=(f,ms)=>setTimeout(f,ms),cancel=id=>clearTimeout(id)}){
  Object.assign(this,{workerFactory,measure,onResult,now,schedule,cancel});
  this.worker=null;this.pending=[];this.active=null;this.timer=null;this.seq=0;this.state='idle';this.reason='';this.total=0;this.committed=0;this.fallbacks=0;this.maxDepth=0;this.lastDelay=null;this.workerCount=0;
 }
 start(){
  this.close();this.seq=0;this.total=0;this.committed=0;this.fallbacks=0;this.maxDepth=0;this.lastDelay=null;this.workerCount=0;this.reason='';this.state='sync';
  try{
   let w=this.workerFactory?.();if(!w){this.reason='Worker非対応';return}
   this.worker=w;this.state='worker';
   w.onmessage=e=>{if(this.worker===w)this.receive(e.data)};
   w.onerror=e=>{if(this.worker===w){e?.preventDefault?.();this.fallback('Worker実行エラー')}};
   w.onmessageerror=()=>{if(this.worker===w)this.fallback('Worker通信エラー')};
  }catch{this.detach();this.state='sync';this.reason='Worker起動不可'}
 }
 get depth(){return this.pending.length+(this.active?1:0)}
 submit({src,sr,demo,policy,t,gap}){
  if(!['worker','sync'].includes(this.state))return;
  const j={id:++this.seq,src:src&&this.worker?new Float32Array(src):src,sr,demo,policy,t,gap,created:this.now()};this.total++;
  if(!this.worker){this.local(j);return}
  this.pending.push(j);this.maxDepth=Math.max(this.maxDepth,this.depth);
  if(this.depth>=MAX_PENDING){this.fallback('解析待機上限');return}
  this.pump();
 }
 pump(){
  if(!this.worker||this.active||!this.pending.length)return;
  const j=this.active=this.pending.shift(),w=this.worker;
  try{
   this.timer=this.schedule(()=>{if(this.worker===w&&this.active===j)this.fallback('応答タイムアウト')},TIMEOUT);
   // Structured clone keeps the original snapshot available for ordered recovery.
   w.postMessage({kind:'analyze',protocol:PROTOCOL,id:j.id,src:j.src,sr:j.sr,demo:j.demo,policy:j.policy});
  }catch{this.fallback('Worker送信エラー')}
 }
 receive(m){
  const j=this.active;if(!j)return;
  if(m?.protocol!==PROTOCOL||m.id!==j.id||m.kind!=='result'||!m.result?.guard||!Number.isFinite(m.ms)||m.ms<0){this.fallback('Worker応答異常');return}
  this.clearTimer();this.active=null;this.workerCount++;
  this.commit(j,m.result,m.ms,'worker');
  this.pump();
 }
 local(j){const start=this.now(),r=this.measure(j.src,j.sr,j.demo,j.policy);this.commit(j,r,this.now()-start,'sync')}
 commit(j,r,ms,backend){
  this.lastDelay=Math.max(0,this.now()-j.created);this.committed++;
  this.onResult(r,j,{ms,backend,delay:this.lastDelay});
 }
 clearTimer(){if(this.timer!==null){this.cancel(this.timer);this.timer=null}}
 detach(){this.clearTimer();const w=this.worker;this.worker=null;if(w){w.onmessage=w.onerror=w.onmessageerror=null;try{w.terminate()}catch{}}}
 take(){const jobs=this.active?[this.active,...this.pending]:this.pending.slice();this.active=null;this.pending=[];return jobs}
 fallback(reason){if(!this.worker)return;const jobs=this.take();this.detach();this.state='sync';this.reason=reason;this.fallbacks++;for(let j of jobs)this.local(j)}
 // Stop completes the bounded remainder exactly once before final session reports.
 drain(){const jobs=this.take();this.detach();const previous=this.state;this.state='closed';for(let j of jobs)this.local(j);return previous}
 close(){this.detach();this.active=null;this.pending=[];this.state='idle'}
}
const api={Pipeline,PROTOCOL,MAX_PENDING,TIMEOUT};if(typeof module!=='undefined')module.exports=api;else root.AudioPipeline=api;
})(globalThis);
