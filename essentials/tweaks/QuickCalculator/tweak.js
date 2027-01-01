(function () {
  "use strict";
  let active = true;
  function update() {
    if (!active) return;
    const a = Number(pref("first")), b = Number(pref("second"));
    const op = pref("operation");
    if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(a)>100 || Math.abs(b)>100) { log("Quick Calculator: invalid input"); return; }
    let result;
    switch (op) {
      case "Add": result=a+b; break;
      case "Subtract": result=a-b; break;
      case "Multiply": result=a*b; break;
      case "Divide": if (b===0) { log("Quick Calculator: cannot divide by zero"); return; } result=a/b; break;
      default: log("Quick Calculator: unknown operation"); return;
    }
    log("Quick Calculator: "+String(Math.round(result*1e8)/1e8));
  }
  onPrefs(update);
  onSwitch(on=>{active=!!on;if(active)update();});
  update();
})();
