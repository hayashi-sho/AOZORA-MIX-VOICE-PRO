(function(root){'use strict';
// Timestamps are monotonically increasing in the live session and file parser.
function bound(rows,t,upper=false){let l=0,r=rows.length;while(l<r){let m=(l+r)>>>1;if(rows[m].t<t||(upper&&rows[m].t===t))l=m+1;else r=m}return l}
function range(rows,start,end=Infinity){if(end<start)return [];return rows.slice(bound(rows,start),bound(rows,end,true))}
class GuardTotals{
 constructor(){this.reset()}
 reset(){this.rows=null;this.next=0;this.seconds={clear:0,mixed:0,uncertain:0,quiet:0,demo:0}}
 read(rows){if(this.rows!==rows||this.next>Math.max(0,rows.length-1)){this.reset();this.rows=rows}
  for(;this.next+1<rows.length;this.next++){let f=rows[this.next],dt=rows[this.next+1].t-f.t,state=f.guard?.state;if(Number.isFinite(dt)&&dt>0&&dt<=.25&&Object.prototype.hasOwnProperty.call(this.seconds,state))this.seconds[state]+=dt}
  let seconds={...this.seconds},active=seconds.clear+seconds.mixed+seconds.uncertain;return {seconds,active,clearRate:active?seconds.clear/active:null}
 }
}
const modes=['auto','smooth','eco'];
class Monitor{
 constructor(){this.reset()}
 reset(){this.analysis=null;this.gap=null;this.graph=null;this.frames=0;this.level=0;this.streak=0;this.recovery=0;this.lastGraph=-Infinity}
 mean(old,n){return old===null?n:old*.88+n*.12}
 sample(ms,gap){if(!Number.isFinite(ms)||ms<0)return;this.frames++;this.analysis=this.mean(this.analysis,ms);if(Number.isFinite(gap)&&gap>0)this.gap=this.mean(this.gap,gap);
  // Adapt chart refresh only. Never skip audio analysis or change its thresholds.
  const a=this.analysis,g=this.gap??0,d=this.graph??0;
  let desired=a>23||g>65||d>45?2:a>14||g>45||d>22?1:0;
  if(desired>this.level){this.recovery=0;if(++this.streak>=4){this.level=desired;this.streak=0}}
  else if(desired<this.level&&a<11&&g<40&&d<18){this.streak=0;if(++this.recovery>=30){this.level--;this.recovery=0}}
  else{this.streak=0;this.recovery=0}
 }
 graphCost(ms){if(Number.isFinite(ms)&&ms>=0)this.graph=this.mean(this.graph,ms)}
 interval(mode){return mode==='smooth'?120:mode==='eco'?1000:[240,600,1000][this.level]}
 due(t,mode){return t-this.lastGraph>=this.interval(mode)}
 rendered(t,ms){this.lastGraph=t;this.graphCost(ms)}
}
const api={range,GuardTotals,Monitor,modes};if(typeof module!=='undefined')module.exports=api;else root.PerfCore=api
})(globalThis);
