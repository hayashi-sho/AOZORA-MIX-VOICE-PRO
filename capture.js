(function(root){
'use strict'
class Capture {
 constructor(ctx,source,submit,now=()=>performance.now()){
  this.ctx=ctx;this.source=source;this.submit=submit;this.now=now
  this.node=null;this.reason='';this.seq=0;this.last=null;this.breaks=0;this.maxGap=0;this.started=false
 }
 async prepare(){
  if(!this.ctx.audioWorklet||!root.AudioWorkletNode){this.reason='非対応';return}
  let timer
  try{
   await Promise.race([this.ctx.audioWorklet.addModule('./capture-worklet.js'),new Promise((_,reject)=>{timer=setTimeout(reject,1500)})])
   if(this.closed)return
   const node=this.node=new root.AudioWorkletNode(this.ctx,'voice-capture-35',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1],channelCount:1,channelCountMode:'explicit'})
   node.port.onmessage=e=>{if(node===this.node&&this.started)this.receive(e.data)}
   node.port.onmessageerror=node.onprocessorerror=()=>{if(node===this.node)this.detach('取得エラー')}
  }catch{this.detach('起動不可')}finally{clearTimeout(timer)}
 }
 begin(start){
  this.started=true;this.start=start;this.arrival=start;this.origin=this.ctx.currentTime
  if(this.node)try{this.source.connect(this.node);this.node.connect(this.ctx.destination)}catch{this.detach('接続エラー')}
 }
 receive(m){
  const sr=this.ctx.sampleRate
  if(!Number.isSafeInteger(m?.seq)||!Number.isSafeInteger(m.end)||m.src?.length!==Math.round(sr*.064)){this.detach('データ異常');return}
  if(m.seq<=this.seq)return
  const t=m.end/sr-this.origin,now=this.now()
  if(!Number.isFinite(t)||t<0||Math.abs(t-(now-this.start)/1000)>.45){this.detach('取得時刻のずれ');return}
  const lost=m.lost||m.seq!==this.seq+1
  this.arrival=now;this.seq=m.seq
  this.accept(m.src,t,lost)
 }
 accept(src,t,lost=false){
  if(t>300||t<0||this.last!==null&&t<=this.last)return
  const gap=this.last===null?null:(t-this.last)*1000
  if(gap!==null)this.maxGap=Math.max(this.maxGap,gap)
  if(lost||gap>55){
   this.breaks++
   // An explicit invalid frame breaks sustained notes across a missing interval.
   if(this.last!==null)this.submit(null,(this.last+t)/2,null)
  }
  this.submit(src,t,gap);this.last=t
 }
 poll(now,an,buffer){
  if(!this.started)return
  if(this.node&&now-this.arrival>450)this.detach('入力応答待ち超過')
  if(this.node)return
  const t=(now-this.start)/1000
  if(this.last!==null&&t-this.last<.025)return
  an.getFloatTimeDomainData(buffer)
  this.accept(buffer.subarray(Math.max(0,buffer.length-Math.round(this.ctx.sampleRate*.064))),t)
 }
 detach(reason){
  if(reason)this.reason=reason
  const n=this.node;this.node=null
  if(n){n.onprocessorerror=n.port.onmessage=n.port.onmessageerror=null
   try{this.source.disconnect(n)}catch{}
   try{n.disconnect()}catch{}
   try{n.port.close()}catch{}
  }
 }
 close(){this.closed=true;this.started=false;this.detach()}
}
// Hold a single ambiguous octave jump for the tuner only. Preserve analysis records.
class Tuner {
 reset(){this.last=null;this.candidate=null}
 push(f){
  if(!f?.valid){this.reset();return f}
  const prev=this.last
  if(prev&&f.t-prev.t<.09&&Math.abs(Math.abs(f.m-prev.m)-12)<.65&&f.p<.94&&
    !(this.candidate&&Math.abs(this.candidate.m-f.m)<1)){
   this.candidate=f;return prev
  }
  this.last=f;this.candidate=null;return f
 }
}
const api={Capture,Tuner}
if(typeof module!=='undefined')module.exports=api;else root.Capture35=api
})(globalThis)
