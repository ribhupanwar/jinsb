import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const base=new URL('./',import.meta.url);
const pkg=JSON.parse(fs.readFileSync(new URL('package.json',base),'utf8'));
const prefs=Object.fromEntries(pkg.prefs.filter(p=>p.key).map(p=>[p.key,p.default]));
let callback,toggle;const logs=[];
vm.runInNewContext(fs.readFileSync(new URL('tweak.js',base),'utf8'),{
 pref:k=>prefs[k],setPref:(k,v)=>{prefs[k]=v;callback?.();},
 onPrefs:f=>callback=f,onSwitch:f=>toggle=f,log:s=>logs.push(s)
});
const put=(k,v)=>{prefs[k]=v;callback();};
const action=a=>put('action',a);
const entries=()=>JSON.parse(prefs.historyJSON);
put('input','alpha secret test');action('Save');assert.equal(entries().length,1);
put('input','beta');action('Save');assert.equal(entries().length,2);
put('input','beta');action('Save');assert.equal(entries().length,2);
action('Toggle pin');assert.equal(entries()[0].pinned,true);
put('query','alpha');action('Load selected');assert.equal(prefs.result,'alpha secret test');
assert.ok(!logs.join(' ').includes('alpha secret test'));
put('query','');action('Clear unpinned');assert.deepEqual(entries(),[{text:'beta',pinned:true}]);
action('Clear all');assert.equal(entries().length,1);
put('confirmClear',true);action('Clear all');assert.equal(entries().length,0);
put('historyJSON','bad');put('input','gamma');action('Save');assert.equal(prefs.historyJSON,'bad');
put('confirmClear',true);action('Clear all');assert.equal(entries().length,0);
toggle(false);put('input','disabled');action('Save');assert.equal(entries().length,0);
toggle(true);assert.equal(entries().length,0);
put('input','x'.repeat(4097));action('Save');assert.equal(entries().length,0);
put('input','ok');action('Save');assert.equal(entries().length,1);
action('Delete selected');assert.equal(entries().length,0);
const many=Array.from({length:500},(_,i)=>({text:'clip '+i,pinned:false}));put('historyJSON',JSON.stringify(many));
put('input','new');action('Save');assert.equal(entries().length,500);assert.equal(entries()[0].text,'new');


const script=fs.readFileSync(new URL('tweak.js',base),'utf8');
const defaults=()=>Object.fromEntries(pkg.prefs.filter(p=>p.key).map(p=>[p.key,p.default]));
let touched=0;
assert.throws(()=>vm.runInNewContext(script,{
 pref:()=>{touched++;},onPrefs:()=>{touched++;},onSwitch:()=>{touched++;},log:()=>{touched++;}
}),/requires the Jinsb app settings runtime/);
assert.equal(touched,0);
function host(initial={},failOnceKey){
 const state={...defaults(),...initial};let cb;
 vm.runInNewContext(script,{pref:k=>state[k],setPref:(k,v)=>{
  if(failOnceKey===k&&v==="Idle"){failOnceKey=undefined;throw Error("mock action write fault");}
  state[k]=v;cb?.();
 },onPrefs:f=>cb=f,onSwitch:()=>{},log:()=>{}});
 return {state,set:(k,v)=>{state[k]=v;cb();},batch:(values)=>{Object.assign(state,values);cb();}};
}
const missing=host({historyJSON:undefined});
assert.match(missing.state.status,/0 saved/);
missing.set('input','x'.repeat(4096));missing.set('action','Save');
assert.equal(JSON.parse(missing.state.historyJSON)[0].text.length,4096);
missing.set('action','Load selected');assert.equal(missing.state.result.length,4096);
missing.set('action','Clear copied preview');assert.equal(missing.state.result,'');
const old=[{text:'legacy clip',pinned:true}];
const stale=host({historyJSON:JSON.stringify(old),page:20,selected:25});
assert.equal(stale.state.historyJSON,JSON.stringify(old));assert.equal(stale.state.page,1);assert.equal(stale.state.selected,1);
stale.batch({page:20,selected:1,action:'Delete selected'});
assert.equal(stale.state.historyJSON,JSON.stringify(old));assert.match(stale.state.status,/No item/);
stale.set('input','legacy clip');stale.set('action','Save');
assert.equal(JSON.parse(stale.state.historyJSON)[0].pinned,true);
const pinnings=Array.from({length:500},(_,i)=>({text:'pin '+i,pinned:true}));
const full=host({historyJSON:JSON.stringify(pinnings)});
full.set('input','new');full.set('action','Save');
assert.equal(full.state.historyJSON,JSON.stringify(pinnings));assert.match(full.state.status,/full of pinned/);
const faulty=host({},'action');
faulty.set('input','first');
assert.throws(()=>faulty.set('action','Save'),/mock action write fault/);
faulty.state.action='Idle';faulty.set('input','next');faulty.set('action','Save');
assert.equal(JSON.parse(faulty.state.historyJSON).length,2);
console.log('Clipboard Pro Manual: all mock-host assertions passed; v1.1.0 device testing pending.');
