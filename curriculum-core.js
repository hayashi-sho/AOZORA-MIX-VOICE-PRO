(function(root){'use strict';const req=typeof module!=='undefined',A=req?require('./assessment-core'):root.Assessment,AU=req?require('./auto-core'):root.AutoCoach,D=req?require('./diagnosis-core'):root.Diagnosis;
const types=['foundation','rhythm','expression'],labels={foundation:'基礎・音程・持続音',rhythm:'発声と休符',expression:'抑揚の切替',rest:'休息',done:'本日の課題完了',resume:'進行中の自動コース',conflict:'別条件のコース確認',pending:'未確定結果の確認',ready:'発声感覚の確認'};
const same=(a,b)=>a&&a.low===b.low&&a.high===b.high&&a.vowel===b.vowel;
function shift(d,n){let t=new Date(d+'T12:00:00');t.setDate(t.getDate()+n);return AU.day(t);}
function plan(s,logs={},now=new Date(),ready=''){A.task(s.low,s.high,s.vowel);const today=AU.day(now),auto=AU.clean(logs.auto)||{current:null,history:[]},cs=[auto.current,...auto.history].filter(Boolean),as=A.clean(logs.assessment),dx=D.clean(logs.diagnosis),date=x=>AU.day(new Date(x.date)),past=x=>date(x)<=today;
const entries=[...as.filter(x=>x.comfort==='easy'&&x.rows).map(x=>({x,kind:'foundation'})),...cs.filter(x=>x.stage==='done').map(x=>({x,kind:'foundation'})),...dx.filter(x=>x.comfort==='easy').map(x=>({x,kind:x.kind}))].filter(e=>same(e.x,s)&&past(e.x));
const metrics=D.diagnose(s,as.filter(past),{current:auto.current&&past(auto.current)?auto.current:null,history:auto.history.filter(past)},dx.filter(past),today).rows;
const groups=types.map(kind=>{let dates=[...new Set(entries.filter(e=>e.kind===kind).map(e=>date(e.x)))].sort().reverse();let ids=kind==='foundation'?['pitch','stability','high']:[kind];return {kind,label:labels[kind],days:dates.length,last:dates[0]||null,weak:metrics.some(m=>ids.includes(m.id)&&m.status==='review'),week:dates.filter(d=>d>=shift(today,-6)).length};});
function result(action,reason,preview=[]){return {today,action,label:labels[action],reason,groups,preview,completed:groups.filter(g=>g.last===today).map(g=>g.kind)};}
const safety=AU.blocked(AU.create(s.low,s.high,s.vowel,now),{assessment:[...as,...dx,...(Array.isArray(logs.mix)?logs.mix:[])],mastery:logs.mastery||[],daily:logs.daily||[],auto:cs},today);
if(safety||['stop','effort'].includes(ready))return result('rest','力み・違和感の申告、または対象音の注意記録があります。発声を中止し休息してください。');
if(logs.pending)return result('pending','別の練習に未確定の結果があります。保存または再試行の操作を先に行ってください。');
if(AU.task(auto.current)){if(!same(auto.current,s))return result('conflict','異なる音域・母音の自動コースが進行中です。上書きせず、既存コースを確認してください。');if(AU.blocked(auto.current,{assessment:[...as,...dx,...(Array.isArray(logs.mix)?logs.mix:[])],mastery:logs.mastery||[],daily:logs.daily||[],auto:cs},today))return result('rest','進行中の課題に注意記録があるため休息を優先します。');return result('resume','同じ条件の途中コースがあります。続きから再開できます。');}
// Forecast is only a rotation proposal; no fabricated future measurements.
let sim=groups.map(g=>({...g})),preview=[];function choose(d){let ranked=sim.slice().sort((a,b)=>{const score=g=>!g.last?100:g.last<=shift(d,-7)?80:g.weak?40:10;return score(b)-score(a)||String(a.last||'').localeCompare(String(b.last||''))||types.indexOf(a.kind)-types.indexOf(b.kind);});let g=ranked[0];return g;}
let completed=groups.some(g=>g.last===today)||(Array.isArray(logs.mix)&&logs.mix.some(x=>same(x,s)&&x.day===today&&x.comfort==='easy'&&x.result));let first=choose(today);for(let i=completed?1:0;i<7;i++){let d=shift(today,i); // Prevent a repeated task from monopolizing the rotation: prefer not yet scheduled in this cycle.
let candidates=sim.filter(g=>!preview.slice(-2).some(p=>p.kind===g.kind));let g=i===0?first:chooseFrom(candidates.length?candidates:sim,d);preview.push({date:d,kind:g.kind,label:g.label});g.last=d;}
function chooseFrom(list,d){return list.slice().sort((a,b)=>{let score=g=>!g.last?100:g.last<=shift(d,-7)?80:g.weak?40:10;return score(b)-score(a)||String(a.last||'').localeCompare(String(b.last||''))||types.indexOf(a.kind)-types.indexOf(b.kind);})[0];}
if(completed)return result('done','同じ条件で本日の測定記録があります。無理に追加練習せず、次回の候補を確認できます。',preview);
if(ready!=='easy')return result('ready','今日の声の状態を選択してください。準備ができるまで録音は開始しません。',preview);
return result(first.kind,!first.last?'未測定の技術を確認します。':first.last<=shift(today,-7)?'前回測定から7日以上経過したため再確認します。':first.weak?'過去の測定に復習候補があります。':'測定済み技術を順番に再確認します。',preview);}
const api={plan,labels,shift};if(req)module.exports=api;else root.Curriculum=api;})(globalThis);
