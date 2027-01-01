(function () {
  "use strict";
  let active = true;
  const conversions = {
    "km to mi":[x=>x/1.609344,"mi"], "mi to km":[x=>x*1.609344,"km"],
    "kg to lb":[x=>x/0.45359237,"lb"], "lb to kg":[x=>x*0.45359237,"kg"],
    "C to F":[x=>x*9/5+32,"°F"], "F to C":[x=>(x-32)*5/9,"°C"],
    "cm to in":[x=>x/2.54,"in"], "in to cm":[x=>x*2.54,"cm"]
  };
  function update() {
    if (!active) return;
    const value=Number(pref("value")), kind=pref("conversion");
    if (!Number.isFinite(value) || Math.abs(value)>100 || !Object.prototype.hasOwnProperty.call(conversions,kind)) { log("Unit Converter: invalid input"); return; }
    if (value<0 && kind!=="C to F" && kind!=="F to C") { log("Unit Converter: enter a nonnegative length or weight"); return; }
    const [calculate,unit]=conversions[kind];
    log("Unit Converter: "+(Math.round(calculate(value)*1e4)/1e4)+" "+unit);
  }
  onPrefs(update); onSwitch(on=>{active=!!on;if(active)update();}); update();
})();
