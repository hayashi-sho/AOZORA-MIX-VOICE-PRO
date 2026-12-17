(function(root){'use strict';
const F=Number.isFinite;
const info={idle:['測定待ち','録音を始めるとガイドが表示されます。'],rest:['休符・切り替え','次の目標音を待ちましょう。'],quiet:['入力待ち','自然な声で発声。マイクを近づけすぎず、静かな場所で。'],clip:['音割れを検出','マイクとの距離を少し広げ、楽な声量で再測定。'],mixed:['別音混入の疑い','伴奏を小さくするか、イヤホンで聴いて再測定。'],uncertain:['音程の検出が不明瞭','短い単音を楽な声で試す。発声方法の判定は保留。'],high:['目標より高め','お手本を聴き直し、力まず少し低めに合わせる。'],low:['目標より低め','お手本を聴き直し、無理のない高さで合わせる。'],match:['目標音に合っています','楽に出せる声を維持。無理に声量を上げない。'],free:['自由歌唱を観察中','曲の正解音程は未設定。音域や声の変化を確認しましょう。'],checking:['確認中…','一瞬の変化では助言を出しません。']};
function classify(f,goal,t){if(goal&&(goal.m===null||!F(goal.m)||t<goal.start+.15||t>goal.end-.08))return 'rest';if(!f)return 'quiet';if(F(f.clip)&&f.clip>=.015)return 'clip';if(f.guard?.state==='mixed')return 'mixed';if(f.guard?.state==='quiet'||(F(f.rms)&&f.rms< -50))return 'quiet';if(!f.valid||!F(f.m)||f.guard?.blocked||f.guard?.state==='uncertain'||!F(f.p)||f.p<.82)return 'uncertain';if(!goal)return 'free';let d=(f.m-goal.m)*100;return d>30?'high':d< -30?'low':'match';}
const issue=new Set(['clip','mixed','uncertain','high','low']);
class Tracker{constructor(){this.reset()}reset(){this.key='idle';this.since=0;this.last=null;this.events=[];this.active=null;this.times={};this.out='idle';}
close(){if(this.active){let e=this.active;if(e.end-e.start>=.55&&this.events.length<200)this.events.push(e);this.active=null;}}
push(f,goal,t){if(!F(t)||t<0)return this.result();let k=classify(f,goal,t),dt=this.last===null?0:t-this.last;let contiguous=dt>=0&&dt<=.35;if(!contiguous){this.close();this.key='idle';this.out='idle';}if(k!==this.key){this.close();this.key=k;this.since=t;this.out='checking';}else if(contiguous&&issue.has(k)&&this.active){this.active.end=t;}if(contiguous&&k===this.out&&dt>0)this.times[k]=(this.times[k]||0)+dt;this.last=t;let threshold=k==='clip'?0:k==='rest'||k==='quiet'||k==='free'?0:k==='match'?.35:.5;if(t-this.since+1e-8>=threshold){this.out=k;if(issue.has(k)&&!this.active)this.active={key:k,start:this.since,end:t};}return this.result();}
result(){return {key:this.out,title:info[this.out][0],text:info[this.out][1]};}
finish(){this.close();return this.events.slice().sort((a,b)=>b.end-b.start-(a.end-a.start)).slice(0,12);}}
const api={classify,Tracker,info};if(typeof module!=='undefined')module.exports=api;else root.RealtimeCoach=api;
})(globalThis);
