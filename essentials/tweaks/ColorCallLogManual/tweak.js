(function(){
 "use strict";
 // The manual utility needs writable settings. Reject an unsupported host
 // before registering callbacks or touching any settings.
 if(typeof pref!=="function"||typeof setPref!=="function"||
    typeof onPrefs!=="function"||typeof onSwitch!=="function"||typeof log!=="function"){
  throw new Error("Color Call Log Manual requires the Jinsb app settings runtime.");
 }
 const symbols={Missed:"🔴",Outgoing:"🟢",Incoming:"🔵"};
 const MAX=500, PAGE=25, BUDGET=100000;
 let enabled=true,busy=false;
 const str=v=>typeof v==="string"?v:"";
 const has=v=>Object.prototype.hasOwnProperty.call(symbols,v);
 const write=(k,v)=>{if(pref(k)!==v)setPref(k,v);};
 const valid=e=>e&&typeof e.contact==="string"&&e.contact.length>0&&e.contact.length<=100&&has(e.direction)&&typeof e.date==="string";
 const integer=(v,min,max)=>Number.isInteger(Number(v))&&Number(v)>=min&&Number(v)<=max?Number(v):min;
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
  write("preview",rows.map(({entry:e},i)=>String(i+1)+". "+symbols[e.direction]+" "+e.contact.replace(/\s+/g," ")+" — "+e.direction+" — "+e.date).join("\n")||"No call records");
  write("status",status+" | "+entries.length+" saved; page "+n+"/"+Math.max(1,Math.ceil(matches.length/PAGE)));
 }
 function update(init){
  if(!enabled||busy)return;
  busy=true;
  try{
   const action=init?"Idle":str(pref("action"));
   if(action==="Clear all"){
    if(pref("confirmClear")===true){save([]);write("contact","");write("confirmClear",false);write("page",1);render([],"Cleared");}
    else write("status","Enable Confirm Clear all and choose Clear all again");
    return;
   }
   let entries=read(),status="Ready";
   if(action==="Add"){
    const contact=str(pref("contact")).trim(),direction=str(pref("direction"));
    if(!contact||contact.length>100||!has(direction))status="Enter a label up to 100 characters";
    else{
     entries.unshift({contact,direction,date:new Date().toISOString().slice(0,16).replace("T"," ")+" UTC"});
     while(entries.length>MAX||JSON.stringify(entries).length>BUDGET)entries.pop();
     save(entries);write("contact","");write("page",1);status="Added manually";
    }
   }else if(action==="Delete selected"){
    const row=page(entries).rows[integer(pref("selected"),1,PAGE)-1];
    if(row){entries.splice(row.index,1);save(entries);status="Deleted";}else status="No record selected";
   }
   render(entries,status);
  }catch(_){write("status","Unable to read history. Existing data preserved; confirmed Clear all can reset it.");}
  finally{try{write("action","Idle");}finally{busy=false;}}
 }
 update(true);onPrefs(()=>update(false));onSwitch(on=>{enabled=!!on;if(enabled)update(true);});
 log("Color Call Log Manual ready. No system calls read or modified.");
})();
