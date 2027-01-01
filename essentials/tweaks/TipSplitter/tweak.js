(function(){
  "use strict";
  let active=true;
  function update(){
    if(!active)return;
    const bill=Number(pref("bill")),tip=Number(pref("tip")),people=Number(pref("people"));
    if(!Number.isFinite(bill)||bill<0||bill>10000||!Number.isFinite(tip)||tip<0||tip>30||!Number.isInteger(people)||people<1||people>20){log("Bill Splitter: invalid input");return;}
    const total=bill*(1+tip/100);
    log("Bill Splitter: total INR "+total.toFixed(2)+", per person INR "+(total/people).toFixed(2));
  }
  onPrefs(update);onSwitch(on=>{active=!!on;if(active)update();});update();
})();
