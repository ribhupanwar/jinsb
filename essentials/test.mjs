import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
function run(name, prefs) {
  const logs=[]; let update, toggle;
  vm.runInNewContext(fs.readFileSync(new URL('./tweaks/'+name+'/tweak.js',import.meta.url),'utf8'), {
    pref:k=>prefs[k], log:s=>logs.push(s), onPrefs:f=>update=f, onSwitch:f=>toggle=f
  });
  return {logs,update:()=>update(),toggle:x=>toggle(x)};
}
const calcPrefs={first:10,second:2,operation:'Add'};
const c=run('QuickCalculator',calcPrefs);assert.equal(c.logs.at(-1),'Quick Calculator: 12');
for (const [operation,value] of [['Subtract',8],['Multiply',20],['Divide',5]]){calcPrefs.operation=operation;c.update();assert.equal(c.logs.at(-1),'Quick Calculator: '+value);}
calcPrefs.second=0;c.update();assert.match(c.logs.at(-1),/divide by zero/);
c.toggle(false);const count=c.logs.length;c.update();assert.equal(c.logs.length,count);c.toggle(true);assert.equal(c.logs.length,count+1);
const u=run('UnitConverter',{value:0,conversion:'C to F'});assert.equal(u.logs[0],'Unit Converter: 32 °F');
const km=run('UnitConverter',{value:10,conversion:'km to mi'});assert.equal(km.logs[0],'Unit Converter: 6.2137 mi');
const bad=run('UnitConverter',{value:-1,conversion:'mi to km'});assert.match(bad.logs[0],/nonnegative/);
const bill=run('TipSplitter',{bill:1000,tip:10,people:4});assert.equal(bill.logs[0],'Bill Splitter: total INR 1100.00, per person INR 275.00');
const invalid=run('TipSplitter',{bill:1000,tip:0,people:0});assert.match(invalid.logs[0],/invalid/);
console.log('All 12 assertions passed (mock Jinsb host; not device tested).');
