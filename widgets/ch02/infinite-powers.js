(function(root){
'use strict';
function value(parameter,n,family){return family==='power'?n**parameter:parameter**n;}
function niceCeiling(x){const unit=10**Math.floor(Math.log10(x));return [1,2,5,10].find(v=>v*unit>=x)*unit;}
// The viewport depends on the family parameter, never on the threshold.
function config(parameter,family='geometric'){
 const count=family==='power'?16:12,growing=family==='power'||Math.abs(parameter)>1;
 const extent=growing?niceCeiling(value(Math.abs(parameter),family==='power'?10:8,family)):2;
 const maxTick=growing?Math.min(16,Math.floor(value(Math.abs(parameter),count-3,family)*20/extent)):16;
 return {count,extent,minY:family==='geometric'&&parameter<0?-extent:0,maxTick};
}
function state(parameter,M,family='geometric'){
 const view=config(parameter,family),terms=Array.from({length:view.count},(_,i)=>({n:i+1,value:value(parameter,i+1,family)}));
 let N=null;
 if(family==='power'||parameter>1){
  N=family==='power'?Math.max(1,Math.floor(M**(1/parameter))+1):Math.max(1,Math.floor(Math.log(M)/Math.log(parameter))+1);
  // Check the strict inequality, including thresholds equal to a term.
  while(value(parameter,N,family)<=M)N++;
  while(N>1&&value(parameter,N-1,family)>M)N--;
 }
 return {...view,parameter,M,family,N,terms};
}
function reduced(p,q){let a=Math.abs(p),b=q;while(b){const r=a%b;a=b;b=r;}return [p/a,q/a];}
if(typeof module==='object'&&module.exports){module.exports={state,config,value};return;}
const A=root.LimitActivities,$=id=>document.getElementById(id);
const family=$('p')?'power':'geometric',parameterInput=$(family==='power'?'p':'q'),parameterOutput=$(family==='power'?'p-value':'q-value');
function fraction(p,q){const r=reduced(p,q);return (r[0]<0?'−':'')+A.fraction(Math.abs(r[0]),r[1]);}
function math(s){return '<span class="m">'+s+'</span>';}
function draw(){
 const parameter=Number(parameterInput.value)/2,c=config(parameter,family),tick=Number($('threshold').value),M=c.extent*tick/20,s=state(parameter,M,family);
 const parameterHTML=fraction(Number(parameterInput.value),2),mHTML=fraction(c.extent*tick,20);
 parameterOutput.innerHTML=parameterHTML;$('threshold-value').innerHTML=mHTML;
 const parameterFraction=reduced(Number(parameterInput.value),2),thresholdFraction=reduced(c.extent*tick,20);
 function spoken(r){return r[1]===1?String(r[0]):r[0]+' חלקי '+r[1];}
 parameterInput.setAttribute('aria-valuetext',spoken(parameterFraction));$('threshold').setAttribute('aria-valuetext',spoken(thresholdFraction));
 $('formula').innerHTML=family==='power'?'a<sub>n</sub> = n<sup>'+parameterHTML+'</sup>, &nbsp; n ≥ 1':'a<sub>n</sub> = ('+parameterHTML+')<sup>n</sup>, &nbsp; n ≥ 1';
 let behavior;
 if(family==='power')behavior=parameter<1?'האיברים גדלים לאט, אך אינם נעצרים בגובה קבוע. גם חזקה חיובית קטנה עוברת כל סף.':parameter===1?'כל צעד מגדיל את האיבר באחת. העלאת הסף דוחה את החצייה לאינדקס מאוחר יותר.':'האיברים גדלים, וההפרשים בין איברים עוקבים גדלים גם הם. העלאת הסף דוחה את החצייה לאינדקס מאוחר יותר.';
 else if(parameter>1)behavior='בכל צעד כופלים ב '+math(parameterHTML)+', מספר גדול מאחת. האיברים גדלים, ולאחר חציית הסף נשארים מעליו.';
 else if(parameter<-1)behavior='הערכים המוחלטים גדלים, אבל הסימן מתחלף בכל צעד. איבר שעובר את הסף מלווה באיבר שלילי; אין הישארות מעל הסף.';
 else if(parameter===1)behavior='כל האיברים שווים לאחת. הזיזו את הסף מתחת לאחת ומעליה: הסדרה אינה יכולה לעבור כל סף.';
 else if(parameter===-1)behavior='האיברים מתחלפים בין אחת למינוס אחת. הם אינם מתקרבים למספר אחד ואינם שואפים לאינסוף באף כיוון.';
 else if(parameter===0)behavior='כל האיברים שווים לאפס. שינוי הסף אינו משנה את הסדרה.';
 else behavior=parameter<0?'הסימן מתחלף, אבל הערכים המוחלטים קטנים. האיברים מתקרבים לאפס משני הצדדים.':'בכל צעד כופלים במספר שבין אפס לאחת. האיברים קטנים ומתקרבים לאפס.';
 $('behavior').innerHTML=behavior;
 const svg=$('plot'),width=Math.max(320,Math.min(720,svg.getBoundingClientRect().width||720));
 const left=52,right=width-16,top=30,bottom=252;
 const X=n=>left+(n-.5)*(right-left)/s.count;
 const Y=y=>bottom-(y-s.minY)*(bottom-top)/(s.extent-s.minY);
 svg.replaceChildren();svg.setAttribute('viewBox','0 0 '+width+' 300');
 svg.setAttribute('data-y-min',s.minY);svg.setAttribute('data-y-max',s.extent);
 svg.setAttribute('aria-label',(family==='power'?'סדרת חזקות עם מעריך ':'סדרה הנדסית עם בסיס ')+parameter+'. הסף '+M+'. האינדקסים 1 עד '+s.count+'. חצים מסמנים איברים שמחוץ לגובה המוצג.');
 function add(t,a,text){const el=A.node(t,a,text);svg.appendChild(el);return el;}
 function label(text,x,y,anchor='middle',color='#475569'){return add('text',{x,y,'text-anchor':anchor,'font-size':12,direction:'ltr',fill:color},text);}
 add('line',{x1:left,x2:left,y1:top,y2:bottom,stroke:'#64748b'});
 add('line',{x1:left,x2:right,y1:Y(0),y2:Y(0),stroke:'#94a3b8'});
 label('aₙ',left-23,16);label('n',right,bottom+34);
 label(String(s.extent),left-7,top+4,'end');
 if(s.minY<0)label('−'+s.extent,left-7,bottom+4,'end');
 if(Math.abs(Y(0)-Y(M))>18)label('0',left-7,Y(0)+4,'end');
 add('line',{x1:left,x2:right,y1:Y(M),y2:Y(M),stroke:'#7657ae','stroke-dasharray':'5 4','data-threshold':'true'});
 label('M',left-7,Y(M)+4,'end','#7657ae');
 if(s.N!==null&&s.N<=s.count){
  add('line',{x1:X(s.N),x2:X(s.N),y1:top,y2:bottom,stroke:'#64748b','stroke-dasharray':'3 4'});
  label('N = '+s.N,Math.min(right-24,Math.max(left+25,X(s.N))),16);
 }
 for(const t of s.terms){
  const color=t.value>M?'#2563a6':'#b72e46',clipped=t.value>s.extent||t.value<s.minY;
  let point;
  if(clipped){
   const x=X(t.n),y=t.value>0?top+2:bottom-2,dir=t.value>0?1:-1;
   point=add('path',{d:'M '+(x-3)+' '+(y+dir*5)+' L '+x+' '+y+' L '+(x+3)+' '+(y+dir*5)+' M '+x+' '+y+' V '+(y+dir*13),stroke:color,'stroke-width':1.7,fill:'none'});
  }else point=add('circle',{cx:X(t.n),cy:Y(t.value),r:3.8,fill:color});
  point.setAttribute('data-index',t.n);point.setAttribute('data-above',t.value>M);point.setAttribute('data-clipped',clipped);
  point.appendChild(A.node('title',{},'n = '+t.n+(clipped?' — האיבר מחוץ לגובה המוצג':'')));
  // Keep labels legible on narrow screens without moving or hiding terms.
  if(width>=500||t.n===1||t.n%2===0)label(String(t.n),X(t.n),bottom+19);
 }
 let text;
 if(s.N!==null){
  const expr=family==='power'?s.N+'<sup>'+parameterHTML+'</sup>':'('+parameterHTML+')<sup>'+s.N+'</sup>';
  text='<p>החצייה הראשונה: '+math('N = '+s.N)+'.</p><p class="m">a<sub>'+s.N+'</sub> = '+expr+' &gt; '+mHTML+'</p><p>הסדרה עולה, ולכן גם כל האיברים הבאים מעל '+math('M')+'. הגדילו את הסף ובדקו כיצד '+math('N')+' משתנה.</p>';
 }else if(parameter<-1)text='<p>האיברים באינדקסים הזוגיים חיוביים, ובאי־זוגיים שליליים. גם אחרי כל חצייה יש איבר מתחת לאפס. לכן אין גבול אינסופי באף כיוון.</p>';
 else if(parameter===1)text='<p>'+ (M<1?'לסף שבחרתם כל האיברים מעל הקו. אבל עבור '+math('M = 1')+' אין אף איבר גדול ממנו.':'אין אף איבר גדול מהסף שבחרתם.')+' הגבול הוא '+math('1')+', ולא אינסוף.</p>';
 else if(parameter===-1)text='<p>האיברים ממשיכים להתחלף בין '+math('1')+' ל '+math('−1')+'. אין גבול סופי ואין גבול אינסופי.</p>';
 else text='<p>גבול הסדרה הוא '+math('0')+'. '+(parameter===0?'כל האיברים נמצאים על אפס.':'הסף נשאר קבוע, ואילו האיברים מתקרבים לאפס.')+'</p>';
 $('read').innerHTML=text;
}
function configure(){
 const c=config(Number(parameterInput.value)/2,family),slider=$('threshold');
 slider.min='1';slider.max=String(c.maxTick);slider.step='1';
 slider.value=String(Math.min(c.maxTick,Math.max(1,Number(slider.value)||8)));
 draw();
}
parameterInput.addEventListener('input',configure);$('threshold').addEventListener('input',draw);root.addEventListener('resize',draw);configure();
})(typeof window!=='undefined'?window:globalThis);
