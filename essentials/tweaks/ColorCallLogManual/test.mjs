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


put('confirmClear',true);put('action','Clear all');put('filter','All');
const source=[{contact:'Import A',direction:'Incoming',date:'2027-01-01T12:30:00+05:30'},
 {contact:'Import B',direction:'Outgoing',date:'2027-01-01T08:00:00Z'},
 {contact:'Import A',direction:'Incoming',date:'2027-01-01T07:00:00Z'}];
put('batch',JSON.stringify(source));put('action','Import');
let rows=JSON.parse(prefs.historyJSON);
assert.equal(rows.length,2);assert.equal(rows[0].contact,'Import B');
assert.equal(rows[1].date,'2027-01-01 07:00 UTC');assert.match(prefs.preview,/🔵 Import A/);
assert.match(prefs.status,/Imported 2; skipped 1/);assert.equal(prefs.batch,'');
put('batch',JSON.stringify(source));put('action','Import');assert.equal(JSON.parse(prefs.historyJSON).length,2);
assert.match(prefs.status,/Imported 0; skipped 3/);
const saved=prefs.historyJSON;
for(const badDate of ['2027-02-29T10:00Z','2027-04-31T10:00Z','2027-01-01T10:00','2027-01-01T25:00Z','2027-01-01T10:00+25:00']){
 put('batch',JSON.stringify([{contact:'New',direction:'Missed',date:'2027-01-01T10:00Z'},{contact:'Bad',direction:'Missed',date:badDate}]));
 put('action','Import');assert.equal(prefs.historyJSON,saved);assert.match(prefs.status,/Invalid import row 2/);
}
put('batch','not JSON');put('action','Import');assert.equal(prefs.historyJSON,saved);
put('batch',JSON.stringify(Array.from({length:101},()=>source[0])));put('action','Import');assert.match(prefs.status,/1–100/);
put('page',20);assert.equal(prefs.page,1);
put('selected',25);assert.equal(prefs.selected,1);
const full=Array.from({length:500},(_,i)=>({contact:'Call '+i,direction:'Incoming',date:'2027-01-01 00:00 UTC'}));
put('historyJSON',JSON.stringify(full));put('batch',JSON.stringify([source[0]]));put('action','Import');
assert.equal(prefs.historyJSON,JSON.stringify(full));assert.match(prefs.status,/exceed capacity/);
add('Keep old records','Missed');assert.equal(prefs.historyJSON,JSON.stringify(full));assert.match(prefs.status,/History full/);
console.log('Color Call Log Manual: all mock-host assertions passed; v1.1.0 device testing pending.');
