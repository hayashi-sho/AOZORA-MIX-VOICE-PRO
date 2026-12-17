(function(root){'use strict';
// Pure, synchronous acoustic measurements; same formulas and thresholds as v33.
const node=typeof module!=='undefined',V=node?require('./engine.js'):root.Vocal,S=node?require('./spectrum.js'):root.Spectrum,G=node?require('./mix-guard.js'):root.MixGuard,A=node?require('./vowel-lab.js'):root.VowelLab;
function valid(raw){return !!raw&&raw.f>=65&&raw.f<=1150&&raw.p>=.72&&raw.rms>=-50&&raw.clip<.015}
function measure(src,sr,demo,policy,raw=undefined){
 if(raw===undefined)raw=src?V.frame(src,sr):null;
 const q=src?S.measure(src,sr,raw?.f):null;
 const guard=demo?{state:'demo',reason:'人工音源',blocked:false}:G.inspect(raw,q,policy);
 const formants=src&&!guard.blocked&&valid(raw)?A.measure(src,sr,raw):null;
 return {raw,q,guard,formants};
}
const api={measure,valid};if(node)module.exports=api;else root.AudioAnalysis=api;
})(globalThis);
