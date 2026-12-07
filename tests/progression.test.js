import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildPath,finish,freshProgress,makeRun,markAnswer,reconcileDay} from '../src/progression.js';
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
