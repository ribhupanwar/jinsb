(function () {
  "use strict";
  // App-settings utility only. Never attempts to read the system clipboard.
  if(typeof pref!=="function"||typeof setPref!=="function"||
     typeof onPrefs!=="function"||typeof onSwitch!=="function"||typeof log!=="function"){
    throw new Error("Clipboard Pro Manual requires the Jinsb app settings runtime.");
  }
  const MAX_ENTRIES=500, MAX_ENTRY=4096, MAX_TOTAL=128000, PAGE_SIZE=25;
  let active=true, busy=false;
  const string=(v)=>typeof v==="string"?v:"";
  const write=(key,value)=>{if(pref(key)!==value)setPref(key,value);};
  const sizeOf=entries=>JSON.stringify(entries).length;
  const validEntry=e=>e && typeof e.text==="string" && e.text.length>0 &&
    e.text.length<=MAX_ENTRY && typeof e.pinned==="boolean";
  function read() {
    const stored=pref("historyJSON");
    const raw=stored===undefined||stored===null?"[]":string(stored);
    if(raw.length>MAX_TOTAL)throw Error("History is too large");
    const entries=JSON.parse(raw);
    if(!Array.isArray(entries)||entries.length>MAX_ENTRIES||!entries.every(validEntry))throw Error("Invalid history data");
    return entries;
  }
  function matches(entries) {
    const q=string(pref("query")).toLowerCase();
    return entries.map((entry,index)=>({entry,index}))
      .filter(x=>(!pref("onlyPinned")||x.entry.pinned)&&x.entry.text.toLowerCase().includes(q))
      .sort((a,b)=>Number(b.entry.pinned)-Number(a.entry.pinned)||a.index-b.index);
  }
  function integer(v,min,max,fallback) {
    const n=Number(v);return Number.isInteger(n)&&n>=min&&n<=max?n:fallback;
  }
  function pageItems(entries) {
    const found=matches(entries), requested=integer(pref("page"),1,20,1);
    const page=Math.min(requested,Math.max(1,Math.ceil(found.length/PAGE_SIZE)));
    return {found,page,items:found.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE)};
  }
  function selected(entries) {
    const row=integer(pref("selected"),1,PAGE_SIZE,0);
    const {page,items}=pageItems(entries);
    // Never apply a destructive row action against a silently remapped page.
    if(Number(pref("page"))!==page)return undefined;
    return items[row-1];
  }
  function show(entries,message) {
    const {found,page,items}=pageItems(entries);
    if(Number(pref("page"))!==page)write("page",page);
    const row=integer(pref("selected"),1,PAGE_SIZE,0);
    if(row>items.length||row===0)write("selected",1);
    const lines=items.map(({entry},i)=>String(i+1)+". "+(entry.pinned?"[Pinned] ":"")+entry.text.replace(/\s+/g," ").slice(0,60));
    write("preview",lines.join("\n")||"No matches on this page");
    write("status",message+" | "+entries.length+" saved; "+found.length+" matches; page "+page+"/"+Math.max(1,Math.ceil(found.length/PAGE_SIZE)));
  }
  function saveData(entries) {write("historyJSON",JSON.stringify(entries));}
  function update(forceIdle) {
    if(!active||busy)return;
    busy=true;
    try {
      const action=forceIdle?"Idle":string(pref("action"));
      // Clear only on explicit confirmation; can also recover invalid stored JSON.
      if(action==="Clear all"){
        if(pref("confirmClear")===true) {
          saveData([]);write("input","");write("result","");write("query","");write("preview","");write("confirmClear",false);
          write("page",1);write("selected",1);show([],"History cleared");
        }else write("status","Enable Confirm Clear all and choose Clear all again");
        return;
      }
      let entries=read(),message="Ready";
      if(action==="Save"){
        const text=string(pref("input"));
        if(!text.trim()||text.length>MAX_ENTRY)message="Enter 1–4096 characters";
        else {
          const old=entries.find(e=>e.text===text);
          const next=[{text,pinned:old?old.pinned:false},...entries.filter(e=>e.text!==text)];
          let possible=true,evicted=0;
          while(next.length>MAX_ENTRIES||sizeOf(next)>MAX_TOTAL){
            let index=-1;
            for(let i=next.length-1;i>0;i--)if(!next[i].pinned){index=i;break;}
            if(index<0){possible=false;break;}
            next.splice(index,1);evicted++;
          }
          if(possible){entries=next;saveData(entries);write("input","");write("page",1);write("selected",1);write("result","");message="Saved manually"+(evicted?"; removed "+evicted+" oldest unpinned":"");}
          else message="Storage is full of pinned clips; remove one first";
        }
      }else if(action==="Load selected"||action==="Toggle pin"||action==="Delete selected"){
        const item=selected(entries);
        if(!item)message="No item at selected row";
        else if(action==="Load selected"){write("result",item.entry.text);message="Loaded selected text; copy it manually";}
        else if(action==="Toggle pin"){
          const previous=item.entry.pinned;item.entry.pinned=!previous;
          if(sizeOf(entries)>MAX_TOTAL){item.entry.pinned=previous;message="Storage limit";}
          else{saveData(entries);message=item.entry.pinned?"Pinned":"Unpinned";}
        }else{entries.splice(item.index,1);saveData(entries);write("result","");message="Deleted";}
      }else if(action==="Clear copied preview"){
        write("result","");message="Selected text cleared";
      }else if(action==="Clear unpinned"){
        entries=entries.filter(e=>e.pinned);saveData(entries);write("result","");message="Unpinned items cleared";
      }
      show(entries,message);
    }catch(_){write("status","History could not be read. Existing data preserved; use confirmed Clear all to reset.");}
    finally {try{write("action","Idle");}finally{busy=false;}}
  }
  update(true);
  onPrefs(()=>update(false));
  onSwitch(on=>{active=!!on;if(active)update(true);});
  log("Clipboard Pro Manual ready. No clipboard polling or private text logged.");
})();
