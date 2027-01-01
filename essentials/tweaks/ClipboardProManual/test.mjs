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
put('input','x'.repeat(1025));action('Save');assert.equal(entries().length,0);
put('input','ok');action('Save');assert.equal(entries().length,1);
action('Delete selected');assert.equal(entries().length,0);
const many=Array.from({length:500},(_,i)=>({text:'clip '+i,pinned:false}));put('historyJSON',JSON.stringify(many));
put('input','new');action('Save');assert.equal(entries().length,500);assert.equal(entries()[0].text,'new');
console.log('18 mock-host assertions passed; device testing pending.');
