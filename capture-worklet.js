// Audio render clock. No microphone signal is copied to the output.
class VoiceCapture extends AudioWorkletProcessor {
 constructor(){
  super()
  this.size=Math.round(sampleRate*.064)
  this.ring=new Float32Array(this.size)
  this.seq=0
  this.expected=-1
  this.count=0
  this.next=this.size
  this.lost=false
 }
 process(inputs,outputs){
  for(const output of outputs)for(const ch of output)ch.fill(0)
  const x=inputs[0]?.[0]
  if(!x?.length)return true
  if(this.expected!==currentFrame){
   this.lost=this.seq>0
   this.count=0
   this.next=this.size
   this.step=0
  }
  this.expected=currentFrame+x.length
  for(let i=0;i<x.length;i++){
   this.ring[this.count%this.size]=x[i]
   if(++this.count!==this.next)continue
   const src=new Float32Array(this.size),start=this.count%this.size
   src.set(this.ring.subarray(start))
   src.set(this.ring.subarray(0,start),this.size-start)
   this.port.postMessage({src,seq:++this.seq,end:currentFrame+i+1,lost:this.lost},[src.buffer])
   this.lost=false
   this.next=this.size+Math.round(++this.step*sampleRate/30)
  }
  return true
 }
}
registerProcessor('voice-capture-35',VoiceCapture)
