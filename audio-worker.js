'use strict';
// Dedicated same-origin worker. No network service, no storage, no DOM.
importScripts('./engine.js','./spectrum.js','./vowel-lab.js','./mix-guard.js','./audio-analysis.js');
const PROTOCOL=34;
self.onmessage=e=>{
 const j=e.data;if(j?.kind!=='analyze'||j.protocol!==PROTOCOL)return;
 try{
  const t=performance.now(),result=AudioAnalysis.measure(j.src,j.sr,j.demo,j.policy);
  self.postMessage({kind:'result',protocol:PROTOCOL,id:j.id,result,ms:performance.now()-t});
 }catch(err){self.postMessage({kind:'error',protocol:PROTOCOL,id:j.id});}
};
