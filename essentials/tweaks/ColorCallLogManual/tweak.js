(function(){
 "use strict";
 // The manual utility needs writable settings. Reject an unsupported host
 // before registering callbacks or touching any settings.
 if(typeof pref!=="function"||typeof setPref!=="function"||
    typeof onPrefs!=="function"||typeof onSwitch!=="function"||typeof log!=="function"){
  throw new Error("Color Call Log Manual requires the Jinsb app settings runtime.");
 }
 const symbols={Missed:"🔴",Outgoing:"🟢",Incoming:"🔵"};
 const MAX=500, PAGE=25, BUDGET=100000, IMPORT_MAX=100;
 let enabled=true,busy=false;
 const str=v=>typeof v==="string"?v:"";
 const has=v=>Object.prototype.hasOwnProperty.call(symbols,v);
 const write=(k,v)=>{if(pref(k)!==v)setPref(k,v);};
 const valid=e=>e&&typeof e.contact==="string"&&e.contact.length>0&&e.contact.length<=100&&has(e.direction)&&typeof e.date==="string";
 const integer=(v,min,max,fallback=min)=>Number.isInteger(Number(v))&&Number(v)>=min&&Number(v)<=max?Number(v):fallback;
 const stamp=date=>date.toISOString().slice(0,16).replace("T"," ")+" UTC";
 // Only accept explicit timezone-bearing ISO dates, or our existing UTC format.
 function normalizeDate(value){
  if(typeof value!=="string")return null;
  const iso=value.replace(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}) UTC$/,"$1T$2:00Z");
  const match=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/.exec(iso);
  if(!match)return null;
  const [year,month,day,hour,minute,second]=match.slice(1,7).map(Number);
  const leap=year%4===0&&(year%100!==0||year%400===0);
  const days=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31];
  if(year<1900||year>9999||month<1||month>12||day<1||day>days[month-1]||hour>23||minute>59||(!Number.isNaN(second)&&second>59))return null;
  const date=new Date(iso);
  if(!Number.isFinite(date.getTime())||date.getUTCFullYear()<1900||date.getUTCFullYear()>9999)return null;
  return stamp(date);
 }
 const recordKey=e=>JSON.stringify([e.contact,e.direction,normalizeDate(e.date)||e.date]);
 function importRows(raw,entries){
  if(!raw||raw.length>BUDGET)return {status:"Enter JSON within the storage limit"};
  let input;
  try{input=JSON.parse(raw);}catch(_){return {status:"Invalid import JSON; no rows added"};}
  if(!Array.isArray(input)||input.length<1||input.length>IMPORT_MAX)return {status:"Import must contain 1–100 records"};
  const imported=[];
  for(let i=0;i<input.length;i++){
   const row=input[i],contact=row&&str(row.contact).trim(),date=row&&normalizeDate(row.date);
   if(!row||!contact||contact.length>100||!has(row.direction)||!date)
    return {status:"Invalid import row "+(i+1)+"; no rows added"};
   imported.push({contact,direction:row.direction,date});
  }
  const keys=new Set(entries.map(recordKey)),unique=[];
  for(const row of imported){
   const key=recordKey(row);
   if(!keys.has(key)){keys.add(key);unique.push(row);}
  }
  const next=[...unique,...entries].sort((a,b)=>a.date===b.date?0:a.date>b.date?-1:1);
  if(next.length>MAX||JSON.stringify(next).length>BUDGET)return {status:"Import would exceed capacity; no rows added"};
  return {entries:next,status:"Imported "+unique.length+"; skipped "+(imported.length-unique.length)+" duplicate(s)"};
 }
 function read(){
  const stored=pref("historyJSON");
  const raw=stored===undefined||stored===null?"[]":str(stored);
  if(raw.length>BUDGET)throw Error("storage limit");
  const data=JSON.parse(raw);
  if(!Array.isArray(data)||data.length>MAX||!data.every(valid))throw Error("invalid history");
  return data;
 }
 const save=entries=>write("historyJSON",JSON.stringify(entries));
 function page(entries){
  const filter=str(pref("filter"))||"All",requested=integer(pref("page"),1,20);
  const matches=entries.map((entry,index)=>({entry,index})).filter(x=>filter==="All"||x.entry.direction===filter);
  const n=Math.min(requested,Math.max(1,Math.ceil(matches.length/PAGE)));
  return {n,matches,rows:matches.slice((n-1)*PAGE,n*PAGE)};
 }
 function render(entries,status){
  const {n,matches,rows}=page(entries);
  if(Number(pref("page"))!==n)write("page",n);
  const row=integer(pref("selected"),1,PAGE,0);
  if(row===0||row>rows.length)write("selected",1);
  write("preview",rows.map(({entry:e},i)=>String(i+1)+". "+symbols[e.direction]+" "+e.contact.replace(/\s+/g," ")+" — "+e.direction+" — "+e.date).join("\n")||"No call records");
  write("status",status+" | "+entries.length+" saved; page "+n+"/"+Math.max(1,Math.ceil(matches.length/PAGE)));
 }
 function update(init){
  if(!enabled||busy)return;
  busy=true;
  try{
   const action=init?"Idle":str(pref("action"));
   if(action==="Clear all"){
    if(pref("confirmClear")===true){save([]);write("contact","");write("batch","");write("confirmClear",false);write("page",1);write("selected",1);render([],"Cleared");}
    else write("status","Enable Confirm Clear all and choose Clear all again");
    return;
   }
   let entries=read(),status="Ready";
   if(action==="Add"){
    const contact=str(pref("contact")).trim(),direction=str(pref("direction"));
    if(!contact||contact.length>100||!has(direction))status="Enter a label up to 100 characters";
    else{
     entries.unshift({contact,direction,date:stamp(new Date())});
     if(entries.length>MAX||JSON.stringify(entries).length>BUDGET){entries.shift();status="History full; delete a record first";}
     else{save(entries);write("contact","");write("page",1);write("selected",1);status="Added manually";}
    }
   }else if(action==="Import"){
    const result=importRows(str(pref("batch")),entries);status=result.status;
    if(result.entries){save(result.entries);entries=result.entries;write("batch","");write("page",1);write("selected",1);}
   }else if(action==="Delete selected"){
    const state=page(entries);
    const row=Number(pref("page"))===state.n?state.rows[integer(pref("selected"),1,PAGE,0)-1]:undefined;
    if(row){entries.splice(row.index,1);save(entries);status="Deleted";}else status="No record selected";
   }
   render(entries,status);
  }catch(_){write("status","Unable to read history. Existing data preserved; confirmed Clear all can reset it.");}
  finally{try{write("action","Idle");}finally{busy=false;}}
 }
 update(true);onPrefs(()=>update(false));onSwitch(on=>{enabled=!!on;if(enabled)update(true);});
 log("Color Call Log Manual ready. No system calls read or modified.");
})();
