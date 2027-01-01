import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const pkg=JSON.parse(fs.readFileSync(new URL('./package.json',import.meta.url),'utf8'));
const prefs=Object.fromEntries(pkg.prefs.filter(p=>p.key).map(p=>[p.key,p.default]));
let update,toggle;const logs=[];
vm.runInNewContext(fs.readFileSync(new URL('./tweak.js',import.meta.url),'utf8'),{pref:k=>prefs[k],setPref:(k,v)=>{prefs[k]=v;update?.();},onPrefs:f=>update=f,onSwitch:f=>toggle=f,log:s=>logs.push(s)});
const put=(k,v)=>{prefs[k]=v;update();};
const add=(contact,direction)=>{put('contact',contact);put('direction',direction);put('action','Add');};
add('First','Missed');add('Second','Outgoing');add('Third','Incoming');
assert.match(prefs.preview,/🔴 First/);assert.match(prefs.preview,/🟢 Second/);assert.match(prefs.preview,/🔵 Third/);
put('filter','Missed');assert.ok(!prefs.preview.includes('Second'));
put('action','Delete selected');assert.equal(JSON.parse(prefs.historyJSON).length,2);
put('action','Clear all');assert.equal(JSON.parse(prefs.historyJSON).length,2);
put('confirmClear',true);put('action','Clear all');assert.equal(JSON.parse(prefs.historyJSON).length,0);
add('Private contact','Incoming');assert.ok(!logs.join(' ').includes('Private contact'));
toggle(false);add('Disabled','Incoming');assert.equal(JSON.parse(prefs.historyJSON).length,1);
toggle(true);assert.equal(JSON.parse(prefs.historyJSON).length,1);
put('historyJSON','bad');add('test','Missed');assert.equal(prefs.historyJSON,'bad');
// Unsupported host must fail before registering listeners or touching settings.
const script=fs.readFileSync(new URL('./tweak.js',import.meta.url),'utf8');
let touched=0;
assert.throws(()=>vm.runInNewContext(script,{
  pref:()=>{touched++;},onPrefs:()=>{touched++;},onSwitch:()=>{touched++;},log:()=>{touched++;}
}),/requires the Jinsb app settings runtime/);
assert.equal(touched,0);
// Existing history survives initialization; stale pages are clamped.
const stored=[{contact:'Demo',direction:'Outgoing',date:'2027-01-01 00:00 UTC'}];
const state={...Object.fromEntries(pkg.prefs.filter(p=>p.key).map(p=>[p.key,p.default])),historyJSON:JSON.stringify(stored),page:20};
vm.runInNewContext(script,{pref:k=>state[k],setPref:(k,v)=>{state[k]=v;},onPrefs:()=>{},onSwitch:()=>{},log:()=>{}});
assert.equal(state.historyJSON,JSON.stringify(stored));
assert.equal(state.page,1);
assert.match(state.preview,/🟢 Demo/);
console.log('16 mock-host assertions passed; no device testing.');
