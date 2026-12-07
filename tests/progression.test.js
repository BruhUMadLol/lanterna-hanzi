import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildPath,day,finish,freshProgress,makeRun,markAnswer,reconcileDay,streakWeek} from '../src/progression.js';
const units=JSON.parse(fs.readFileSync('public/data/roadmap.json'));
const words=JSON.parse(fs.readFileSync('public/data/a1-lehrbuch.json'));
test('path covers each course word once and uses only introduced words in examples',()=>{
 const path=buildPath(units);
 assert.equal(path.length,12);
 const known=new Set(),ids=new Set();
 for(const unit of path){
   for(const lesson of unit.lessons){
     assert.ok(!ids.has(lesson.id));ids.add(lesson.id);
     if(lesson.kind==='words')for(const word of lesson.words){assert.ok(!known.has(word));known.add(word);}
     for(const example of lesson.examples??[])for(const word of example.tokens)assert.ok(known.has(word),word);
   }
 }
 assert.deepEqual([...known].sort(),words.map(w=>w.hanzi).sort());
});
test('failed exercises are retried and a first completion is awarded once',()=>{
 const p=freshProgress();
 p.run=makeRun('first','path',[{},{}]);
 markAnswer(p.run,false);assert.deepEqual(p.run.queue,[1,0]);
 assert.equal(finish(p,200),null);
 markAnswer(p.run,true);markAnswer(p.run,true);
 assert.deepEqual(finish(p,200),{xp:20,gems:15,daily:true});
 assert.equal(finish(p,200),null);
 p.run=makeRun('first','path',[]);
 assert.deepEqual(finish(p,200),{xp:10,gems:0,daily:false});
});
test('a freeze protects one missed local day and does not increase streak',()=>{
 const p=freshProgress();p.run=makeRun('first','path',[]);finish(p,200);
 p.freezes=1;reconcileDay(p,202);assert.equal(p.streak,1);assert.equal(p.freezes,0);
 reconcileDay(p,202);assert.equal(p.streak,1);
 p.run=makeRun('second','path',[]);finish(p,202);assert.equal(p.streak,2);
 reconcileDay(p,204);assert.equal(p.streak,0);
});

test('the weekly streak marks actual practice, records each day once and recovers the last day from old saves',()=>{
 const monday=day(new Date(2026,1,16));
 const progress=freshProgress();
 delete progress.activeDays;
 progress.last=progress.cursor=monday;
 progress.streak=1;
 progress.freezes=1;
 const practice=date=>{
   progress.run=makeRun('review','review',[]);
   finish(progress,date);
 };
 assert.deepEqual(streakWeek(progress,monday).map(entry=>entry.active),[true,false,false,false,false,false,false]);
 practice(monday+2);
 practice(monday+2);
 assert.deepEqual(progress.activeDays,[monday,monday+2]);
 const week=streakWeek(progress,monday+2);
 assert.deepEqual(week.map(entry=>entry.active),[true,false,true,false,false,false,false]);
 assert.equal(week[2].today,true);
 assert.equal(progress.streak,2);
 assert.deepEqual(streakWeek(progress,monday+7).map(entry=>entry.active),[false,false,false,false,false,false,false]);
});

test('memory writing inserts a guided pass when the old session has no trace proof', async()=>{
 const {makeRun,requireTracing,markAnswer}=await import('../src/progression.js');
 const run=makeRun('test','path',[{kind:'write',hanzi:'你好'}]);
 requireTracing(run);
 assert.equal(run.exercises[run.queue[0]].kind,'trace');
 markAnswer(run,true);
 requireTracing(run);
 assert.deepEqual(run.queue,[0]);
 assert.deepEqual(run.traced,['你好']);
});

test('lesson accuracy counts each missed exercise only once, including a corrected stroke',async()=>{
 const {lessonStats,countStrokeMistake}=await import('../src/progression.js');
 const run=makeRun('test','path',[{kind:'trace',hanzi:'你'},{kind:'meaning',hanzi:'好'}]);
 run.elapsedMs=8230;
 countStrokeMistake(run);countStrokeMistake(run);
 markAnswer(run,false,true);
 markAnswer(run,true);
 markAnswer(run,true);
 assert.deepEqual(lessonStats(run),{accuracy:50,elapsedMs:8230,total:2});
});
