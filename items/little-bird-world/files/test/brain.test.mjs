import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createState,restore,step,interact,ACTIONS} from '../dist/brain.js';
test('a whole simulated day stays bounded, visits places and remembers outcomes',()=>{
 const s=createState();for(let i=0;i<3600;i++)step(s,1,()=>.5);
 assert.equal(s.elapsed,3600);assert.ok(Object.keys(s.visits).length>=4);assert.ok(s.memories.length>10);assert.ok(s.memories.length<=80);
 for(const n of Object.values(s.needs))assert.ok(Number.isFinite(n)&&n>=0&&n<=1);
 assert.ok(Object.hasOwn(ACTIONS,s.action));assert.deepEqual(restore(JSON.stringify(s)),s);
});
test('gifts are real objects, get used and produce memories',()=>{
 const s=createState();interact(s,'pebble');assert.equal(s.items.pebbles,1);
 for(let i=0;i<300;i++)step(s,1,()=>.5);
 assert.equal(s.items.pebbles,0);assert.equal(s.projects,1);assert.ok(s.memories.some(m=>m.text.includes('arrangement number 1')));
});
test('pause stops every part of the simulation and clock',()=>{const s=createState();s.paused=true;const before=structuredClone(s);step(s,100);assert.deepEqual(s,before);});
test('restore rejects malformed, unsupported or impossible state',()=>{assert.throws(()=>restore('{}'));const s=createState();s.needs.energy=NaN;assert.throws(()=>restore(JSON.stringify(s)));s.needs.energy=1;s.action='delete-everything';assert.throws(()=>restore(JSON.stringify(s)));});
test('negative or non-finite time cannot corrupt state',()=>{const s=createState();step(s,NaN);step(s,-10);assert.equal(s.elapsed,0);});
test('visitor items are capped and sleep still wins when exhausted',()=>{const s=createState();for(let i=0;i<20;i++)interact(s,'seeds');assert.equal(s.items.seeds,5);s.needs.energy=.01;step(s,1,()=>.5);assert.equal(s.action,'sleep');});
