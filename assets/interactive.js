/* interactive.js — final-answer checking, choices, drawings and references.
   ---------------------------------------------------------------------------
   Loaded on every page (see _styles.html). Widgets written as plain
   Quarto markdown and turned interactive here. Without JavaScript everything
   stays readable: the blanks show their answers and written solutions stay visible.

   1. Fill-in blanks:  [$\frac{1}{2}$]{.blank ans="1/2"}
        The span's content is the answer as it should LOOK (shown on request and
        in the PDF); ans= is what the reader's input is checked against:
          * a number      ans="1/2" (finished result; 0.5 = 1/2)
            allow-expression="true" explicitly permits equivalent expressions,
            including exact symbolic answers such as sqrt(3)/2 or pi/6.
          * an expression ans="(x+2)/5"        (checked at many values of x)
          * a set of reals ans="[-1,2)U(2,inf)" or "{3,-2}" or "R" or "{}"
            (intervals, unions, finite sets and set-builder notation;
             a bare condition receives feedback asking for set notation)
        kind="num|expr|set" overrides the guess; miss="v :: message || ..." adds
        a tailored message for a known wrong answer; w= sets the input width.
        Short written classifications use [זוגית]{.blank kind="text" ans="זוגית"}.
        Blanks are grouped by the nearest ::: fill (or box, or paragraph); a
        group gets one bar: בדיקה / רמז / הצגת התשובות. Inside ::: fill, the
        child divs ::: hint and ::: explain are the hints and the explanation
        shown once every blank is right or the answers are revealed.
        Numeric min-answer/max-answer permit any sufficient constant bound;
        integer-answer requires a positive natural index. sufficient-cutoff
        permits exactly checked larger floor cutoffs on the stated domain.

   2. Ordering:  ::: order  with ::: step children written in the RIGHT order.
      The reader gets them shuffled and clicks them into place. Steps that may
      swap places get the same rank= attribute.

   The math engine (parser, evaluator, solution sets) is exported for the tests
   when run under Node.js.
   --------------------------------------------------------------------------- */
(function (root) {
"use strict";

/* Exact symbolic identities support final-answer domain and cutoff checks. */


// Exact polynomial/rational identities, with nonalgebraic subexpressions treated
// as symbolic atoms. BigInt coefficients avoid tolerance-based certification.
// Domain checks remain the responsibility of the operation that uses this test.
function exactIdentity(left,right,positive){
  var budget=0,limit=12000;
  function tick(){if(++budget>limit)throw new Error("identity complexity");}
  function gcd(a,b){a=a<0n?-a:a;b=b<0n?-b:b;while(b){var t=a%b;a=b;b=t;}return a;}
  function q(a,b){if(!b)throw new Error("zero denominator");if(b<0n){a=-a;b=-b;}var d=gcd(a,b);return [a/d,b/d];}
  function add(a,b){return q(a[0]*b[1]+b[0]*a[1],a[1]*b[1]);}
  function mul(a,b){return q(a[0]*b[0],a[1]*b[1]);}
  function number(n){
    var s=String(n.s===undefined?n.v:n.s),m=/^([+-]?)(\d+)(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(s);
    if(!m)throw new Error("number");var e=Number(m[4]||0)-(m[3]||"").length;
    if(Math.abs(e)>300)throw new Error("number size");
    var a=BigInt((m[1]||"")+m[2]+(m[3]||""));return e>=0?q(a*10n**BigInt(e),1n):q(a,10n**BigInt(-e));
  }
  function constant(c){return new Map(c[0]?[["[]",c]]:[]);}
  var one=constant([1n,1n]);
  function sum(a,b,sign){var out=new Map(a);b.forEach(function(v,k){tick();var c=add(out.get(k)||[0n,1n],[BigInt(sign)*v[0],v[1]]);if(c[0])out.set(k,c);else out.delete(k);});return out;}
  function product(a,b){var out=new Map();a.forEach(function(x,k){b.forEach(function(y,l){tick();var key=JSON.stringify(JSON.parse(k).concat(JSON.parse(l)).sort());var c=add(out.get(key)||[0n,1n],mul(x,y));if(c[0])out.set(key,c);else out.delete(key);});});return out;}
  function atom(n){return {p:new Map([[JSON.stringify([expressionSource(n)]),[1n,1n]]]),q:one};}
  function positivePolynomial(p){
    return p.size&&Array.from(p).every(function(pair){return pair[1][0]>0n&&JSON.parse(pair[0]).every(function(a){return (positive||[]).indexOf(a)>=0;});});
  }
  function rational(n){
    tick();if(n.t==="num")return {p:constant(number(n)),q:one};
    if(n.t==="neg"){var a=rational(n.a);return {p:product(constant([-1n,1n]),a.p),q:a.q};}
    if(["add","sub","mul","div"].indexOf(n.t)>=0){
      var a=rational(n.a),b=rational(n.b);
      if(n.t==="div"){if(!b.p.size)throw new Error("zero denominator");return {p:product(a.p,b.q),q:product(a.q,b.p)};}
      if(n.t==="mul")return {p:product(a.p,b.p),q:product(a.q,b.q)};
      return {p:sum(product(a.p,b.q),product(b.p,a.q),n.t==="sub"?-1:1),q:product(a.q,b.q)};
    }
    if(n.t==="fn"&&n.f==="sqrt"){
      var radicand=rational(n.a);
      if(positivePolynomial(radicand.q)){
        var polynomial=product(radicand.p,radicand.q);
        var monomials=Array.from(polynomial.keys()).map(JSON.parse),outside=[];
        (positive||[]).forEach(function(symbol){
          var count=monomials.length?Math.min.apply(null,monomials.map(function(m){return m.filter(function(x){return x===symbol;}).length;})):0;
          for(var k=0;k<Math.floor(count/2);k++)outside.push(symbol);
        });
        if(outside.length){var reduced=new Map();polynomial.forEach(function(c,k){var m=JSON.parse(k);outside.forEach(function(s){m.splice(m.indexOf(s),1);m.splice(m.indexOf(s),1);});reduced.set(JSON.stringify(m),c);});polynomial=reduced;}
        if(polynomial.size===1&&polynomial.has("[]")){
          var c=polynomial.get("[]"),a=BigInt(Math.floor(Math.sqrt(Number(c[0])))),b=BigInt(Math.floor(Math.sqrt(Number(c[1]))));
          if(a*a===c[0]&&b*b===c[1])return {p:new Map([[JSON.stringify(outside.sort()),q(a,b)]]),q:radicand.q};
        }
        var key="sqrt:"+JSON.stringify(Array.from(polynomial).sort(function(a,b){return a[0]<b[0]?-1:a[0]>b[0]?1:0;}).map(function(p){return [p[0],p[1].map(String)];}));
        return {p:new Map([[JSON.stringify(outside.concat(key).sort()),[1n,1n]]]),q:radicand.q};
      }
    }
    if(n.t==="pow"){
      var base=exactFraction(n.a);
      if(base&&base[0]>0&&base[1]>1){
        return rational({t:"div",a:{t:"pow",a:algebraNumber(base[0]),b:n.b},b:{t:"pow",a:algebraNumber(base[1]),b:n.b}});
      }
      var exponent=exactFraction(n.b);
      if(exponent&&exponent[1]===1&&Math.abs(exponent[0])<=12){
        var a=rational(n.a),out={p:one,q:one};
        for(var i=0;i<Math.abs(exponent[0]);i++)out={p:product(out.p,a.p),q:product(out.q,a.q)};
        if(exponent[0]<0){if(!out.p.size)throw new Error("zero denominator");return {p:out.q,q:out.p};}return out;
      }
    }
    return atom(n);
  }
  try{var a=rational(left),b=rational(right);return {ok:sum(product(a.p,b.q),product(b.p,a.q),-1).size===0,exact:true};}
  catch(e){return {ok:false,unsupported:true};}
}

/* ======================================================================== */
/* 1. Parsing                                                               */
/* ======================================================================== */

function ParseError(msg) { this.message = msg; }

var FUNCS = ["arcsin", "arccos", "arctan", "asin", "acos", "atan", "sqrt", "cbrt", "root",
  "sin", "cos", "tan", "log", "ln", "abs", "floor", "sgn", "sign", "lim"];
var NAMES = FUNCS.concat(["infinity", "inf", "pi", "or", "and", "not", "cap", "in"])
  .sort(function (a, b) { return b.length - a.length; });
var CANON = { asin: "arcsin", acos: "arccos", atan: "arctan", sign: "sgn" };

function normalize(s) {
  s = String(s == null ? "" : s);
  return s
    .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\u00a0]/g, " ")
    .replace(/[−–—‒]/g, "-")
    .replace(/\*\*/g, "^")
    .replace(/[·⋅×∙]/g, "*")
    .replace(/÷/g, "/")
    .replace(/≤|=</g, "<=").replace(/≥|=>/g, ">=")
    .replace(/≠|<>/g, "!=")
    .replace(/∞/g, "inf")
    .replace(/π/g, "pi")
    .replace(/\\(?:varepsilon|epsilon)\b|\b(?:epsilon|eps)\b|ϵ/g, "ε")
    .replace(/√/g, "sqrt").replace(/∛/g, "cbrt")
    .replace(/ℝ/g, "R")
    .replace(/∪/g, " U ")
    .replace(/∩/g, " cap ")
    .replace(/∧/g, " and ").replace(/∨/g, " or ").replace(/¬/g, " not ")
    .replace(/∅/g, "{}")
    .replace(/∖/g, "\\")
    .replace(/∣/g, "|")
    .replace(/²/g, "^2").replace(/³/g, "^3")
    .replace(/⌊/g, "floor(").replace(/⌋/g, ")")
    .replace(/∈/g, " in ")
    .replace(/וגם|גם/g, " and ").replace(/ולא/g, " and not ").replace(/לא/g, " not ")
    .replace(/או/g, " or ");
}

function splitWord(w, out) {
  var i = 0;
  while (i < w.length) {
    var rest = w.slice(i).toLowerCase(), hit = null;
    for (var j = 0; j < NAMES.length; j++) if (rest.indexOf(NAMES[j]) === 0) { hit = NAMES[j]; break; }
    if (hit) {
      if (FUNCS.indexOf(hit) >= 0) out.push({ k: "fn", v: CANON[hit] || hit });
      else if (hit === "pi") out.push({ k: "pi" });
      else if (hit === "inf" || hit === "infinity") out.push({ k: "inf" });
      else out.push({ k: hit });                       // "or", "in"
      i += hit.length;
      continue;
    }
    var ch = w[i];
    if (ch === "e") out.push({ k: "e" });              // Euler's number, not a variable
    else if (ch === "U") out.push({ k: "U" });
    else if (ch === "R") out.push({ k: "R" });
    else out.push({ k: "var", v: ch.toLowerCase() });
    i++;
  }
}

function tokenize(src) {
  var s = normalize(src), t = [], i = 0, n = s.length;
  while (i < n) {
    var c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    if (/[0-9.]/.test(c)) {
      var m = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(i));
      if (!m) throw new ParseError("יש כאן נקודה שאינה חלק ממספר.");
      t.push({ k: "num", v: parseFloat(m[1]), s: m[1] });
      i += m[1].length;
      continue;
    }
    if (c === "ε") { t.push({ k: "var", v: "ε" }); i++; continue; }
    if (/[A-Za-z]/.test(c)) {
      var w = /^[A-Za-z]+/.exec(s.slice(i))[0];
      splitWord(w, t);
      i += w.length;
      continue;
    }
    var two = s.substr(i, 2);
    if (two === "<=" || two === ">=" || two === "!=" || two === "==") {
      t.push({ k: "rel", v: two === "==" ? "=" : two }); i += 2; continue;
    }
    if (c === "<" || c === ">" || c === "=") { t.push({ k: "rel", v: c }); i++; continue; }
    if ("+-*/^".indexOf(c) >= 0) { t.push({ k: "op", v: c }); i++; continue; }
    if ("()[]{},|_\\;:".indexOf(c) >= 0) { t.push({ k: c }); i++; continue; }
    if (c === "!") { t.push({ k: "!" }); i++; continue; }   // n! ("!=" was read above)
    if (c === "§") {                                         // a box of a guided derivation
      var pm = /^§(R?)(\d+)/.exec(s.slice(i));
      if (!pm) throw new ParseError("סימן לא מוכר.");
      t.push(pm[1] ? { k: "rel", v: "§" + pm[2] } : { k: "ph", v: +pm[2] });
      i += pm[0].length; continue;
    }
    throw new ParseError("הסימן ״" + c + "״ אינו מוכר כאן.");
  }
  return t;
}

function Parser(tokens) { this.t = tokens; this.i = 0; this.abs = 0; }
Parser.prototype.peek = function (o) { return this.t[this.i + (o || 0)]; };
Parser.prototype.next = function () { return this.t[this.i++]; };
Parser.prototype.is = function (k, v) {
  var p = this.peek();
  return !!p && p.k === k && (v === undefined || p.v === v);
};
Parser.prototype.expect = function (k) {
  var p = this.next();
  if (!p || p.k !== k) {
    var what = { ")": "סוגר סוגר ״)״", "|": "קו סוגר של ערך מוחלט ״|״", "}": "סוגר מסולסל ״}״",
      ",": "פסיק", "(": "סוגר פותח ״(״" }[k] || k;
    throw new ParseError("חסר " + what + ".");
  }
  return p;
};
Parser.prototype.atEnd = function () { return this.i >= this.t.length; };

Parser.prototype.startsPrimary = function (p) {
  if (!p) return false;
  if (p.k === "num" || p.k === "var" || p.k === "pi" || p.k === "e" || p.k === "fn" || p.k === "(" || p.k === "ph") return true;
  if (p.k === "|") return this.abs === 0;
  return false;
};

Parser.prototype.expr = function () {
  var node = this.term();
  while (this.is("op", "+") || this.is("op", "-")) {
    var op = this.next().v;
    node = { t: op === "+" ? "add" : "sub", a: node, b: this.term() };
  }
  return node;
};
// A leading minus belongs to the whole term: -2x is -(2x), -x^2 is -(x^2).
Parser.prototype.term = function () {
  if (this.is("op", "-")) { this.next(); return { t: "neg", a: this.term() }; }
  if (this.is("op", "+")) { this.next(); return this.term(); }
  var node = this.unary();
  for (;;) {
    if (this.is("op", "*") || this.is("op", "/")) {
      var op = this.next().v;
      node = { t: op === "*" ? "mul" : "div", a: node, b: this.unary() };
    } else if (this.startsPrimary(this.peek())) {
      node = { t: "mul", a: node, b: this.power(), imp: true };
    } else break;
  }
  return node;
};
Parser.prototype.unary = function () {
  if (this.is("op", "-")) { this.next(); return { t: "neg", a: this.unary() }; }
  if (this.is("op", "+")) { this.next(); return this.unary(); }
  return this.power();
};
Parser.prototype.power = function () {
  var base = this.primary();
  while (this.is("!")) { this.next(); base = { t: "fact", a: base }; }
  if (this.is("op", "^")) { this.next(); return { t: "pow", a: base, b: this.unary() }; }
  return base;
};
Parser.prototype.primary = function () {
  var p = this.next();
  if (!p) throw new ParseError("הביטוי נגמר באמצע. אולי חסר מספר אחרי סימן הפעולה?");
  if (p.k === "num") return { t: "num", v: p.v, s: p.s };
  if (p.k === "var") {
    if(this.is("_")){
      this.next();var index;
      if(this.is("(")||this.is("{")){var closing=this.next().k==="("?")":"}";index=this.expr();this.expect(closing);}
      else index=this.primary();
      return {t:"fn",f:"seq",name:p.v,a:index};
    }
    return { t: "var", n: p.v };
  }
  if (p.k === "pi") return { t: "pi" };
  if (p.k === "e") return { t: "e" };
  if (p.k === "ph") return { t: "ph", i: p.v };
  if (p.k === "inf") return { t: "inf" };
  if (p.k === "(") { var e = this.expr(); this.expect(")"); return e; }
  if (p.k === "|") {
    this.abs++;
    var a = this.expr();
    this.expect("|");
    this.abs--;
    return { t: "fn", f: "abs", a: a };
  }
  if (p.k === "fn") return this.fn(p.v);
  if (p.k === "rel") throw new ParseError("סימן ההשוואה ״" + p.v + "״ אינו במקומו.");
  if (p.k === "op") throw new ParseError("שני סימני פעולה ברצף (״" + p.v + "״).");
  if (p.k === ")") throw new ParseError("יש סוגר ״)״ בלי סוגר פותח.");
  throw new ParseError("לא הצלחתי לקרוא את הביטוי.");
};
Parser.prototype.fn = function (name) {
  var base = null;
  if(name==="lim"){
    this.expect("(");var body=this.expr(),index="n";
    if(this.is(",")){this.next();if(body.t!=="var")throw new ParseError("ציינו אינדקס אחד לגבול.");index=body.n;body=this.expr();}
    this.expect(")");return {t:"fn",f:"lim",a:body,index:index};
  }
  if (name === "root") {
    this.expect("(");
    var nIdx = this.expr();
    this.expect(",");
    var rad = this.expr();
    this.expect(")");
    return { t: "fn", f: "root", n: nIdx, a: rad };
  }
  if (name === "log") {
    if (this.is("_")) {
      this.next();
      if (this.is("(") || this.is("{")) {
        var close = this.next().k === "(" ? ")" : "}";
        base = this.expr();
        this.expect(close);
      } else base = this.primary();
    } else if (this.is("num") && this.startsArgAfterBase()) {
      base = this.primary();
    }
  }
  if (name === "ln") { name = "log"; base = { t: "e" }; }
  var arg;
  if (this.is("(")) { this.next(); arg = this.expr(); this.expect(")"); }
  else arg = this.implicitArg();
  return { t: "fn", f: name, a: arg, base: base };
};
// "log2(8)", "log2 8", "log2x": a number right after log is the base when an
// argument follows it; "log 100" is log of 100.
Parser.prototype.startsArgAfterBase = function () {
  var q = this.peek(1);
  return !!q && (q.k === "(" || q.k === "num" || q.k === "var" || q.k === "pi" || q.k === "|" || q.k === "fn");
};
Parser.prototype.implicitArg = function () {
  if (this.is("op", "-")) { this.next(); return { t: "neg", a: this.implicitArg() }; }
  if (!this.startsPrimary(this.peek())) throw new ParseError("חסר ארגומנט לפונקציה (כתבו אותו בסוגריים).");
  var node = this.power();
  while (this.startsPrimary(this.peek()) && !this.is("fn")) node = { t: "mul", a: node, b: this.power(), imp: true };
  return node;
};

// A relation: OR separates alternatives, AND joins comparisons inside one
// alternative. "and" in ops is a separator, never a comparison of its neighbors.
Parser.prototype.relationChain = function () {
  var start=this.i,error;
  try {
    var parts=[this.expr()],ops=[];
    while(this.is("rel")){ops.push(this.next().v);parts.push(this.expr());}
    return {parts:parts,ops:ops};
  }catch(e){error=e;this.i=start;}
  if(this.is("(")){
    this.next();var group=this.relation();this.expect(")");
    if(group.disj.length===1)return group.disj[0];
    throw new ParseError("כתבו כל אפשרות שמחוברת ב־או בנפרד, ובתוכה את התנאים שמחוברים ב־וגם.");
  }
  throw error;
};
Parser.prototype.relation = function () {
  var disj = [];
  do {
    var chain=this.relationChain();
    while(this.is("and")){
      this.next();var next=this.relationChain();
      if(!chain.ops.length||!next.ops.length)throw new ParseError("משני צדי וגם צריך להיות שוויון או אי-שוויון.");
      chain.parts=chain.parts.concat(next.parts);chain.ops=chain.ops.concat(["and"],next.ops);
    }
    disj.push(chain);
  } while ((this.is("or") || this.is("U")) && this.next());
  return { t: "rel", disj: disj };
};

function parseExpr(src) {
  var p = new Parser(tokenize(src));
  if (p.atEnd()) throw new ParseError("השדה ריק.");
  var e = p.expr();
  if (!p.atEnd()) {
    var q = p.peek();
    if (q.k === "rel") throw new ParseError("כאן צריך ביטוי, בלי סימן ״" + q.v + "״.");
    if (q.k === ")") throw new ParseError("יש סוגר ״)״ בלי סוגר פותח.");
    throw new ParseError("לא הצלחתי לקרוא את סוף הביטוי.");
  }
  return e;
}
function parseRelation(src) {
  if(/^(?:ℝ|R|∅|\{\s*\})$/.test(String(src).trim()))return truthRelation(/^(?:ℝ|R)$/.test(String(src).trim()));
  var p = new Parser(tokenize(src));
  if (p.atEnd()) throw new ParseError("השדה ריק.");
  var r = p.relation();
  if (!p.atEnd()) {
    var q = p.peek();
    if (q.k === ")") throw new ParseError("יש סוגר ״)״ בלי סוגר פותח.");
    throw new ParseError("לא הצלחתי לקרוא את סוף השורה.");
  }
  return r;
}
// A derivation line with boxes: [..] holds a value to fill, [<] a relation sign.
var SIGNS = { "<": "<", ">": ">", "<=": "<=", ">=": ">=", "=": "=", "≤": "<=", "≥": ">=" };
function prepLine(src) {
  var boxes = [];
  var text = String(src).replace(/\[([^\]]*)\]/g, function (_, inner) {
    var k = boxes.length, sign = SIGNS[inner.trim()];
    boxes.push(sign ? { sign: sign } : { ans: inner.trim() });
    return " " + (sign ? "§R" : "§") + k + " ";
  });
  // the line with the answers in the boxes; a value goes in brackets, so that 2^[2x] is 2^(2x)
  var full = String(src).replace(/\[([^\]]*)\]/g, function (_, inner) { return SIGNS[inner.trim()] ? inner : "(" + inner + ")"; });
  return { text: text, boxes: boxes, full: full };
}
function isRelation(r) { return r.disj.some(function (d) { return d.ops.length > 0; }); }

/* ======================================================================== */
/* 2. Evaluation, LaTeX                                                     */
/* ======================================================================== */

var TOL = 1e-9;
function close(a, b, tol) {
  if (a === b) return true;
  if (!isFinite(a) || !isFinite(b)) return false;
  return Math.abs(a - b) <= (tol || TOL) * Math.max(1, Math.abs(a), Math.abs(b));
}

function powr(a, b) {
  if (a < 0 && Math.round(b) !== b) {
    for (var q = 3; q <= 15; q += 2) {
      var p = Math.round(b * q);
      if (Math.abs(b * q - p) < 1e-9) {
        var r = Math.pow(-a, b);
        return (p % 2 === 0) ? r : -r;
      }
    }
    return NaN;
  }
  if (a === 0 && b < 0) return NaN;
  return Math.pow(a, b);
}

function ev(n, env) {
  var a, b;
  switch (n.t) {
    case "num": return n.v;
    case "ph": return NaN;
    case "var": return env && env[n.n] !== undefined ? env[n.n] : NaN;
    case "pi": return Math.PI;
    case "e": return Math.E;
    case "inf": return Infinity;
    case "neg": return -ev(n.a, env);
    case "add": return ev(n.a, env) + ev(n.b, env);
    case "sub": return ev(n.a, env) - ev(n.b, env);
    case "mul": a = ev(n.a, env); b = ev(n.b, env); return a * b;
    case "div":
      a = ev(n.a, env); b = ev(n.b, env);
      // Transcendental zeroes need tolerance (sin(pi) is about 1e-16).
      // Polynomial denominators can genuinely be small: treating x² as zero
      // near x=0 creates a false hole after a valid division by x².
      if(b===0)return NaN;
      if(!(env&&env.$exact)&&Math.abs(b)<1e-13){
        var exactDenominator=exactFraction(n.b);
        if(exactDenominator&&exactDenominator[0]===0||!algebraPolynomial(n.b))return NaN;
      }
      return a/b;
    case "pow": return powr(ev(n.a, env), ev(n.b, env));
    case "fact":
      a = ev(n.a, env);
      if (!(a >= 0) || Math.abs(a - Math.round(a)) > 1e-9) return NaN;
      for (var f = 1, i = 2; i <= Math.round(a); i++) { f *= i; if (!isFinite(f)) return Infinity; }
      return f;
    case "fn":
      if(n.f==="lim")return NaN; // A limit is not pointwise numerical evaluation.
      a = ev(n.a, env);
      if (!isFinite(a)) return NaN;
      switch (n.f) {
        case "sqrt": return a < -1e-13 ? NaN : Math.sqrt(Math.max(0, a));
        case "cbrt": return Math.cbrt(a);
        case "root":
          var k = Math.round(ev(n.n, env));
          if (k < 1) return NaN;
          if (k % 2 === 0) return a < -1e-13 ? NaN : Math.pow(Math.max(0, a), 1 / k);
          return a < 0 ? -Math.pow(-a, 1 / k) : Math.pow(a, 1 / k);
        case "sin": return Math.sin(a);
        case "cos": return Math.cos(a);
        case "tan": return Math.abs(Math.cos(a)) < 1e-12 ? NaN : Math.tan(a);
        case "arcsin": return a < -1 - 1e-12 || a > 1 + 1e-12 ? NaN : Math.asin(Math.max(-1, Math.min(1, a)));
        case "arccos": return a < -1 - 1e-12 || a > 1 + 1e-12 ? NaN : Math.acos(Math.max(-1, Math.min(1, a)));
        case "arctan": return Math.atan(a);
        case "abs": return Math.abs(a);
        case "floor": return Math.floor(a + 1e-10);
        case "sgn": return Math.abs(a) < 1e-12 ? 0 : (a > 0 ? 1 : -1);
        case "log":
          b = n.base ? ev(n.base, env) : 10;
          if (!(a > 0) || !(b > 0) || b === 1) return NaN;
          return Math.log(a) / Math.log(b);
      }
  }
  return NaN;
}


function hasVar(n, name) {
  if (!n || typeof n !== "object") return false;
  if (n.t === "var") return name === undefined || n.n === name;
  return hasVar(n.a, name) || hasVar(n.b, name) || hasVar(n.n, name) || hasVar(n.base, name);
}
function varsOf(n, acc) {
  acc = acc || {};
  if (!n || typeof n !== "object") return acc;
  if (n.t === "var") acc[n.n] = true;
  if (n.t === "rel") n.disj.forEach(function (d) { d.parts.forEach(function (p) { varsOf(p, acc); }); });
  ["a", "b", "n", "base"].forEach(function (k) { if (n[k]) varsOf(n[k], acc); });
  return acc;
}
function nodes(n) {
  if (!n || typeof n !== "object") return 0;
  return 1 + nodes(n.a) + nodes(n.b) + nodes(n.n) + (n.base ? nodes(n.base) : 0);
}
function hasAbs(n) {
  if (!n || typeof n !== "object") return false;
  if (n.t === "fn" && n.f === "abs") return true;
  return hasAbs(n.a) || hasAbs(n.b) || hasAbs(n.n) || hasAbs(n.base);
}

// ---- LaTeX ----
var PREC = { add: 1, sub: 1, neg: 1.5, mul: 2, pow: 4 };
function prec(n) { return PREC[n.t] || 9; }
function wrap(s, need) { return need ? "\\left(" + s + "\\right)" : s; }
var PHTEX = null;   // optional placeholders in a mathematical expression
function fractionSign(n) {
  if(n.t==="neg"){var inner=fractionSign(n.a);return {node:inner.node,negative:!inner.negative};}
  if(n.t==="num"&&n.v<0){var positive=Object.assign({},n,{v:-n.v});if(n.s!==undefined)positive.s=n.s.replace(/^[-−]/,"");return {node:positive,negative:true};}
  if(n.t==="mul"||n.t==="div"){
    var a=fractionSign(n.a),b=fractionSign(n.b);
    return {node:a.node===n.a&&b.node===n.b?n:Object.assign({},n,{a:a.node,b:b.node}),negative:a.negative!==b.negative};
  }
  return {node:n,negative:false};
}
function tex(n, parent) {
  parent = parent || 0;
  var s,priority=prec(n);
  switch (n.t) {
    case "ph": s = PHTEX ? PHTEX(n.i) : "\\boxed{?}"; break;
    case "num": s = n.s !== undefined ? n.s : fmtNum(n.v); break;
    case "var": s = n.n === "ε" ? "\\varepsilon" : n.n; break;
    case "pi": s = "\\pi"; break;
    case "e": s = "e"; break;
    case "inf": s = "\\infty"; break;
    case "neg": s = "-" + tex(n.a, 2); break;
    case "add": s = tex(n.a, 1) + " + " + tex(n.b, 1.6); break;
    case "sub": s = tex(n.a, 1) + " - " + tex(n.b, 1.6); break;
    case "mul":
      var l = tex(n.a, 2), r = tex(n.b, 2.01);
      var juxt = /^[a-z\\(]/i.test(r.replace(/^\\left/, "(")) && !/^\\infty/.test(r) && n.a.t !== "neg" &&
        !(n.a.t === "num" && n.b.t === "num");
      s = juxt ? l + " " + r : l + " \\cdot " + r;
      break;
    case "div":
      var numerator=fractionSign(n.a),denominator=fractionSign(n.b),negative=numerator.negative!==denominator.negative;
      s=(negative?"-":"")+"\\frac{"+tex(numerator.node,0)+"}{"+tex(denominator.node,0)+"}";
      if(negative)priority=PREC.neg;
      break;
    case "fact": s = tex(n.a, 4.01) + "!"; break;
    case "pow":
      var bs = tex(n.a, 4.01);
      if (n.a.t === "fn" && n.a.f !== "abs" && n.a.f !== "sqrt" && n.a.f !== "floor" && n.a.f !== "seq") bs = "\\left(" + bs + "\\right)";
      s = bs + "^{" + tex(n.b, 0) + "}";
      break;
    case "fn":
      var a = tex(n.a, 0);
      switch (n.f) {
        case "seq":s=n.name+"_{"+a+"}";break;
        case "lim": s="\\lim_{"+(n.index||"n")+"\\to\\infty}\\left("+a+"\\right)";break;
        case "sqrt": s = "\\sqrt{" + a + "}"; break;
        case "cbrt": s = "\\sqrt[3]{" + a + "}"; break;
        case "root": s = "\\sqrt[" + tex(n.n, 0) + "]{" + a + "}"; break;
        case "abs": s = "\\left|" + a + "\\right|"; break;
        case "floor": s = "\\lfloor " + a + " \\rfloor"; break;
        case "sgn": s = "\\operatorname{sgn}\\left(" + a + "\\right)"; break;
        case "log":
          var b = n.base ? (n.base.t === "e" ? null : tex(n.base, 0)) : "10";
          s = (b === null ? "\\ln" : "\\log_{" + b + "}") + "\\left(" + a + "\\right)";
          break;
        default: s = "\\" + n.f + "\\left(" + a + "\\right)";
      }
      break;
    default: s = "?";
  }
  return wrap(s, priority < parent);
}
function logicTex(word){return "\\class{course-logic}{\\text{"+word+"}}";}
var OPTEX = { "<": "<", "<=": "\\le", ">": ">", ">=": "\\ge", "=": "=", "!=": "\\ne", and:"\\quad"+logicTex("וגם")+"\\quad" };
function texChain(d) {
  var s = tex(d.parts[0]);
  for (var i = 0; i < d.ops.length; i++) {
    var op = d.ops[i];
    s += " " + (op.charAt(0) === "§" ? (PHTEX ? PHTEX(op) : "\\boxed{?}") : OPTEX[op]) + " " + tex(d.parts[i + 1]);
  }
  return s;
}
// Keep Hebrew connectives outside MathJax: both AND and OR need ordinary RTL
// text, while each comparison and its surrounding case stay in mathematical order.


// Keep Hebrew logical words visibly separate without moving a selection elsewhere
// in the expression. The LTR mark prevents a following minus sign from crossing them.
function spaceLogicalWords(value,start,end) {
  var edits=[],re=/(וגם|ולא|או|לא)\u200e?/g,m;
  while((m=re.exec(value))){
    var left=m.index,right=re.lastIndex;
    if(/[\u05d0-\u05ea]/.test(value[left-1]||"")||/[\u05d0-\u05ea]/.test(value[right]||""))continue;
    var previous=edits.length?edits[edits.length-1].end:0;
    while(left>previous&&/[ \t]/.test(value[left-1]))left--;
    while(right<value.length&&/[ \t]/.test(value[right]))right++;
    edits.push({start:left,end:right,wordEnd:m.index+m[1].length,text:(left&&(!edits.length||left>previous)?" ":"")+m[1]+"\u200e "});
    re.lastIndex=right;
  }
  var out="",last=0;
  edits.forEach(function(e){out+=value.slice(last,e.start)+e.text;last=e.end;});out+=value.slice(last);
  function position(p){
    if(p===null||p===undefined)return p;
    var shift=0;
    for(var i=0;i<edits.length;i++){
      var e=edits[i];if(p<e.start)break;
      if(p<=e.end)return e.start+shift+(p>=e.wordEnd?e.text.length:Math.min(p-e.start,e.text.length));
      shift+=e.text.length-(e.end-e.start);
    }
    return p+shift;
  }
  return {value:out,start:position(start),end:position(end)};
}

function fmtNum(v) {
  if (v === Infinity) return "\\infty";
  if (v === -Infinity) return "-\\infty";
  if (!isFinite(v)) return "?";
  var sg = v < 0 ? "-" : "", a = Math.abs(v), q, p;
  if (Math.abs(a - Math.round(a)) < 1e-9) return sg + String(Math.round(a));
  for (q = 2; q <= 12; q++) {
    p = Math.round(a * q);
    if (Math.abs(a * q - p) < 1e-9) return sg + "\\frac{" + p + "}{" + q + "}";
  }
  for (q = 1; q <= 12; q++) {
    p = Math.round(a / Math.PI * q);
    if (p > 0 && Math.abs(a / Math.PI * q - p) < 1e-9) {
      var num = (p === 1 ? "" : p) + "\\pi";
      return sg + (q === 1 ? num : "\\frac{" + num + "}{" + q + "}");
    }
  }
  for (var m = 2; m <= 50; m++) {
    var r = Math.sqrt(m);
    if (Math.abs(r - Math.round(r)) < 1e-12) continue;
    for (q = 1; q <= 6; q++) {
      p = Math.round(a * q / r);
      if (p > 0 && Math.abs(a * q / r - p) < 1e-9) {
        var nn = (p === 1 ? "" : p) + "\\sqrt{" + m + "}";
        return sg + (q === 1 ? nn : "\\frac{" + nn + "}{" + q + "}");
      }
    }
  }
  var s = a.toPrecision(4).replace(/\.?0+$/, "");
  return sg + s;
}

/* ======================================================================== */
/* 3. Sets of real numbers                                                  */
/* ======================================================================== */
/* A set is a sorted list of disjoint pieces {a, b, ac, bc}: from a to b, with
   ac/bc telling whether the endpoint belongs. A point is {a: v, b: v, ac: 1, bc: 1}. */

function piece(a, b, ac, bc) { return { a: a, b: b, ac: !!ac && isFinite(a), bc: !!bc && isFinite(b) }; }
function normSet(ps) {
  ps = ps.filter(function (p) { return p.a < p.b || (close(p.a, p.b, 1e-9) && p.ac && p.bc); })
    .map(function (p) { return close(p.a, p.b, 1e-9) ? piece(p.a, p.a, 1, 1) : p; })
    .sort(function (x, y) { return x.a - y.a || (y.ac - x.ac); });
  var out = [];
  ps.forEach(function (p) {
    var last = out[out.length - 1];
    if (last && (p.a < last.b - 1e-9 || (close(p.a, last.b, 1e-7) && (last.bc || p.ac)))) {
      if (p.b > last.b + 1e-9) { last.b = p.b; last.bc = p.bc; }
      else if (close(p.b, last.b, 1e-7)) last.bc = last.bc || p.bc;
      if (close(p.a, last.a, 1e-7)) last.ac = last.ac || p.ac;
    } else out.push({ a: p.a, b: p.b, ac: p.ac, bc: p.bc });
  });
  return out;
}
function setHas(S, x) {
  for (var i = 0; i < S.length; i++) {
    var p = S[i];
    if ((x > p.a || (p.ac && close(x, p.a, 1e-9))) && (x < p.b || (p.bc && close(x, p.b, 1e-9)))) return true;
  }
  return false;
}
function setEq(A, B) {
  if (A.length !== B.length) return false;
  for (var i = 0; i < A.length; i++) {
    var p = A[i], q = B[i];
    if (!(p.a === q.a || close(p.a, q.a, 1e-6)) || !(p.b === q.b || close(p.b, q.b, 1e-6))) return false;
    if (p.ac !== q.ac || p.bc !== q.bc) return false;
  }
  return true;
}
function sameEnds(A, B) {
  if (A.length !== B.length) return false;
  for (var i = 0; i < A.length; i++) {
    if (!(A[i].a === B[i].a || close(A[i].a, B[i].a, 1e-6)) || !(A[i].b === B[i].b || close(A[i].b, B[i].b, 1e-6))) return false;
  }
  return true;
}
function complement(S) {
  var out = [], x = -Infinity, xc = false;
  S.forEach(function (p) { out.push(piece(x, p.a, xc, !p.ac)); x = p.b; xc = !p.bc; });
  out.push(piece(x, Infinity, xc, false));
  return normSet(out);
}
function setTex(S) {
  if (!S.length) return "\\emptyset";
  if (S.length === 1 && S[0].a === -Infinity && S[0].b === Infinity) return "\\mathbb{R}";
  var parts = [], pts = [];
  function flush() { if (pts.length) { parts.push("\\{" + pts.join(", ") + "\\}"); pts = []; } }
  S.forEach(function (p) {
    if (p.a === p.b) { pts.push(fmtNum(p.a)); return; }
    flush();
    parts.push((p.ac ? "[" : "(") + fmtNum(p.a) + ", " + fmtNum(p.b) + (p.bc ? "]" : ")"));
  });
  flush();
  return parts.join(" \\cup ");
}
// Every endpoint of A and B, plus points between them: where two sets differ,
// one of these points (or a nice number) shows it.
function witnessIn(A, B, pred) {
  var cands = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 0.5, -0.5, 1.5, -1.5, 7, -7, 8, -8, 10, -10, 20, -20, 100, -100];
  var ends = [];
  A.concat(B).forEach(function (p) { if (isFinite(p.a)) ends.push(p.a); if (isFinite(p.b)) ends.push(p.b); });
  ends.sort(function (x, y) { return x - y; });
  ends.forEach(function (e, i) {
    cands.push(e);
    if (i + 1 < ends.length) cands.push((e + ends[i + 1]) / 2);
  });
  if (ends.length) { cands.push(ends[0] - 1); cands.push(ends[ends.length - 1] + 1); }
  for (var i = 0; i < cands.length; i++) if (pred(cands[i])) return cands[i];
  return null;
}

/* ---- solution set of a relation in one variable (numerically) ---- */
var GRID_N = 4800, GRID_LO = -60, GRID_STEP = 120 / GRID_N;
function gx(i) { return (i - GRID_N / 2) / (GRID_N / 120); }

function holds(op, l, r) {
  if (!isFinite(l) || !isFinite(r)) return false;
  var eq = Math.abs(l - r) <= 1e-9 * Math.max(1, Math.abs(l), Math.abs(r));
  switch (op) {
    case "<": return l < r && !eq;
    case "<=": return l < r || eq;
    case ">": return l > r && !eq;
    case ">=": return l > r || eq;
    case "=": return eq;
    case "!=": return !eq;
  }
  return false;
}
function chainHolds(d, env, skipNe) {
  var vals = d.parts.map(function (p) { return ev(p, env); });
  if (vals.some(function (v) { return !isFinite(v); })) return false;
  for (var i = 0; i < d.ops.length; i++) {
    if(d.ops[i]==="and")continue;
    if (skipNe && d.ops[i] === "!=") continue;
    if (!holds(d.ops[i], vals[i], vals[i + 1])) return false;
  }
  return true;
}
function snap(b) {
  var q, p;
  for (q = 1; q <= 12; q++) { p = Math.round(b * q); if (Math.abs(b - p / q) < 1e-7) return p / q; }
  for (q = 1; q <= 12; q++) { p = Math.round(b / Math.PI * q); if (Math.abs(b - p * Math.PI / q) < 1e-7) return p * Math.PI / q; }
  for (var m = 2; m <= 50; m++) {
    var r = Math.sqrt(m);
    for (q = 1; q <= 6; q++) { p = Math.round(b * q / r); if (p !== 0 && Math.abs(b - p * r / q) < 1e-7) return p * r / q; }
  }
  return b;
}
function bisect(f, lo, hi, flo) {
  for (var k = 0; k < 64; k++) {
    var mid = (lo + hi) / 2;
    if (mid === lo || mid === hi) break;
    if (f(mid) === flo) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}
// Roots of h on the grid window: sign changes, plus touching zeros (double roots).
function rootsOf(h) {
  var vals = [], roots = [], i;
  for (i = 0; i <= GRID_N; i++) vals.push(h(gx(i)));
  function add(r) {
    r = snap(r);
    var v = h(r);
    if (!isFinite(v) || Math.abs(v) > 1e-7 * Math.max(1, Math.abs(r))) return;
    for (var j = 0; j < roots.length; j++) if (Math.abs(roots[j] - r) < 1e-7) return;
    roots.push(r);
  }
  for (i = 0; i <= GRID_N; i++) {
    var v = vals[i], x = gx(i);
    if (!isFinite(v)) continue;
    if (v === 0 || Math.abs(v) < 1e-12) { add(x); continue; }
    if (i < GRID_N && isFinite(vals[i + 1]) && (v > 0) !== (vals[i + 1] > 0) && vals[i + 1] !== 0) {
      var sg = v > 0;
      add(bisect(function (t) { var w = h(t); return isFinite(w) ? w > 0 : sg; }, x, gx(i + 1), sg));
    }
    // local minimum of |h| that may touch zero
    if (i > 0 && i < GRID_N && isFinite(vals[i - 1]) && isFinite(vals[i + 1]) &&
        Math.abs(v) <= Math.abs(vals[i - 1]) && Math.abs(v) <= Math.abs(vals[i + 1]) && Math.abs(v) < 0.05) {
      var lo = gx(i - 1), hi = gx(i + 1);
      for (var k = 0; k < 100; k++) {
        var m1 = lo + (hi - lo) / 3, m2 = hi - (hi - lo) / 3;
        if (Math.abs(h(m1)) < Math.abs(h(m2))) hi = m2; else lo = m1;
      }
      add((lo + hi) / 2);
    }
  }
  return roots.sort(function (a, b) { return a - b; });
}

// Runs of grid points where f holds, as pieces with exact (bisected, snapped) ends.
function gridRuns(f, minLen) {
  var out = [], t = [], i, runStart = -1;
  for (i = 0; i <= GRID_N; i++) t.push(f(gx(i)));
  function edge(i0, i1) {
    var b = snap(bisect(f, gx(i0), gx(i1), t[i0]));
    return { x: b, in: f(b) };
  }
  for (i = 0; i <= GRID_N + 1; i++) {
    var on = i <= GRID_N && t[i];
    if (on && runStart < 0) runStart = i;
    if (!on && runStart >= 0) {
      var e = i - 1;
      if (e - runStart + 1 >= minLen) {
        var left = runStart === 0 ? { x: -Infinity, in: false } : edge(runStart - 1, runStart);
        var right = e === GRID_N ? { x: Infinity, in: false } : edge(e + 1, e);
        out.push(piece(left.x, right.x, left.in, right.in));
      }
      runStart = -1;
    }
  }
  return out;
}

function solveChain(d, v, env) {
  var base = {};
  for (var k in env) base[k] = env[k];
  function at(x) { base[v] = x; return base; }
  var eqIdx = d.ops.indexOf("=");
  if (eqIdx >= 0) {
    // isolated roots, plus whole stretches where the equation holds (e.g. floor(x) = 3)
    var L = d.parts[eqIdx], R = d.parts[eqIdx + 1];
    var full = function (x) { return chainHolds(d, at(x)); };
    var rs = rootsOf(function (x) { return ev(L, at(x)) - ev(R, at(x)); });
    return normSet(gridRuns(full, 3).concat(rs.filter(full).map(function (x) { return piece(x, x, 1, 1); })));
  }
  var S = normSet(gridRuns(function (x) { return chainHolds(d, at(x), true); }, 1));
  // remove the isolated points excluded by "!="
  d.ops.forEach(function (op, j) {
    if (op !== "!=") return;
    var L2 = d.parts[j], R2 = d.parts[j + 1];
    rootsOf(function (x) { return ev(L2, at(x)) - ev(R2, at(x)); }).forEach(function (r) {
      S = subtractPoint(S, r);
    });
  });
  return S;
}
function subtractPoint(S, r) {
  var out = [];
  S.forEach(function (p) {
    if (setHas([p], r)) {
      if (p.a === p.b) return;
      out.push(piece(p.a, r, p.ac, false));
      out.push(piece(r, p.b, false, p.bc));
    } else out.push(p);
  });
  return normSet(out);
}
function solveSet(rel, v, env) {
  var all = [];
  rel.disj.forEach(function (d) {
    if (!d.ops.length) return;
    all = all.concat(solveChain(d, v, env || {}));
  });
  return normSet(all);
}

function intersectSets(A,B) {
  var out=[];
  A.forEach(function(p){B.forEach(function(q){
    var a=Math.max(p.a,q.a),b=Math.min(p.b,q.b);
    if(a<=b)out.push(piece(a,b,setHas([p],a)&&setHas([q],a),setHas([p],b)&&setHas([q],b)));
  });});return normSet(out);
}
// Conditions in set-builder answers: not binds before and, and before or.
// Keep this syntax tree separate from algebraic working-step chains.
Parser.prototype.conditionAtom = function () {
  if(this.is("not")){this.next();return {t:"not",a:this.conditionAtom()};}
  var start=this.i;
  try {
    var chain={parts:[this.expr()],ops:[]};
    while(this.is("rel")){chain.ops.push(this.next().v);chain.parts.push(this.expr());}
    if(chain.ops.length)return {t:"chain",chain:chain};
  } catch (_) { /* Parentheses may surround a condition rather than a number. */ }
  this.i=start;
  if(this.is("(")){this.next();var a=this.conditionOr();this.expect(")");return {t:"group",a:a};}
  throw new ParseError("כתבו תנאי, למשל \\(x>2\\).");
};
Parser.prototype.conditionAnd = function () {
  var n=this.conditionAtom();
  while(this.is("and")){this.next();n={t:"and",a:n,b:this.conditionAtom()};}
  return n;
};
Parser.prototype.conditionOr = function () {
  var n=this.conditionAnd();
  while(this.is("or")){this.next();n={t:"or",a:n,b:this.conditionAnd()};}
  return n;
};
function conditionVars(n,acc) {
  acc=acc||{};
  if(n.t==="chain")varsOf({t:"rel",disj:[n.chain]},acc);
  else {conditionVars(n.a,acc);if(n.b)conditionVars(n.b,acc);}
  return Object.keys(acc);
}
function conditionSet(n,v) {
  if(n.t==="chain")return solveChain(n.chain,v,{});
  var a=conditionSet(n.a,v);
  if(n.t==="group")return a;
  if(n.t==="not")return complement(a);
  var b=conditionSet(n.b,v);
  return n.t==="and"?intersectSets(a,b):normSet(a.concat(b));
}
function conditionTex(n,parent) {
  var rank={or:1,and:2,not:3,group:4,chain:4}[n.t],s;
  if(n.t==="chain")s=texChain(n.chain);
  else if(n.t==="group")s="\\left("+conditionTex(n.a)+"\\right)";
  else if(n.t==="not")s=logicTex("לא")+"\\quad "+conditionTex(n.a,rank);
  else if(n.t==="and"&&n.b.t==="not")s=conditionTex(n.a,rank)+"\\quad"+logicTex("ולא")+"\\quad "+conditionTex(n.b.a,3);
  else s=conditionTex(n.a,rank)+"\\quad"+logicTex(n.t==="and"?"וגם":"או")+"\\quad "+conditionTex(n.b,rank);
  return rank<(parent||0)?"\\left("+s+"\\right)":s;
}
/* ---- parsing a set written by the reader ---- */
Parser.prototype.startsSetBuilder = function () {
  var variable=this.peek(1),separator=this.peek(2);
  return this.is("{")&&variable&&variable.k==="var"&&separator&&["|",":","in"].indexOf(separator.k)>=0;
};
// A builder is one set term: its closing brace ends the condition, leaving
// any following union/intersection/difference for the surrounding expression.
Parser.prototype.readSetBuilder = function () {
  this.expect("{");var variable=this.expect("var").v,domain=false,condition=null;
  if(this.is("in")){this.next();this.expect("R");domain=true;}
  if(!domain||!this.is("}")){
    if(this.is(":"))this.next();else this.expect("|");
    condition=this.conditionOr();
    if(conditionVars(condition).some(function(v){return v!==variable;}))
      throw new ParseError("בתנאי צריך להשתמש באותו משתנה שמופיע לפני השומר.");
  }
  this.expect("}");return {variable:variable,domain:domain,condition:condition};
};
Parser.prototype.isBareSetCondition = function () {
  // Relations inside a builder do not turn the whole set expression into
  // a bare condition. Explicit set notation takes the set-parser route.
  var tokens=this.t.slice(this.i);
  return tokens.some(function(t){return t.k==="rel";})&&
    !tokens.some(function(t){return ["{","[","R","U","cap","\\"].indexOf(t.k)>=0;});
};
Parser.prototype.looksLikeInterval = function () {
  var depth = 0;
  for (var j = this.i; j < this.t.length; j++) {
    var k = this.t[j].k;
    if (k === "(" || k === "[" || k === "{") depth++;
    else if (k === ")" || k === "]" || k === "}") { depth--; if (depth === 0) return false; }
    else if (k === "," && depth === 1) return true;
  }
  return false;
};
Parser.prototype.endpoint = function () {
  var e = this.expr();
  if (hasVar(e)) throw new ParseError("בקצה של קטע צריך מספר, בלי משתנה.");
  var v = ev(e, {});
  if (isNaN(v)) throw new ParseError("אחד הקצוות אינו מספר מוגדר.");
  return v;
};
Parser.prototype.setTerm = function () {
  var p = this.peek();
  if (!p) throw new ParseError("הקבוצה נגמרה באמצע.");
  if ((p.k === "(" || p.k === "[") && this.looksLikeInterval()) {
    var open = this.next().k;
    var a = this.endpoint();
    this.expect(",");
    var b = this.endpoint();
    var c = this.next();
    if (!c || (c.k !== ")" && c.k !== "]")) throw new ParseError("חסר סוגר בסוף הקטע.");
    if (a === Infinity || b === -Infinity) throw new ParseError("בקטע, הקצה השמאלי קטן מהימני.");
    if ((open === "[" && a === -Infinity) || (c.k === "]" && b === Infinity))
      throw new ParseError("ליד ∞ הסוגר תמיד עגול.");
    if (a > b) throw new ParseError("בקטע, הקצה השמאלי צריך להיות קטן מהימני.");
    return [piece(a, b, open === "[", c.k === "]")];
  }
  if (p.k === "{") {
    if(this.startsSetBuilder()){
      var builder=this.readSetBuilder();
      return builder.condition?conditionSet(builder.condition,builder.variable):[piece(-Infinity,Infinity,false,false)];
    }
    this.next();
    var pts = [];
    if (!this.is("}")) {
      do {
        var v = this.endpoint();
        pts.push(piece(v, v, 1, 1));
      } while (this.is(",") && this.next());
    }
    this.expect("}");
    return normSet(pts);
  }
  if(p.k==="("&&this.peek(1)&&["R","{","[","("].indexOf(this.peek(1).k)>=0){
    this.next();var grouped=this.setExpression();this.expect(")");return grouped;
  }
  if (p.k === "R") {
    this.next();
    return [piece(-Infinity, Infinity, 0, 0)];
  }
  if (this.setNotationOnly) throw new ParseError("חסר סימון של קבוצה.");
  // an inequality written in x, e.g.  -1 <= x < 3
  var d = { parts: [this.expr()], ops: [] };
  while (this.is("rel")) { d.ops.push(this.next().v); d.parts.push(this.expr()); }
  if (!d.ops.length) {
    if (hasVar(d.parts[0])) throw new ParseError("כתבו קבוצה: קטע כמו <code>(1,3]</code>, רשימה כמו <code>{1,2}</code> או אי-שוויון כמו <code>x>2</code>.");
    var val = ev(d.parts[0], {});
    if (isNaN(val)) throw new ParseError("זה אינו מספר מוגדר.");
    return [piece(val, val, 1, 1)];
  }
  var vs = Object.keys(varsOf({ t: "rel", disj: [d] }));
  if (vs.length > 1) throw new ParseError("באי-השוויון מופיעים כמה משתנים.");
  return solveChain(d, vs[0] || "x", {});
};
Parser.prototype.setIntersection = function () {
  var out=this.setTerm();
  while(this.is("cap")||this.is("\\")||this.is("op","-")){
    var op=this.next(),right=this.setTerm();
    out=intersectSets(out,op.k==="cap"?right:complement(right));
  }
  return out;
};
Parser.prototype.setExpression = function () {
  var out=this.setIntersection();
  while(this.is("U")||this.is("or")){this.next();out=normSet(out.concat(this.setIntersection()));}
  return out;
};
function setBuilder(src) {
  try{
    var p=new Parser(tokenize(src));
    if(!p.startsSetBuilder())return null;
    var builder=p.readSetBuilder();return p.atEnd()?builder:null;
  }catch(_){return null;}
}
// Answer fields require set notation; algebraic work and plotting can still
// interpret conditions. Check every term, including inside set operations.
function hasSetNotation(src) {
  try {
    var p = new Parser(tokenize(src));
    p.setNotationOnly = true;
    p.setExpression();
    return p.atEnd();
  } catch (_) { return false; }
}
function parseSet(src) {
  var p = new Parser(tokenize(src));
  if (p.atEnd()) throw new ParseError("השדה ריק.");
  if (p.is("var") && p.peek(1) && p.peek(1).k === "in") { p.next(); p.next(); }
  if(p.isBareSetCondition()){
    var condition=p.conditionOr(),variables=conditionVars(condition);
    if(!p.atEnd())throw new ParseError("לא הצלחתי לקרוא את סוף התנאי.");
    if(variables.length>1)throw new ParseError("בתנאי מופיעים כמה משתנים.");
    return conditionSet(condition,variables[0]||"x");
  }
  // a bare list "3, -2"
  var bare = true, depth = 0, comma = false;
  p.t.forEach(function (tk) {
    if (tk.k === "(" || tk.k === "[" || tk.k === "{" || tk.k === "|") depth++;
    if (tk.k === ")" || tk.k === "]" || tk.k === "}") depth--;
    if (tk.k === "," && depth === 0) comma = true;
    if (tk.k === "rel" || tk.k === "U" || tk.k === "or" || tk.k === "R") bare = false;
  });
  var S;
  if (comma && bare && !p.is("(") && !p.is("[") && !p.is("{")) {
    S = [];
    do { var v = p.endpoint(); S.push(piece(v, v, 1, 1)); } while (p.is(",") && p.next());
  } else {
    S = p.setExpression();
  }
  if (!p.atEnd()) throw new ParseError("לא הצלחתי לקרוא את סוף הקבוצה.");
  return normSet(S);
}

// Typeset the entered set expression, not its evaluated interval decomposition.
// Keep the student's order, operations, endpoints and numeric expressions.
function setInputTex(src) {
  parseSet(src); // Validate without using the evaluated result for display.
  if (src.trim() === "∅") return "\\emptyset";
  var p = new Parser(tokenize(src)), prefix = "";
  if (p.is("var") && p.peek(1) && p.peek(1).k === "in") { prefix = p.next().v + "\\in "; p.next(); }
  if(p.isBareSetCondition())return prefix+conditionTex(p.conditionOr());
  function term() {
    if ((p.is("(") || p.is("[")) && p.looksLikeInterval()) {
      var open = p.next().k, a = tex(p.expr()); p.expect(",");
      var b = tex(p.expr()), close = p.next().k;
      return "\\left" + open + a + ", " + b + "\\right" + close;
    }
    if (p.is("{")) {
      if(p.startsSetBuilder()){
        var builder=p.readSetBuilder();
        return "\\left\\{"+builder.variable+(builder.domain?"\\in\\mathbb{R}":"")+
          (builder.condition?"\\mid "+conditionTex(builder.condition):"")+"\\right\\}";
      }
      p.next(); var entries = [];
      if (!p.is("}")) do { entries.push(tex(p.expr())); } while (p.is(",") && p.next());
      p.expect("}");
      return "\\left\\{" + entries.join(", ") + "\\right\\}";
    }
    if (p.is("R")) {
      p.next();return "\\mathbb{R}";
    }
    if(p.is("(")&&p.peek(1)&&["R","{","[","("].indexOf(p.peek(1).k)>=0){p.next();var group=union();p.expect(")");return "\\left("+group+"\\right)";}
    var d = {parts:[p.expr()], ops:[]};
    while (p.is("rel")) { d.ops.push(p.next().v); d.parts.push(p.expr()); }
    return texChain(d);
  }
  function intersection(){
    var out=term();
    while(p.is("cap")||p.is("\\")||p.is("op","-")){var op=p.next();out+=(op.k==="cap"?"\\cap ":"\\setminus ")+term();}
    return out;
  }
  function union(){
    var out=intersection();
    while(p.is("U")||p.is("or")||p.is(",")){var op=p.next().k;out+=(op==="U"?"\\cup ":op==="or"?"\\quad"+logicTex("או")+"\\quad ":", ")+intersection();}
    return out;
  }
  return prefix + union();
}

/* ======================================================================== */
/* 4. Comparing answers                                                     */
/* ======================================================================== */

function rng(seed) { var s = seed || 12345; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
function sampleEnvs(vars, positive, count) {
  var r = rng(97), out = [], fixed = [2.31, -1.37, 0.73, 3.62, -2.84, 1.19, -0.46, 4.53, 0.27, -3.91, 5.66, -4.48,
    1.83, -0.88, 2.97, 0.41, -5.27, 6.38, -6.71, 7.93];
  count = count || 40;
  for (var i = 0; i < count; i++) {
    var env = {};
    vars.forEach(function (v, j) {
      var x = i < fixed.length ? fixed[(i + 7 * j) % fixed.length] : (r() * 20 - 10);
      if (positive && positive.indexOf(v) >= 0) x = Math.abs(x) + 0.05;
      env[v] = x;
    });
    out.push(env);
  }
  return out;
}
function niceEnvs(vars, positive) {
  var vals = [2, 1, 3, -1, 0, -2, 4, 5, -3, 10, 0.5];
  if (vars.length !== 1) return [];
  return vals.filter(function (x) { return !(positive && positive.indexOf(vars[0]) >= 0 && x <= 0); })
    .map(function (x) { var e = {}; e[vars[0]] = x; return e; });
}
function envText(env) {
  return Object.keys(env).map(function (k) { return "\\(" + k + " = " + fmtNum(env[k]) + "\\)"; }).join(", ");
}

// ref: the reference expression (the answer, or the previous line).
function compareExpr(ref, got, vars, positive, integers) {
  if(hasSequenceTerm(ref)||hasSequenceTerm(got)){
    var symbolic=sequenceSymbolicPair(ref,got,{vars:vars,positive:positive||[]});
    return compareExpr(symbolic.left,symbolic.right,symbolic.cfg.vars,positive,integers);
  }
  var envs = sampleEnvs(vars, positive), both = 0, bad = null, gotMissing = null;
  if (integers && integers.length) envs.forEach(function (env) {
    integers.forEach(function (v) {
      if (!(v in env)) return;
      env[v] = Math.round(env[v]);
      if (positive && positive.indexOf(v) >= 0) env[v] = Math.max(1, env[v]);
    });
  });
  for (var i = 0; i < envs.length; i++) {
    var a = ev(ref, envs[i]), b = ev(got, envs[i]);
    if (isFinite(a) && isFinite(b)) {
      both++;
      if (!close(a, b, 1e-7)) { bad = envs[i]; break; }
    } else if (isFinite(a) && !isFinite(b) && !gotMissing) gotMissing = envs[i];
  }
  if (!bad) {
    if (gotMissing && both < 4) return { ok: false, why: "domain", env: gotMissing };
    if (both === 0) return { ok: false, why: "undefined" };
    return { ok: true, gotMissing: gotMissing };
  }
  var nice = niceEnvs(vars, positive).filter(function (env) {
    return !(integers && integers.some(function (v) { return v in env && !Number.isInteger(env[v]); }));
  });
  for (var j = 0; j < nice.length; j++) {
    var a2 = ev(ref, nice[j]), b2 = ev(got, nice[j]);
    if (isFinite(a2) && isFinite(b2) && !close(a2, b2, 1e-7)) { bad = nice[j]; break; }
  }
  return { ok: false, why: "value", env: bad, refVal: ev(ref, bad), gotVal: ev(got, bad) };
}

function guessKind(ans) {
  var s = normalize(ans);
  if (/[{}]|\bU\b|\bR\b|[<>]|!=|\bor\b/.test(s)) return "set";
  if (/^\s*[(\[]/.test(s) && /,/.test(s)) return "set";
  var vs;
  try { vs = Object.keys(varsOf(parseExpr(s))); } catch (e) { return "num"; }
  return vs.length ? "expr" : "num";
}
function checkComposition(target,outer,inner){
  if(!outer.trim()||!inner.trim())return {ok:false,empty:true,msg:"כתבו את שתי הפונקציות, f ו־g."};
  var f=parseExpr(outer),g=parseExpr(inner),ref=parseExpr(target);
  if(Object.keys(varsOf(f)).concat(Object.keys(varsOf(g))).some(function(v){return v!=="x";}))throw new ParseError("כתבו את f ואת g כביטויים במשתנה x.");
  function substitute(n){
    if(n.t==="var"&&n.n==="x")return g;
    var next=Object.assign({},n);["a","b","n","base"].forEach(function(k){if(n[k]&&typeof n[k]==="object")next[k]=substitute(n[k]);});return next;
  }
  var composed=substitute(f),checked=0,samples=niceEnvs(["x"],[]).concat(sampleEnvs(["x"],[]));
  for(var i=0;i<samples.length;i++){
    var x=samples[i].x,a=ev(ref,{x:x}),gx=ev(g,{x:x}),b=isFinite(gx)?ev(f,{x:gx}):NaN;
    if(isFinite(a)!==isFinite(b))return {ok:false,node:composed,msg:"תחומי ההגדרה אינם מתאימים. בדקו את ההרכבה עבור \\(x="+fmtNum(x)+"\\)."};
    if(!isFinite(a))continue;checked++;
    if(!close(a,b,1e-7))return {ok:false,node:composed,msg:"ההרכבה עדיין אינה הפונקציה המבוקשת. עבור \\(x="+fmtNum(x)+"\\) מתקבל \\(f(g(x))="+fmtNum(b)+"\\), במקום \\("+fmtNum(a)+"\\)."};
  }
  return checked?{ok:true,node:composed,msg:"✓ נכון! ההרכבה של הפונקציות שבחרתם נותנת את הפונקציה המבוקשת."}:{ok:false,node:composed,msg:"לא ניתן לבדוק את ההרכבה בתחום הזה. בדקו את הביטויים ואת תחומי ההגדרה."};
}

// Returns {ok, msg, near, partial} for one blank. opts: {form, positive}.
function checkAnswer(kind, ans, input, vars, opts) {
  var r = checkValue(kind, ans, input, vars, opts || {});
  if(r.ok&&kind==="set"){
    var bareValues=false;
    try{bareValues=splitList(input).every(function(s){var n=parseExpr(s);return !hasVar(n)&&isFinite(ev(n,{}));});}catch(_){}
    if(bareValues)return {ok:false,partial:true,msg:"הערכים נכונים. כדי לכתוב קבוצה, הקיפו את איבריה בסוגריים מסולסלים \\(\\{\\ \\}\\). אפשר להשתמש גם בסימון קטעים או קרניים, כשזה מתאים לקבוצה."};
    // form="abs" explicitly asks for an absolute-value condition, not a set.
    if (!(opts && opts.form === "abs") && !hasSetNotation(input))
      return {ok:false,partial:true,msg:"התשובה מתארת את הקבוצה הנכונה, אבל חסר סימון של קבוצה. כתבו בשיטת השומר, למשל \\(\\{x\\mid x>2\\}\\), או בסימון קטעים וקרניים, למשל \\((2,\\infty)\\)."};
  }
  if (r.ok && opts && opts.form) {
    var f = checkForm(opts.form, ans, input);
    if (f) return { ok: false, partial: true, msg: f };
  }
  if (r.ok && opts && opts.calculation) {
    var expectedCalc=typeof opts.calculation==="string"?parseExpr(opts.calculation):opts.calculation;
    if(!calculationMatches(expectedCalc,parseExpr(input),true))
      return {ok:false,partial:true,msg:"הערך נכון, אבל החישוב אינו מתאים להצבה המבוקשת. ההצבה היא \\("+tex(expectedCalc)+"\\); כתבתם \\("+tex(parseExpr(input))+"\\)."};
  }
  if(r.ok&&kind==="num"&&!(opts&&opts.allowExpression===true)&&!finishedNumber(parseExpr(input)))
    return {ok:false,partial:true,msg:"הערך נכון, אבל החישוב עדיין לא הושלם. כתבו את התוצאה כמספר או כשבר מצומצם."};
  return r;
}
// A numeric answer is a result, not another calculation. Exact symbolic
// answers are enabled explicitly by the author with allow-expression="true".
function finishedNumber(n) {
  function literal(p){return p.t==="num"||p.t==="inf";}
  function signed(p){return literal(p)||p.t==="neg"&&literal(p.a);}
  if(signed(n))return true;
  if(n.t==="neg")n=n.a;
  if(n.t!=="div"||!signed(n.a)||!signed(n.b))return false;
  var a=ev(n.a,{}),b=ev(n.b,{});
  if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||Math.abs(b)<=1)return false;
  a=Math.abs(a);b=Math.abs(b);
  while(b){var rest=a%b;a=b;b=rest;}
  return a===1;
}
// Preserve the operations of the substitution; parentheses and factor order
// may differ, and proper subexpressions may already have been calculated.
function calculationMatches(expected,got,top) {
  if(!expected||!got)return false;
  if(!top && finishedNumber(got) && !hasVar(expected))
    return close(ev(expected,{}),ev(got,{}),1e-10);
  if(expected.t!==got.t)return false;
  if(expected.t==="num")return close(expected.v,got.v,1e-12);
  if(expected.t==="var")return expected.n===got.n;
  if(expected.t==="add"||expected.t==="mul"){
    function flat(n,t){return n.t===t?flat(n.a,t).concat(flat(n.b,t)):[n];}
    var a=flat(expected,expected.t),b=flat(got,got.t);
    if(a.length!==b.length)return false;
    function pair(i,left){if(i===a.length)return true;return left.some(function(n,j){return calculationMatches(a[i],n,false)&&pair(i+1,left.slice(0,j).concat(left.slice(j+1)));});}
    return pair(0,b);
  }
  return ["a","b","n","base","f"].every(function(k){
    // Ordinary functions have a null base; it is metadata, not an expression.
    if(expected[k]===null||got[k]===null)return expected[k]===got[k];
    if(typeof expected[k]==="object"||typeof got[k]==="object")return calculationMatches(expected[k],got[k],false);
    return expected[k]===got[k];
  });
}
var FORM_MSG = {
  frac: "הערך נכון, אבל כתבו אותו כשבר, למשל \\(\\frac{3}{4}\\).",
  product: "הערך נכון, אבל כתבו אותו כמכפלה של גורמים.",
  simple: "הערך נכון, אבל אפשר לפשט עוד.",
  abs: "הקבוצה נכונה, אבל כתבו אותה בעזרת ערך מוחלט.",
  interval: "הקבוצה נכונה, אבל כתבו אותה בסימון של קטעים, למשל \\((1,3]\\).",
  builder: "הקבוצה נכונה, אבל כתבו אותה בשיטת השומר, למשל \\(\\{x\\mid x>2\\}\\).",
  finite: "הקבוצה נכונה, אבל רשמו את איבריה בתוך סוגריים מסולסלים, למשל \\(\\{1,3\\}\\)."
};
function checkForm(form, ans, input) {
  var s = normalize(input).replace(/\s+/g, "");
  if (form === "frac") {
    // Read the mathematical structure, including grouping inserted by the editor.
    // Parentheses around a numerator do not stop it being a fraction.
    var fraction;
    try { fraction = parseExpr(input); } catch (e) { return FORM_MSG.frac; }
    while (fraction.t === "neg") fraction = fraction.a;
    function integerLiteral(n) {
      while (n.t === "neg") n = n.a;
      return n.t === "num" && /^\d+$/.test(n.s) ? n.v : null;
    }
    if (integerLiteral(fraction) !== null) return null;
    if (fraction.t !== "div") return FORM_MSG.frac;
    var numerator = integerLiteral(fraction.a), denominator = integerLiteral(fraction.b);
    if (numerator === null || denominator === null || !denominator) return FORM_MSG.frac;
    var gcd = function (a, b) { return b ? gcd(b, a % b) : a; };
    return gcd(numerator, denominator) > 1 ? "הערך נכון, אבל אפשר לצמצם את השבר." : null;
  }
  if (form === "abs") return /\||abs/.test(s) ? null : FORM_MSG.abs;
  if (form === "builder") return setBuilder(input) ? null : FORM_MSG.builder;
  if (form === "finite") return /^\{[^{}]*\}$/.test(s) && !setBuilder(input) ? null : FORM_MSG.finite;
  if (form === "interval") {
    if (s === "{}") return null;
    var p = new Parser(tokenize(input));
    try {
      do {
        if (!(p.is("(") || p.is("[")) || !p.looksLikeInterval()) return FORM_MSG.interval;
        p.setTerm();
      } while (p.is("U") && p.next());
      return p.atEnd() ? null : FORM_MSG.interval;
    } catch (_) { return FORM_MSG.interval; }
  }
  var n;
  try { n = parseExpr(input); } catch (e) { return null; }
  if (form === "calculation") {
    while (n.t === "neg") n = n.a;
    return finishedNumber(n) ? "התוצאה נכונה. בשדה הזה כתבו את החישוב שהוביל אליה, בלי לפשט אותו; את התוצאה כתבו בשדה הבא." : null;
  }
  if (form === "product") { while (n.t === "neg") n = n.a; return n.t === "mul" ? null : FORM_MSG.product; }
  if (form === "simple") return nodes(n) <= nodes(parseExpr(ans)) ? null : FORM_MSG.simple;
  return null;
}
// The terms of a list, written with commas: "1, 1, 2, 3" (kind="list", for the first terms
// of a sequence). The order matters; each term is any number expression.
function splitList(src) {
  return String(src).split(",").map(function (t) { return t.trim(); }).filter(function (t, i, all) { return t || i < all.length - 1; });
}
// A sufficient natural cutoff is not unique. Compare the authored floor cutoff
// with the student's floor expression exactly; finite samples never certify it.
// The authored reference is known to be natural on the domain in the question.
function checkSufficientCutoff(reference,input,vars,opts){
  var ref=parseExpr(reference),got=parseExpr(input),positive=(opts.positive||[]).map(function(v){return v.toLowerCase();});
  var allowed=(vars||Object.keys(varsOf(ref))).map(function(v){return v.toLowerCase();});
  if(Object.keys(varsOf(got)).some(function(v){return allowed.indexOf(v)<0;}))
    return {ok:false,msg:"הסף יכול להיות תלוי רק בפרמטרים הנתונים, ולא באינדקס הסדרה."};
  var facts=Object.create(null);positive.forEach(function(v){facts[v]=">";});
  function defined(n){
    if(n.t==="fn"&&n.f==="floor")return defined(n.a);
    if(n.t==="fn"&&(n.f==="log"||n.f==="ln")){
      var base=n.f==="ln"?Math.E:ev(n.base||algebraNumber(10),{});
      return base>0&&base!==1&&defined(n.a)&&algebraSigns(n.a,facts).every(function(s){return s>0;});
    }
    if(["add","sub","mul","neg"].indexOf(n.t)>=0)return defined(n.a)&&(!n.b||defined(n.b));
    return algebraDefined(n,facts);
  }
  if(!defined(got))return {ok:false,msg:"לא ניתן לאמת שהביטוי מוגדר בכל תחום הפרמטרים הנתון."};
  // Recognize a*floor(E)+b with integer a,b, including reordered/expanded sums.
  function affine(n){
    var q=exactFraction(n);if(q)return q[1]===1?{a:0,b:q[0],argument:null}:null;
    if(n.t==="fn"&&n.f==="floor")return {a:1,b:0,argument:n.a};
    if(n.t==="neg"){var x=affine(n.a);return x&&{a:-x.a,b:-x.b,argument:x.argument};}
    if(["add","sub","mul"].indexOf(n.t)<0)return null;
    var x=affine(n.a),y=affine(n.b);if(!x||!y)return null;
    if(n.t==="mul"){
      if(x.a&&y.a)return null;
      return {a:x.a*y.b+y.a*x.b,b:x.b*y.b,argument:x.argument||y.argument};
    }
    if(x.a&&y.a&&!exactIdentity(x.argument,y.argument,positive).ok)return null;
    var sign=n.t==="sub"?-1:1;
    return {a:x.a+sign*y.a,b:x.b+sign*y.b,argument:x.argument||y.argument};
  }
  function nonnegativeDifference(a,b){
    if(exactIdentity(a,b,positive).ok)return true;
    var gap=simplifyAlgebra(algebraBinary("sub",a,b),facts,true),signs=algebraSigns(gap,facts);
    if(signs.length&&signs.every(function(s){return s>=0;}))return true;
    var terms=Object.create(null);
    function collect(n,sign){
      if(n.t==="add"||n.t==="sub"){collect(n.a,sign);collect(n.b,n.t==="sub"?-sign:sign);return;}
      if(n.t==="neg"){collect(n.a,-sign);return;}
      var q=exactFraction(n),base=null;
      if(!q&&n.t==="div"&&exactFraction(n.a)){q=exactFraction(n.a);base=algebraBinary("div",algebraNumber(1),n.b);}
      if(!q&&n.t==="mul"&&exactFraction(n.a)){q=exactFraction(n.a);base=n.b;}
      if(!q){q=[1,1];base=n;}
      var key=base?expressionSource(base):"constant",old=terms[key],coefficient=[sign*q[0],q[1]];
      terms[key]={base:base,q:old?fractionOp(old.q,coefficient,"add"):coefficient};
    }
    collect(gap,1);
    return Object.keys(terms).every(function(k){var t=terms[k];return t.q&&(t.q[0]===0||(t.base?algebraSigns(t.base,facts):[1]).every(function(sign){return sign*t.q[0]>=0;}));});
  }
  var r=affine(ref),g=affine(got);
  // g = k*r + d, k>=1, d>=0, or a larger floor argument with those coefficients.
  // Since r>=1 on the stated domain, this also proves positivity of g.
  if(r&&g&&r.a>0&&g.a>=r.a&&Number.isSafeInteger(g.a)&&Number.isSafeInteger(g.b)&&
     g.a%r.a===0&&g.b>=(g.a/r.a)*r.b&&g.argument&&
     nonnegativeDifference(g.argument,r.argument))return {ok:true};
  return {ok:false,msg:"לא ניתן לאמת שזהו סף טבעי מספיק לכל ערכי הפרמטרים. אפשר להשתמש בסף המוצג בפתרון, להוסיף לו מספר טבעי או לכפול אותו במספר טבעי חיובי."};
}
function checkValue(kind, ans, input, vars, opts) {
  input = String(input || "").trim();
  if (!input) return { ok: false, empty: true, msg: "עוד לא כתבתם תשובה." };
  if(opts&&opts.sufficientCutoff)return checkSufficientCutoff(opts.sufficientCutoff,input,vars,opts);
  if(kind==="text"){
    function plain(s){return String(s).replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,"").replace(/[־–—-]/g," ").replace(/\s+/g," ").trim().replace(/[.!?]+$/,"").trim();}
    return plain(input)===plain(ans)?{ok:true}:{ok:false,msg:"לא נכון. נסו שוב."};
  }
  if (kind === "letter-order") {
    // These are point labels, not variables to evaluate (in particular, e).
    var order = normalize(input).replace(/\s+/g, "");
    var expected = ans.replace(/\s+/g, "").split("<");
    if (!/^[a-z](?:<[a-z])*$/.test(order))
      return { ok:false, msg:"כתבו את האותיות מהקטן לגדול, עם הסימן \\(<\\) ביניהן." };
    var letters = order.split("<");
    if (letters.some(function (c) { return expected.indexOf(c) < 0; }))
      return { ok:false, msg:"השתמשו רק באותיות שמופיעות בציור." };
    if (new Set(letters).size !== letters.length)
      return { ok:false, msg:"כל אות צריכה להופיע פעם אחת." };
    for (var oi = 0; oi < letters.length; oi++) {
      if (letters[oi] !== expected[oi])
        return { ok:false, msg:"בדקו את הסדר לפי מיקום הנקודות: המספר הקטן יותר נמצא משמאל." };
    }
    if (letters.length < expected.length)
      return { ok:false, partial:true, msg:"עד כאן נכון. המשיכו עד שכל האותיות יופיעו." };
    return { ok:true };
  }
  if (kind === "list") {
    var want = splitList(ans).map(function (t) { return ev(parseExpr(t), {}); }), gotL = [];
    var parts = splitList(input);
    for (var li = 0; li < parts.length; li++) {
      var gvL;
      try { gvL = ev(parseExpr(parts[li]), {}); } catch (e) {
        return { ok: false, msg: (parts[li] ? "את האיבר ה-" + (li + 1) + " לא הצלחתי לקרוא. " : "יש כאן פסיק בלי איבר. ") +
          "כותבים את האיברים מופרדים בפסיקים, למשל <code>1, 2, 3</code>." };
      }
      if (isNaN(gvL)) return { ok: false, msg: "האיבר ה-" + (li + 1) + " אינו מספר." };
      gotL.push(gvL);
    }
    for (var lj = 0; lj < Math.min(want.length, gotL.length); lj++) {
      if (!close(want[lj], gotL[lj], 1e-9)) {
        return { ok: false, msg: "האיבר ה-" + (lj + 1) + " אינו נכון." + (lj ? " כל האיברים שלפניו נכונים." : "") };
      }
    }
    if (gotL.length < want.length) return { ok: false, partial: true, msg: "עד כאן נכון, אבל צריך " + want.length + " איברים, וכתבתם " + gotL.length + "." };
    if (gotL.length > want.length) return { ok: false, msg: "כתבתם " + gotL.length + " איברים, וצריך רק " + want.length + "." };
    return { ok: true };
  }
  if (kind === "set") {
    var A = parseSet(ans), G;
    try { G = parseSet(input); } catch (e) { return { ok: false, msg: errMsg(e) + " כתבו למשל <code>(-2,3]</code> או <code>[1,inf)</code> או <code>{1,2}</code>." }; }
    if (setEq(A, G)) return { ok: true };
    var finite = A.every(function (p) { return p.a === p.b; }) && G.every(function (p) { return p.a === p.b; });
    if (finite) {
      var miss = A.filter(function (p) { return !setHas(G, p.a); }), extra = G.filter(function (p) { return !setHas(A, p.a); });
      if (miss.length && !extra.length) return { ok: false, msg: miss.length === 1 ? "חסר איבר אחד." : "חסרים " + miss.length + " איברים." };
      if (extra.length && !miss.length) return { ok: false, msg: "יש כאן איבר שאינו שייך: \\(" + fmtNum(extra[0].a) + "\\)." };
      return { ok: false, msg: "לא בדיוק: \\(" + fmtNum((extra[0] || miss[0]).a) + "\\) " + (extra.length ? "אינו שייך לקבוצה." : "חסר.") };
    }
    if (sameEnds(A, G)) return { ok: false, msg: "נקודות הקצה נכונות. בדקו בכל קצה אם הוא שייך (סוגר מרובע) או לא (סוגר עגול)." };
    if (setEq(complement(A), G)) return { ok: false, msg: "כתבתם בדיוק את המספרים שאינם בקבוצה. בדקו את כיוון אי-השוויון." };
    var w = witnessIn(A, G, function (x) { return setHas(A, x) !== setHas(G, x); });
    if (w !== null) {
      var inA = setHas(A, w);
      return { ok: false, msg: "לא בדיוק: המספר \\(" + fmtNum(w) + "\\) " + (inA ? "צריך להיות בקבוצה, ואצלכם הוא חסר." : "אינו שייך לקבוצה, ואצלכם הוא מופיע.") };
    }
    return { ok: false, msg: "הקבוצה שלכם שונה מהתשובה." };
  }
  var ref = parseExpr(ans), got;
  try { got = parseExpr(input); } catch (e) {
    try { parseRelation(input); return { ok: false, msg: "כאן צריך ביטוי או מספר, בלי סימן שוויון או אי-שוויון." }; } catch (e2) { /* fall through */ }
    return { ok: false, msg: errMsg(e) };
  }
  if (kind === "num") {
    var gv = Object.keys(varsOf(got));
    if (gv.length) return { ok: false, msg: "כאן צריך מספר, בלי המשתנה \\(" + gv[0] + "\\)." };
    var a = ev(ref, {}), b = ev(got, {});
    if(opts.minAnswer!=null || opts.maxAnswer!=null){
      if(!isFinite(b))return {ok:false,msg:"כתבו מספר סופי."};
      if(opts.integerAnswer&&(!Number.isSafeInteger(b)||b<1))return {ok:false,msg:"האינדקס צריך להיות מספר טבעי חיובי."};
      if(opts.minAnswer!=null&&b<ev(parseExpr(String(opts.minAnswer)),{}))
        return {ok:false,msg:opts.integerAnswer?"האינדקס קטן מדי. בדקו שהאי־שוויון מתקיים לכל האיברים החל מהאינדקס שבחרתם.":"החסם קטן מדי. בחרו חסם מלעיל גדול מספיק."};
      if(opts.maxAnswer!=null&&b>ev(parseExpr(String(opts.maxAnswer)),{}))
        return {ok:false,msg:"החסם גדול מדי. בחרו חסם מלרע קטן מספיק."};
      return {ok:true};
    }
    if (isNaN(b)) return { ok: false, msg: "הביטוי שכתבתם אינו מוגדר (למשל חילוק באפס, או שורש של מספר שלילי)." };
    if (close(a, b, 1e-9)) return { ok: true };
    if (close(a, -b, 1e-9) && a !== 0) return { ok: false, msg: "כמעט! בדקו את הסימן." };
    if (Math.abs(a - b) <= 0.006 * Math.max(1, Math.abs(a))) return { ok: false, near: true, msg: "קרוב מאוד, אבל זה קירוב. כתבו ערך מדויק (שבר, שורש, \\(\\pi\\) או \\(e\\))." };
    if (a !== 0 && close(a * b, 1, 1e-9)) return { ok: false, msg: "קיבלתם את ההופכי של התשובה." };
    return { ok: false, msg: "לא נכון. נסו שוב." };
  }
  // expression
  var refVars = Object.keys(varsOf(ref)), gotVars = Object.keys(varsOf(got));
  // The expression lexer normalizes Latin variable names to lowercase. Keep
  // authored controls (e.g. L for a limit) intact but normalize their metadata
  // before comparing parsed variables and evaluating the domain assumptions.
  var allowed = (vars && vars.length ? vars : refVars).map(function(v){return v.toLowerCase();});
  var stray = gotVars.filter(function (v) { return allowed.indexOf(v) < 0; });
  if (stray.length) return { ok: false, msg: "המשתנה \\(" + stray[0] + "\\) לא אמור להופיע כאן. השתמשו ב-\\(" + allowed.join(", ") + "\\)." };
  // An explicit finite-data task asks for a formula fitting the given terms,
  // not an identity with the author's chosen continuation.
  if (opts.checkAt && allowed.length === 1) {
    var samples = opts.checkAt.split(",").map(Number), variable = allowed[0];
    for (var si = 0; si < samples.length; si++) {
      var env = {}; env[variable] = samples[si];
      var expected = ev(ref, env), actual = ev(got, env);
      if (!isFinite(actual)) return {ok:false,msg:"הביטוי אינו מוגדר עבור " + envText(env) + "."};
      if (!close(expected, actual, 1e-9))
        return {ok:false,msg:"עבור " + envText(env) + " מתקבל \\(" + fmtNum(actual) +
          "\\), אבל האיבר הנתון הוא \\(" + fmtNum(expected) + "\\)."};
    }
    return {ok:true};
  }
  var r = compareExpr(ref, got, allowed.length ? allowed : ["x"], (opts.positive||[]).map(function(v){return v.toLowerCase();}), (opts.integers||[]).map(function(v){return v.toLowerCase();}));
  if (r.ok) return { ok: true };
  if (r.why === "value" && r.env) return { ok: false, msg: "לא בדיוק. עבור " + envText(r.env) + " הביטוי שלכם שווה \\(" + fmtNum(r.gotVal) + "\\), אבל צריך לקבל \\(" + fmtNum(r.refVal) + "\\)." };
  return { ok: false, msg: "הביטוי שלכם אינו שווה לתשובה." };
}
function errMsg(e) { return e instanceof ParseError ? e.message : "לא הצלחתי לקרוא את מה שכתבתם."; }

/* ======================================================================== */
/* 6. The page: widgets                                                     */
/* ======================================================================== */

// What has been typed so far, read as far as it goes: the whole input; else the input
// with its open brackets closed; else the longest beginning that parses. A cut never
// splits a word, and never leaves a half-typed function name ("sqr" is not s·q·r).
// The closing brackets an unfinished input still needs, innermost first: "(x-1)(x^2" -> ")",
// "[1,3" -> "]", "{1,2" -> "}", "|x-4" -> "|". (An interval may close "[" with ")"; any closer pops.)
function closeBrackets(str) {
  var stack = [], CLOSE = { "(": ")", "[": "]", "{": "}", "|": "|" };
  for (var i = 0; i < str.length; i++) {
    var ch = str[i];
    if (ch === "(" || ch === "[" || ch === "{") stack.push(ch);
    else if (ch === ")" || ch === "]" || ch === "}") stack.pop();
    else if (ch === "|") { if (stack[stack.length - 1] === "|") stack.pop(); else stack.push("|"); }
  }
  return stack.reverse().map(function (c) { return CLOSE[c]; }).join("");
}
function parsedSoFar(v, parse) {
  function attempt(str) { try { return parse(str); } catch (e) { return null; } }
  function halfName(str) {
    var w = /[A-Za-z]{2,}$/.exec(str);
    return !!w && NAMES.some(function (f) { return f !== w[0].toLowerCase() && f.indexOf(w[0].toLowerCase()) === 0; });
  }
  for (var n = v.length; n > 0; n--) {
    if (n < v.length && /[A-Za-z]/.test(v[n - 1]) && /[A-Za-z]/.test(v[n])) continue;
    var str = v.slice(0, n).replace(/\s+$/, "");
    if (!str || halfName(str)) continue;
    var node = attempt(str);
    if (node) return { node: node, whole: n === v.length };
    var closers = closeBrackets(str);
    if (closers) {
      node = attempt(str + closers);
      if (node) return { node: node, whole: false };
    }
  }
  return null;
}
function expressionSource(n,parent) {
  var rank={add:1,sub:1,neg:1.5,mul:2,div:2,pow:4,fact:5}[n.t]||9,s;
  switch(n.t){
    case "num":s=n.s===undefined?String(n.v):n.s;break;
    case "var":s=n.n;break;
    case "pi":s="π";break;
    case "e":s="e";break;
    case "inf":s="∞";break;
    case "neg":s="-"+expressionSource(n.a,2);break;
    case "fact":s=expressionSource(n.a,5.01)+"!";break;
    case "add":case "sub":
      var negative=n.b.t==="neg",right=negative?n.b.a:n.b;
      s=expressionSource(n.a,1)+((n.t==="sub")!==negative?" - ":" + ")+expressionSource(right,1.01);break;
    case "mul":
      var a=expressionSource(n.a,2),b=expressionSource(n.b,2.01);
      // A coefficient can touch a variable or a parenthesis. Keep a visible dot
      // elsewhere, so adjacent numbers/letters cannot turn into a different token.
      var adjacent=n.a.t==="num"&&/^[a-zπ(]/i.test(b)||n.a.t!=="div"&&/\)$/.test(a)&&/^\(/.test(b);
      s=a+(adjacent?"":" · ")+b;break;
    case "div":s=expressionSource(n.a,2)+"/"+expressionSource(n.b,2.01);break;
    case "pow":s=expressionSource(n.a,4.01)+"^"+expressionSource(n.b,4);break;
    case "fn":
      if(n.f==="seq")s=n.name+"_("+expressionSource(n.a)+")";
      else if(n.f==="lim")s="lim("+(n.index&&n.index!=="n"?n.index+", ":"")+expressionSource(n.a)+")";
      else if(n.f==="abs"&&!hasAbs(n.a))s="|"+expressionSource(n.a)+"|";
      else if(n.f==="root")s="root("+expressionSource(n.n)+", "+expressionSource(n.a)+")";
      else s=n.f+(n.base?"_"+expressionSource(n.base,9):"")+"("+expressionSource(n.a)+")";
      break;
    default:throw new ParseError("לא ניתן לערוך את הביטוי הזה.");
  }
  return rank<(parent||0)?"("+s+")":s;
}
function relationSource(n) {
  var terminal=relationTruth(n);if(terminal!==null)return terminal?"ℝ":"∅";
  var signs={"<=":"≤",">=":"≥","!=":"≠",and:"וגם"};
  return n.disj.map(function(d){return d.parts.map(function(p,i){return (i?" "+(signs[d.ops[i-1]]||d.ops[i-1])+" ":"")+expressionSource(p);}).join("");}).join(" או ");
}


// Logical selections are occurrences, not textual search/replace. Each covers
// comparisons in a single AND group, or complete cases in an OR group.


// Small, exact algebra rewrites. They do not solve the exercise, approximate
// irrational constants, or cancel a factor without retaining its domain.
function algebraNumber(v) {return v<0?{t:"neg",a:{t:"num",v:-v}}:{t:"num",v:v};}
function algebraBinary(t,a,b) {return {t:t,a:a,b:b};}
function algebraPolynomial(n) {
  if(n.t==="num"||n.t==="var")return true;
  if(n.t==="neg")return algebraPolynomial(n.a);
  if(["add","sub","mul"].indexOf(n.t)>=0)return algebraPolynomial(n.a)&&algebraPolynomial(n.b);
  if(n.t==="pow")return n.b.t==="num"&&Number.isInteger(n.b.v)&&n.b.v>=0&&algebraPolynomial(n.a);
  if(n.t==="div"){var q=exactFraction(n.b);return q&&q[0]!==0&&algebraPolynomial(n.a);}
  return false;
}
function fraction(p,q) {
  if(!Number.isSafeInteger(p)||!Number.isSafeInteger(q)||!q)return null;
  if(q<0){p=-p;q=-q;}
  var a=Math.abs(p),b=q;while(b){var r=a%b;a=b;b=r;}
  return [p/a,q/a];
}
function fractionOp(a,b,op) {
  if(!a||!b)return null;
  return op==="add"?fraction(a[0]*b[1]+b[0]*a[1],a[1]*b[1]):op==="mul"?fraction(a[0]*b[0],a[1]*b[1]):fraction(a[0]*b[1],a[1]*b[0]);
}
function exactFraction(n) {
  if(n.t==="num"){
    var s=String(n.v),places=(s.split(".")[1]||"").length;
    return /e/i.test(s)?(Number.isSafeInteger(n.v)?[n.v,1]:null):fraction(n.v*Math.pow(10,places),Math.pow(10,places));
  }
  var a=n.a&&exactFraction(n.a),b=n.b&&exactFraction(n.b);
  if(n.t==="neg")return a&&[-a[0],a[1]];
  if(n.t==="sub")return fractionOp(a,b&&[-b[0],b[1]],"add");
  if(["add","mul","div"].indexOf(n.t)>=0)return fractionOp(a,b,n.t);
  if(n.t==="pow"&&a&&b&&b[1]===1&&Math.abs(b[0])<=12){
    if(b[0]<0)a=[a[1],a[0]];
    return fraction(Math.pow(a[0],Math.abs(b[0])),Math.pow(a[1],Math.abs(b[0])));
  }
  return null;
}
function fractionNode(q) {return q[1]===1?algebraNumber(q[0]):algebraBinary("div",algebraNumber(q[0]),algebraNumber(q[1]));}


function truthRelation(value) {return {t:"rel",disj:[{parts:[algebraNumber(0),algebraNumber(value?0:1)],ops:["="]}]};}
function relationTruth(r) {
  if(r.disj.length!==1)return null;
  var d=r.disj[0];
  return d.ops.length===1&&d.ops[0]==="="&&d.parts.every(function(n){return n.t==="num";})?d.parts[0].v===d.parts[1].v:null;
}


// Intersect/union explicit bounds, preserving their original exact expressions.
// This does not use the sampled solution-set solver or solve nonlinear equations.


var SIGN_VALUES={">": [1],"<": [-1],"=": [0],"!=": [-1,1],">=": [0,1],"<=": [-1,0]};

function algebraNonzero(n,facts) {
  if(facts[expressionSource(n)])return SIGN_VALUES[facts[expressionSource(n)]].indexOf(0)<0;
  var q=exactFraction(n);if(q)return q[0]!==0;
  if(n.t==="pi"||n.t==="e")return true;
  if(n.t==="neg"||n.t==="fn"&&n.f==="abs")return algebraNonzero(n.a,facts);
  if(n.t==="mul"||n.t==="div")return algebraNonzero(n.a,facts)&&algebraNonzero(n.b,facts);
  if(n.t==="add"||n.t==="sub")return algebraDefined(n.a,facts)&&algebraDefined(n.b,facts)&&algebraSigns(n,facts).indexOf(0)<0;
  if(n.t==="pow"){var power=exactFraction(n.b);return power&&power[1]===1&&algebraDefined(n.a,facts)&&algebraNonzero(n.a,facts);}
  return false;
}
function algebraDefined(n,facts) {
  if(facts[expressionSource(n)])return true;
  if(["num","var","pi","e"].indexOf(n.t)>=0)return true;
  if(n.t==="neg")return algebraDefined(n.a,facts);
  if(["add","sub","mul"].indexOf(n.t)>=0)return algebraDefined(n.a,facts)&&algebraDefined(n.b,facts);
  if(n.t==="div")return algebraDefined(n.a,facts)&&algebraDefined(n.b,facts)&&algebraNonzero(n.b,facts);
  if(n.t==="pow") {var q=exactFraction(n.b),base=exactFraction(n.a);return base&&base[0]>0&&algebraDefined(n.b,facts)||q&&q[1]===1&&q[0]>=0&&algebraDefined(n.a,facts);}
  if(n.t==="fn"&&n.f==="sqrt")return algebraDefined(n.a,facts)&&algebraSigns(n.a,facts).every(function(x){return x>=0;});
  if(n.t==="fn"&&["abs","sin","cos","cbrt","arctan"].indexOf(n.f)>=0)return algebraDefined(n.a,facts);
  return false;
}
function reduceLogPowers(n) {
  var out=Object.assign({},n);
  if(n.disj)out.disj=n.disj.map(function(d){return {parts:d.parts.map(reduceLogPowers),ops:d.ops.slice()};});
  ["a","b","n","base"].forEach(function(k){if(n[k]&&typeof n[k]==="object")out[k]=reduceLogPowers(n[k]);});
  if(out.t==="fn"&&out.f==="log"&&out.a.t==="pow"){
    var base=out.base||algebraNumber(10),q=exactFraction(base),powerBase=exactFraction(out.a.a);
    if(q&&powerBase&&q[0]>0&&q[0]!==q[1]&&q[0]*powerBase[1]===powerBase[0]*q[1])return out.a.b;
  }
  return out;
}
function simplifyAlgebra(n,facts,expand) {
  n=reduceLogPowers(n);
  function simp(n){
    var out=Object.assign({},n);
    ["a","b","n","base"].forEach(function(k){if(n[k]&&typeof n[k]==="object")out[k]=simp(n[k]);});
    var q=exactFraction(out);if(q)return fractionNode(q);
    if(out.t==="neg"&&out.a.t==="neg")return out.a.a;
    if(expand&&(out.t==="mul"||out.t==="div")){
      var scalar=exactFraction(out.b),sum=out.a;
      if(out.t==="mul"&&exactFraction(out.a)){scalar=exactFraction(out.a);sum=out.b;}
      if(scalar&&scalar[0]!==0&&(sum.t==="add"||sum.t==="sub"))
        return simp(algebraBinary(sum.t,algebraBinary(out.t,sum.a,fractionNode(scalar)),algebraBinary(out.t,sum.b,fractionNode(scalar))));
    }
    if(out.t==="mul"||out.t==="div"||out.t==="neg")return product(out);
    if(out.t==="add"||out.t==="sub")return sumTerms(out);
    if(out.t==="pow"&&exactFraction(out.b)&&ev(out.b,{})===1)return out.a;
    return out;
  }
  function product(n) {
    var coefficient=[1,1],factors=[],failed=false;
    function factor(n,den){
      var q=exactFraction(n);
      if(q&&(!den||q[0]!==0)){coefficient=fractionOp(coefficient,q,den?"div":"mul");if(!coefficient)failed=true;return;}
      if(n.t==="neg"){coefficient=fractionOp(coefficient,[-1,1],"mul");factor(n.a,den);return;}
      if(n.t==="mul"){factor(n.a,den);factor(n.b,den);return;}
      // Inverting a fraction must not erase the inner denominator's holes.
      if(n.t==="div"&&(!den||algebraNonzero(n.b,facts))){factor(n.a,den);factor(n.b,!den);return;}
      var power=n.t==="pow"&&exactFraction(n.b),count=power&&power[1]===1&&power[0]>0&&power[0]<=12?power[0]:1;
      if(count!==1)n=n.a;
      var key=expressionSource(n),f=factors.filter(function(f){return f.key===key;})[0];
      if(!f){f={key:key,node:n,top:0,bottom:0};factors.push(f);}f[den?"bottom":"top"]+=count;
    }
    factor(n,false);if(failed)return n;
    var top=[],bottom=[];
    factors.forEach(function(f){
      if(algebraDefined(f.node,facts)&&algebraNonzero(f.node,facts)){var common=Math.min(f.top,f.bottom);f.top-=common;f.bottom-=common;}
      function power(k){return k===1?f.node:algebraBinary("pow",f.node,algebraNumber(k));}
      if(f.top)top.push(power(f.top));if(f.bottom)bottom.push(power(f.bottom));
    });
    if(coefficient[0]===0&&top.concat(bottom).every(function(p){return algebraDefined(p,facts);})&&bottom.every(function(p){return algebraNonzero(p,facts);}))return algebraNumber(0);
    function times(list){return list.reduce(function(a,b){return a?algebraBinary("mul",a,b):b;},null)||algebraNumber(1);}
    if(Math.abs(coefficient[0])!==1||!top.length)top.unshift(algebraNumber(Math.abs(coefficient[0])));
    if(coefficient[1]!==1)bottom.unshift(algebraNumber(coefficient[1]));
    var out=times(top);if(bottom.length)out=algebraBinary("div",out,times(bottom));
    return coefficient[0]<0?{t:"neg",a:out}:out;
  }
  function sumTerms(n) {
    var terms=[],failed=false;
    function term(n,sign){
      if(n.t==="add"||n.t==="sub"){term(n.a,sign);term(n.b,n.t==="sub"?-sign:sign);return;}
      if(n.t==="neg"){term(n.a,-sign);return;}
      var q=exactFraction(n),base=null;
      if(!q){
        q=[1,1];base=n;
        if(n.t==="mul"&&exactFraction(n.a)){q=exactFraction(n.a);base=n.b;}
        else if(n.t==="div"&&exactFraction(n.b)&&ev(n.b,{})!==0){
          var num=n.a;
          q=fractionOp([1,1],exactFraction(n.b),"div");
          if(num.t==="mul"&&exactFraction(num.a)){q=fractionOp(q,exactFraction(num.a),"mul");num=num.b;}
          base=num;
        }
      }
      if(!q){failed=true;return;}q=[sign*q[0],q[1]];
      var key=base?expressionSource(base):"",t=terms.filter(function(t){return t.key===key;})[0];
      if(t){t.q=fractionOp(t.q,q,"add");if(!t.q)failed=true;}else terms.push({key:key,base:base,q:q});
    }
    term(n,1);if(failed)return n;
    terms.sort(function(a,b){return (a.base?0:1)-(b.base?0:1);});
    var out=null;
    terms.forEach(function(t){
      if(t.q[0]===0&&(!t.base||algebraDefined(t.base,facts)))return;
      var negative=t.q[0]<0,q=[Math.abs(t.q[0]),t.q[1]];
      var part=t.base?(q[0]===q[1]?t.base:product(algebraBinary("mul",fractionNode(q),t.base))):fractionNode(q);
      out=out?algebraBinary(negative?"sub":"add",out,part):negative?{t:"neg",a:part}:part;
    });return out||algebraNumber(0);
  }
  return simp(n);
}
function algebraSigns(n,facts) {
  var fact=facts[expressionSource(n)],q=exactFraction(n);
  if(fact)return SIGN_VALUES[fact].slice();
  if(q)return [Math.sign(q[0])];
  if(n.t==="pi"||n.t==="e")return [1];
  var a=n.a?algebraSigns(n.a,facts):[-1,0,1],b=n.b?algebraSigns(n.b,facts):[-1,0,1],out=[];
  function add(s){if(out.indexOf(s)<0)out.push(s);}
  if(n.t==="neg")return a.map(function(s){return -s;});
  if(n.t==="fn"&&n.f==="abs")return a.indexOf(0)<0?[1]:[0,1];
  if(n.t==="fn"&&n.f==="sqrt"&&a.every(function(x){return x>=0;}))return a.indexOf(0)<0?[1]:[0,1];
  if(n.t==="pow"&&exactFraction(n.a)&&ev(n.a,{})>0&&algebraDefined(n.b,facts))return [1];
  if(n.t==="pow"&&(q=exactFraction(n.b))&&q[1]===1&&q[0]>0)return q[0]%2?a:a.indexOf(0)<0?[1]:[0,1];
  if(["mul","div","add","sub"].indexOf(n.t)>=0){
    a.forEach(function(x){b.forEach(function(y){
      if(n.t==="mul"||n.t==="div"){if(n.t!=="div"||y)add(x*y);}
      else {if(n.t==="sub")y=-y;if(!x||!y||x===y)add(Math.sign(x+y));else [-1,0,1].forEach(add);}
    });});return out;
  }
  return [-1,0,1];
}
function mapSequenceTree(node,visit){
  if(node.t==="fn"&&node.f==="seq")return visit(node);
  var out=Object.assign({},node);
  ["a","b","n","base"].forEach(function(k){if(node[k]&&typeof node[k]==="object")out[k]=mapSequenceTree(node[k],visit);});
  if(node.disj)out.disj=node.disj.map(function(d){return {ops:d.ops.slice(),parts:d.parts.map(function(p){return mapSequenceTree(p,visit);})};});
  return out;
}
function hasSequenceTerm(node){
  var found=false;mapSequenceTree(node,function(term){found=true;return term;});return found;
}
// Unknown sequence terms are real-valued symbols, not failed numeric calls.
// Distinct indices retain distinct symbols; their signs are never assumed.
function sequenceSymbolicPair(left,right,cfg){
  var vars=(cfg.vars||[]).slice(),bank=[],available="zyxwvutsrqponmlkjihgfdcb".split("").filter(function(v){return vars.indexOf(v)<0&&!varsOf(left)[v]&&!varsOf(right)[v];});
  function atom(term){
    var key=expressionSource(term),at=bank.indexOf(key);if(at<0){at=bank.length;bank.push(key);}
    if(!available[at])throw new ParseError("כתבו ביטוי הכולל פחות איברים מסומנים.");
    return {t:"var",n:available[at]};
  }
  var a=mapSequenceTree(left,atom),b=mapSequenceTree(right,atom),assumption=cfg.assumption&&relationSource(mapSequenceTree(parseRelation(cfg.assumption),atom));
  return {left:a,right:b,cfg:Object.assign({},cfg,{vars:vars.concat(available.slice(0,bank.length)),assumption:assumption})};
}


if (typeof document === "undefined") {
  if (typeof module !== "undefined") module.exports = {
    parseExpr, parseRelation, parseSet, ev, tex, texChain, setTex, setInputTex,
    setEq, solveSet, checkAnswer, guessKind, fmtNum, nodes, ParseError,
    parsedSoFar, prepLine, checkComposition, spaceLogicalWords, exactIdentity
  };
  return;
}

function attr(el, name) {
  var v = el.getAttribute("data-" + name);
  return v === null ? el.getAttribute(name) : v;
}
function mathInput(props, kind) {
  if(kind==="text"){var input=el("input",props);input.classList.add("ix-text-input");return input;}
  return root.CourseMathInput ? root.CourseMathInput.create(props, kind) : el("input", props);
}
function readInput(input) {
  try { return root.CourseMathInput ? root.CourseMathInput.read(input) : input.value; }
  catch (e) { throw new ParseError(e.message); }
}
function isMathInput(input) { return root.CourseMathInput && root.CourseMathInput.isMath(input); }
function inputLatex(src, kind) {
  if (!src.trim()) return "";
  if (kind === "list") return splitList(src).map(function (s) { return tex(parseExpr(s)); }).join(", ");
  if (kind === "set") return setInputTex(src);
  var rel = parseRelation(src);
  var terminal=relationTruth(rel);if(terminal!==null)return terminal?"\\mathbb{R}":"\\varnothing";
  return isRelation(rel) ? rel.disj.map(texChain).join("\\quad"+logicTex("או")+"\\quad ") : tex(parseExpr(src));
}
function el(tag, props, kids) {
  var n = document.createElement(tag);
  for (var k in (props || {})) {
    var v = props[k];
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") n.className = v;
    else if (k === "html") n.innerHTML = v;
    else if (k === "text") n.textContent = v;
    else if (k.slice(0, 2) === "on") n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? "" : v);
  }
  (kids || []).forEach(function (c) { if (c) n.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
  return n;
}
var choiceGroupSerial=0;
function visibleChoices(props, options) {
  var group=el("span",props),name="course-choice-"+(++choiceGroupSerial),selected="",radios=[];
  group.classList.add("ix-choice-group");group.setAttribute("role","group");group.setAttribute("dir","rtl");
  options.forEach(function(option){
    var radio=el("input",{type:"radio",name:name,value:option.value});
    radios.push(radio);
    group.appendChild(el("label",{class:"ix-choice-option"},[radio,el("span",{text:option.text})]));
    radio.addEventListener("input",function(e){e.stopPropagation();});
    radio.addEventListener("change",function(e){
      if(e.stopPropagation)e.stopPropagation();
      if(!radio.checked)return;
      group.value=option.value;
      group.dispatchEvent(new Event("input",{bubbles:true}));
      group.dispatchEvent(new Event("change",{bubbles:true}));
    });
  });
  Object.defineProperty(group,"value",{get:function(){return selected;},set:function(value){
    selected=options.some(function(o){return o.value===value;})?value:"";
    radios.forEach(function(r){r.checked=r.value===selected;});
  }});
  group.focus=function(){(radios.filter(function(r){return r.checked;})[0]||radios[0]).focus();};
  group.value="";
  return group;
}
// Synchronous MathJax.typeset, as Quarto itself does: in MathJax 4 the promise
// versions may never settle on these pages. Retry while MathJax is still loading.
function typeset(node, tries) {
  var MJ = root.MathJax;
  if (!node) return;
  tries = tries || 0;
  if (!MJ || typeof MJ.typeset !== "function") {
    if (tries < 60) setTimeout(function () { typeset(node, tries + 1); }, 250);
    return;
  }
  try {
    if (MJ.typesetClear) MJ.typesetClear([node]);
    MJ.typeset([node]);
  } catch (e) {
    // an extension is being downloaded: wait for it (e.retry), not for a fixed time,
    // or the second attempt finds its macros half-registered
    if (tries >= 60) return;
    var again = function () { typeset(node, tries + 1); };
    if (e && e.retry && typeof e.retry.then === "function") e.retry.then(again, function () { setTimeout(again, 250); });
    else setTimeout(again, 250);
  }
}
// Inline math we insert gets the same wrapper Pandoc gives the page's own math, so the
// LTR isolation in _styles.html (span.math) applies to it too.
function mx(html) {
  return String(html || "").replace(/\\\(([\s\S]*?)\\\)/g, '<span class="math inline">\\($1\\)</span>');
}
function say(box, html, kind) {
  box.className = "ix-msg" + (kind ? " ix-" + kind : "");
  box.innerHTML = mx(html);
  if (html) typeset(box);
}
function childDivs(box, cls) {
  return Array.prototype.filter.call(box.children, function (c) { return c.classList && c.classList.contains(cls); });
}
function insertAtCaret(input, text) {
  if (root.CourseMathInput && root.CourseMathInput.insert(input, text)) return;
  var a = input.selectionStart, b = input.selectionEnd;
  if (a === null || a === undefined) { a = b = input.value.length; }
  var pos = a + text.length;
  // Paired fences, including half-open intervals, put the caret inside.
  if (/[([][)\]]$|\{\}$|\{x\|\}$|\|\|$/.test(text)) pos = a + text.length - 1;
  input.value = input.value.slice(0, a) + text + input.value.slice(b);
  input.focus();
  input.setSelectionRange(pos, pos);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}
// "x=4 או x=-1" in a left-to-right input: the bidi algorithm pulls the number that follows
// the Hebrew word over to its other side ("x=4 1- או x="). An invisible left-to-right mark
// after each Hebrew operator keeps the typed order; normalize() reads it as a space.
function markOr(input) {
  if (input.tagName==="SELECT"||isMathInput(input)||input.classList.contains("ix-text-input")) return;
  var v = input.value;
  if (!/או|וגם|ולא|לא/.test(v)) return;
  var spaced=spaceLogicalWords(v,input.selectionStart,input.selectionEnd);
  if(spaced.value===v)return;
  input.value=spaced.value;
  if(spaced.start!==null&&spaced.start!==undefined)input.setSelectionRange(spaced.start,spaced.end);
}
var KEYSETS = {
  "letter-order": [["<", "<"]],
  lim: [["אינדקס", "_"], ["n", "n"], ["שבר", "/"], ["חזקה", "^"], ["√", "√()"], ["( )", "()"], ["∞", "∞"], ["e", "e"], ["!", "!"], ["π", "π"], ["sin", "sin()"], ["cos", "cos()"]],
  num: [["שבר", "/"], ["חזקה", "^"], ["√", "√()"], ["∛", "cbrt()"], ["π", "π"], ["log", "log_()"]],
  set: [["∞", "∞"], ["−∞", "-∞"], ["∪", " ∪ "], ["∩", " ∩ "], ["∖", " ∖ "], ["( )", "()"], ["[ ]", "[]"], ["[ )", "[)"], ["( ]", "(]"], ["{ }", "{}"], ["{x ∣ …}", "{x|}"], ["<", "<"], ["≤", "≤"], [">", ">"], ["≥", "≥"], ["=", "="], ["≠", "≠"], ["או", " או "], ["וגם", " וגם "], ["ולא", " ולא "], ["לא", " לא "], ["∅", "∅"], ["ℝ", "ℝ"], ["שבר", "/"], ["חזקה", "^"], ["√", "√()"], ["π", "π"]],
  expr: [["אינדקס", "_"], ["x", "x"], ["שבר", "/"], ["חזקה", "^"], ["√", "√()"], ["∛", "cbrt()"], ["שורש", "root()"], ["( )", "()"], ["| |", "||"], ["π", "π"], ["log", "log_()"]],
  rel: [["אינדקס", "_"], ["<", "<"], [">", ">"], ["≤", "≤"], ["≥", "≥"], ["=", "="], ["≠", "≠"], ["או", " או "], ["וגם", " וגם "], ["שבר", "/"], ["חזקה", "^"], ["√", "√()"], ["∛", "cbrt()"], ["| |", "||"], ["log", "log_()"]]
};
function keyRow(keys, target) {
  return el("div", { class: "ix-keys", role: "group", "aria-label": "סימנים" }, keys.map(function (k) {
    var labels = { "/": '<span class="ix-frac"><span>a</span><span>b</span></span>', "^": 'x<sup>□</sup>', "_n": '□<sub>n</sub>', "root()": '<sup>n</sup>√', "log_()": 'log<sub>□</sub>' };
    labels["lim()"]='<span class="ix-limit" dir="ltr"><span>lim</span><small>n → ∞</small></span>';
    var names = { "/":"שבר", "^":"חזקה", "_n":"הוספת אינדקס n", "||":"ערך מוחלט", "≠":"לא שווה", "√()":"שורש ריבועי", "cbrt()":"שורש שלישי", "root()":"שורש מסדר כללי", "log_()":"לוגריתם עם בסיס", "floor()":"החלק השלם", "ε":"אפסילון", "∞":"אינסוף", "-∞":"מינוס אינסוף", "π":"פאי", " ∪ ":"איחוד", " ∩ ":"חיתוך", " ∖ ":"הפרש קבוצות" };
    names["lim()"]="גבול כאשר n שואף לאינסוף";
    var props = { type: "button", class: "ix-key", "aria-label": names[k[1]] || k[0], title: names[k[1]] || k[0],
      onpointerdown: function (e) { if (e.button === 0) e.preventDefault(); },
      onclick: function () { var t = target(); if (t) insertAtCaret(t, k[1]); } };
    if (labels[k[1]]) props.html = labels[k[1]]; else props.text = k[0];
    return el("button", props);
  }));
}
var activeKeypad = null;
function closeInputKeys(input) {
  if (activeKeypad && (!input || activeKeypad.input === input)) { activeKeypad.row.remove();activeKeypad=null; }
}
function closeUnfocusedKeys(input) {
  setTimeout(function () {
    if (activeKeypad && activeKeypad.input === input &&
        !input.contains(document.activeElement) && !activeKeypad.row.contains(document.activeElement)) closeInputKeys(input);
  }, 150);
}
function inputKeys(input, kind, enabled) {
  if (activeKeypad && activeKeypad.input === input) return;
  closeInputKeys();
  if (!enabled) return;
  var keys = Array.isArray(kind) ? kind : kind === "list" ? KEYSETS.num.concat([[",",","]]) : KEYSETS[kind] || [];
  if (!keys.length) return;
  var row = keyRow(keys,function () { return input; });row.classList.add("ix-local-keys");
  input.parentElement.appendChild(row);
  var rect=input.parentElement.getBoundingClientRect(),viewport=root.innerWidth||720,width=Math.min(480,keys.length*48+16,viewport-24);
  row.style.width=width+"px";row.style.left=Math.max(12-rect.left,Math.min(0,viewport-12-rect.left-width))+"px";
  activeKeypad={input:input,row:row};
  row.addEventListener("focusout",function(){closeUnfocusedKeys(input);});
  row.addEventListener("keydown",function(e){if(e.key==="Escape"){e.preventDefault();input.focus();closeInputKeys(input);}});
}
function bindInputKeys(input, kind, enabled) {
  input.addEventListener("focus",function(){inputKeys(input,kind,enabled);});
  input.addEventListener("blur",function(){closeUnfocusedKeys(input);});
  input.addEventListener("keydown",function(e){if(e.key==="Escape")closeInputKeys(input);});
}
// The preview under an input is just the formula; dimmed while it is still incomplete.
function showParsed(pv, html, whole) {
  pv.innerHTML = mx(html);
  pv.classList.toggle("ix-preview-partial", !whole);
  typeset(pv);
}
function debounce(f, ms) { var h; return function () { var a = arguments, me = this; clearTimeout(h); h = setTimeout(function () { f.apply(me, a); }, ms); }; }

/* ---------------- 6a. Fill-in blanks ---------------- */
/* A .fill with several parts (paragraphs that open with a bold "(א)", "(ב)", ...) is split
   into one group per part, so each part is checked and revealed on its own. Paragraphs of
   the ::: explain that open with a part label go with that part; an explain without labels
   is shown once every part is done. The hints keep one shared button. */
var PART_RE = /^\(([\u05D0-\u05EA])\)$/;
function partLabel(node) {
  if (!node || node.tagName !== "P") return null;
  var f = node.firstChild;
  while (f && f.nodeType === 3 && !f.textContent.trim()) f = f.nextSibling;
  if (!f || f.nodeType !== 1 || f.tagName !== "STRONG") return null;
  var m = PART_RE.exec(f.textContent.trim());
  return m ? m[1] : null;
}
function splitParts(fill) {
  var kids = Array.prototype.slice.call(fill.children);
  var marks = kids.filter(function (k) { return partLabel(k); });
  if (marks.length < 2) return;
  var hints = childDivs(fill, "hint"), explain = childDivs(fill, "explain");
  var parts = [], cur = null;
  kids.forEach(function (k) {
    if (k.classList.contains("hint") || k.classList.contains("explain")) return;
    var lab = partLabel(k);
    if (lab) {
      cur = el("div", { class: "fill fill-part" });
      if (attr(fill, "keys")) cur.setAttribute("data-keys", attr(fill, "keys"));
      cur.dataset.part = lab;
      fill.insertBefore(cur, k);
      parts.push(cur);
    }
    if (cur) cur.appendChild(k);
  });
  // explain paragraphs that name a part go to that part
  var shared = [];
  function partExplain(p) { return p.querySelector(":scope > .explain") || p.appendChild(el("div", { class: "explain" })); }
  explain.forEach(function (ex) {
    var exKids = Array.prototype.slice.call(ex.children), owner = null, lead = [];
    exKids.forEach(function (k) {
      var lab = partLabel(k);
      if (lab) owner = parts.filter(function (p) { return p.dataset.part === lab; })[0] || owner;
      if (owner) partExplain(owner).appendChild(k); else lead.push(k);
    });
    if (lead.length === exKids.length) { shared.push(ex); return; }
    // lines before the first label open the explanation of the first part
    var first = partExplain(parts[0]);
    lead.reverse().forEach(function (k) { first.insertBefore(k, first.firstChild); });
    ex.remove();
  });
  // a part counts as done when it is right or revealed; a shared explain waits for all of them
  var doneParts = {};
  shared.forEach(function (x) { x.classList.add("ix-hidden"); });
  fill.addEventListener("fill-part", function (e) {
    doneParts[e.detail.part] = e.detail.done;
    var all = parts.every(function (p) { return doneParts[p.dataset.part]; });
    shared.forEach(function (x) { x.classList.toggle("ix-hidden", !all); if (all) typeset(x); });
  });
  if (hints.length) {
    var h = 0;
    hints.forEach(function (x) { x.classList.add("ix-hidden"); });
    var bHint = el("button", { type: "button", class: "ix-btn", onclick: function () {
      if (h < hints.length) { hints[h].classList.remove("ix-hidden"); typeset(hints[h]); h++; }
      bHint.textContent = "רמז (" + h + "/" + hints.length + ")"; bHint.disabled = h >= hints.length;
    } }, ["רמז (0/" + hints.length + ")"]);
    fill.insertBefore(el("div", { class: "ix-bar fill-hints" }, [bHint]), hints[0]);
  }
  fill.classList.add("fill-split");
}

function initBlanks() {
  document.querySelectorAll(".fill").forEach(splitParts);
  var blanks = Array.prototype.slice.call(document.querySelectorAll("span.blank"));
  var groups = [];
  blanks.forEach(function (sp) {
    var g = sp.closest(".fill") || (sp.closest("li, td, th") && sp.closest("table, ul, ol")) ||
      sp.closest("p") || sp.closest(".thmbox") || sp.parentNode;
    var G = groups.filter(function (x) { return x.node === g; })[0];
    if (!G) { G = { node: g, items: [] }; groups.push(G); }
    G.items.push(sp);
  });
  groups.forEach(initGroup);
}

function initGroup(G) {
  var box = G.node, items = [], panel = el("div", { class: "ix-panel" });
  var followups=childDivs(box,"after-attempt");
  function followup(show){
    followups.forEach(function(part){
      part.classList.toggle("ix-hidden",!show);
      if(show){typeset(part);return;}
      part.querySelectorAll(".tf-quiz").forEach(function(quiz){
        quiz.classList.remove("tf-answered");
        quiz.querySelectorAll(".tf-opt").forEach(function(option){option.classList.remove("correct","incorrect");});
        var feedback=quiz.querySelector(".tf-feedback");if(feedback)feedback.textContent="";
      });
    });
  }
  followup(false);
  G.items.forEach(function (sp) {
    var ans = attr(sp, "ans");
    if (ans === null) return;
    var kind = attr(sp, "kind") || guessKind(ans);
    var w = +attr(sp, "w") || Math.min(26, Math.max(4, normalize(ans).replace(/\s+/g, "").length + 2));
    if (sp.closest("td, th") && !sp.closest(".sequence-table")) w = Math.min(w, kind==="text"?14:7); // classifications need room for words
    var shown = el("span", { class: "blank-answer" });
    while (sp.firstChild) shown.appendChild(sp.firstChild);
    shown.hidden = true;
    var choices=attr(sp,"choices"),input;
    if(choices){
      input=visibleChoices({class:"blank-input blank-choice","aria-label":"בחרו תשובה"},choices.split("|").map(function(s){return {value:s,text:s};}));
      sp.classList.add("has-visible-choices");
    }else input = mathInput({ type: "text", class: "blank-input", dir: kind==="text"?"rtl":"ltr", size: String(w), autocomplete: "off",
      spellcheck: "false", "aria-label": "התשובה שלכם" }, kind);
    var mark = el("span", { class: "blank-mark", "aria-hidden": "true" });
    var entry = el("span", { class:"blank-entry" }), pv = el("span", { class:"ix-preview ix-field-preview", dir:"ltr", "aria-live":"off" });
    entry.appendChild(input);entry.appendChild(pv);
    sp.appendChild(entry);
    if(!choices){
      var fieldKeys=kind,extraKeys=[];
      if((attr(sp,"vars")||"").split(",").indexOf("ε")>=0)extraKeys.push(["ε","ε"]);
      if(/floor\s*\(/.test(ans))extraKeys.push(["⌊ ⌋","floor()"]);
      if(extraKeys.length)fieldKeys=extraKeys.concat((KEYSETS[kind]||[]).filter(function(k){return k[0]!=="x"||(attr(sp,"vars")||"").split(",").indexOf("x")>=0;}));
      bindInputKeys(input,fieldKeys,attr(box,"keys")!=="none");
    }
    sp.appendChild(mark);
    sp.appendChild(shown);
    sp.classList.add("blank-ready");
    var it = { sp: sp, ans: ans, kind: kind, input: input, preview: pv, mark: mark, shown: shown,
      vars: (attr(sp, "vars") || "").split(",").map(function (s) { return s.trim(); }).filter(Boolean),
      miss: parseMiss(attr(sp, "miss")),
      opts: { form: attr(sp, "form"), calculation:attr(sp,"calculation"), minAnswer:attr(sp,"min-answer"), maxAnswer:attr(sp,"max-answer"), sufficientCutoff:attr(sp,"sufficient-cutoff"), integerAnswer:attr(sp,"integer-answer")==="true", checkAt: attr(sp, "check-at"), integers: (attr(sp,"integer") || "").split(",").filter(Boolean), allowExpression: attr(sp,"allow-expression")==="true", positive: (attr(sp, "positive") || "").split(",").map(function (s) { return s.trim(); }).filter(Boolean) } };
    input.addEventListener("focus", function () { preview(it); });
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); checkOne(it, true); allDone(); }
    }, true);
    input.addEventListener("input", function () {
      sp.classList.remove("ok", "bad", "warn");
      followup(false);
      mark.textContent = "";
      if(bReset)bReset.hidden=false;
      if(msg)say(msg,"");
      if(explain)explain.forEach(function(x){x.classList.add("ix-hidden");});
      tellPart(false);
      preview(it);
    });
    items.push(it);
    if (attr(sp, "plot") !== null && root.SetPlot) {
      var plotHost = el("div");
      var paragraph = sp.closest("p") || sp;
      it.plotFold=el("details",{class:"sp-practice"},[el("summary",{text:"סרטוט הקבוצה"}),plotHost]);
      it.plotFold.open=!!sp.closest(".set-cases");
      paragraph.parentNode.insertBefore(it.plotFold, paragraph.nextSibling);
      it.plot = root.SetPlot.create(plotHost, {
        marks: attr(sp, "plot").split(",").map(function (v) { return ev(parseExpr(v), {}); }),
        answer: parseSet(ans),
        showNotation: attr(box, "plot-notation") !== "off",
        notation: function (node, set) { node.innerHTML=mx("\\("+setTex(set)+"\\)");typeset(node); },
        a: attr(sp,"plot-a") ? parseSet(attr(sp,"plot-a")) : null,
        b: attr(sp,"plot-b") ? parseSet(attr(sp,"plot-b")) : null,
        input: function () { var field=mathInput({ type:"text", class:"blank-input", dir:"ltr", size:"7" }, "num");bindInputKeys(field,"num",true);return field; },
        preview: function (node, field) {
          node.innerHTML = "";
          if (isMathInput(field) || !field.value.trim() || /^-?\d+(\.\d+)?$/.test(field.value.trim())) return;
          var got = parsedSoFar(field.value, parseExpr);
          if (got) showParsed(node, "\\(" + tex(got.node) + "\\)", got.whole);
        },
        number: function (field) {
          var n = parseExpr(readInput(field));
          if (hasVar(n)) throw new ParseError("כתבו מספר, בלי משתנה.");
          var value = ev(n, {});
          if (!isFinite(value)) throw new ParseError("צריך מספר ממשי מוגדר.");
          return value;
        },
        // The drawing owns its feedback. Editing it must not revoke a
        // separately checked written answer (or reveal that answer).
        onChange: function () {}
      });
    }
  });
  if (!items.length) return;
  var hints = childDivs(box, "hint"), explain = childDivs(box, "explain");
  hints.concat(explain).forEach(function (h) { h.classList.add("ix-hidden"); });
  var h = 0;
  var msg = el("div", { class: "ix-msg", "aria-live": "polite" });
  var bHint = hints.length ? el("button", { type: "button", class: "ix-btn", onclick: function () {
    if (h < hints.length) { hints[h].classList.remove("ix-hidden"); typeset(hints[h]); h++; }
    bHint.textContent = "רמז (" + h + "/" + hints.length + ")"; bHint.disabled = h >= hints.length;
  } }, ["רמז (0/" + hints.length + ")"]) : null;
  var bShow = el("button", { type: "button", class: "ix-btn ix-quiet", onclick: showAll }, [items.length > 1 ? "הצגת התשובות" : "הצגת התשובה"]);
  var bReset = el("button", { type: "button", class: "ix-btn ix-quiet", hidden: true, onclick: reset }, ["ניסיון חדש"]);
  var bar = el("div", { class: "ix-bar" }, [
    el("button", { type: "button", class: "ix-btn ix-main", onclick: function () { checkAll(); } }, [items.some(function(it){return it.plot;}) ? "בדיקת הקבוצה הכתובה" : "בדיקה"]),
    bHint, bShow, bReset]);
  [bar, msg].forEach(function (c) { if (c) panel.appendChild(c); });
  var anchor = box.classList.contains("fill") ? (hints[0] || explain[0] || followups[0] || null) : null;
  if (box.classList.contains("fill")) box.insertBefore(panel, anchor);
  else if (box.tagName === "TABLE" || box.tagName === "UL" || box.tagName === "OL" || box.tagName === "P") box.parentNode.insertBefore(panel, box.nextSibling);
  else box.appendChild(panel);
  var afterPanel=panel;
  items.forEach(function(it){
    if(!it.plotFold)return;
    if(afterPanel.nextSibling!==it.plotFold)afterPanel.parentNode.insertBefore(it.plotFold,afterPanel.nextSibling);
    afterPanel=it.plotFold;
  });
  box.classList.add("fill-ready");

  function preview(it) {
    var pv = it.preview;
    if(it.kind==="text"){pv.innerHTML="";return;}
    var v;try{v=readInput(it.input).trim();}catch(_){pv.innerHTML="";return;}
    if (!v || it.kind === "num" && /^-?\d+(\.\d+)?$/.test(v)) { pv.innerHTML = ""; return; }
    if (!it.schedulePreview) it.schedulePreview = debounce(function (value) { renderPreview(it, value); }, 350);
    it.schedulePreview(v);
  }
  function renderPreview(it, v) {
    var pv = it.preview;
    try{if(it.input.hidden||v!==readInput(it.input).trim())return;}catch(_){return;}
    if (it.kind === "set") {
      try { showParsed(pv, "\\(" + setInputTex(v) + "\\)", true); }
      catch (_) { pv.innerHTML = ""; }
      return;
    }
    if (it.kind === "letter-order") {
      if (!/^[a-z\s<>]+$/.test(v)) { pv.innerHTML = ""; return; }
      showParsed(pv, "\\(" + v + "\\)", !/[<>]\s*$/.test(v));
      return;
    }
    if (it.kind === "list") {
      var terms = [], all = true;
      splitList(v).forEach(function (t) { var g = t ? parsedSoFar(t, parseExpr) : null; if (g) { terms.push(tex(g.node)); if (!g.whole) all = false; } else all = false; });
      if (!terms.length) { pv.innerHTML = ""; return; }
      showParsed(pv, "\\(" + terms.join(", \\ ") + "\\)", all);
      return;
    }
    var got = parsedSoFar(v, parseExpr);
    if (!got) { pv.innerHTML = ""; return; }
    showParsed(pv, "\\(" + tex(got.node) + "\\)", got.whole);
  }

  function checkOne(it, talk) {
    var r;
    try {
      var opts=Object.assign({},it.opts),sourceId=attr(it.sp,"calculation-from");
      if(sourceId){
        var source=document.getElementById(sourceId),sourceInput=source&&source.querySelector(".blank-input");
        if(sourceInput&&readInput(sourceInput).trim()&&checkAnswer("expr",attr(source,"ans"),readInput(sourceInput),["n"],{positive:["n"],integers:["n"]}).ok){
          var index=parseExpr(attr(it.sp,"index"));
          function sub(n){if(n.t==="var"&&n.n==="n")return index;var out=Object.assign({},n);["a","b","n","base"].forEach(function(k){if(n[k]&&typeof n[k]==="object")out[k]=sub(n[k]);});return out;}
          opts.calculation=sub(parseExpr(readInput(sourceInput)));
        }
      }
      r = checkAnswer(it.kind, it.ans, readInput(it.input), it.vars, opts);
    }
    catch (e) { r = { ok: false, msg: errMsg(e) }; }
    if (!r.ok && !r.empty && it.miss.length) {
      for (var i = 0; i < it.miss.length; i++) {
        var m;
        try { m = checkValue(it.kind, it.miss[i][0], readInput(it.input), it.vars, it.opts); } catch (e) { m = { ok: false }; }
        if (m.ok) { r.msg = it.miss[i][1]; break; }
      }
    }
    it.sp.classList.toggle("ok", r.ok);
    it.sp.classList.toggle("bad", !r.ok && !r.empty && !r.partial);
    it.sp.classList.toggle("warn", !!r.partial);
    it.mark.textContent = r.ok ? "✓" : (r.empty ? "" : (r.partial ? "!" : "✗"));
    if(!r.empty)followup(true);
    if (talk) say(msg, r.ok ? "נכון!" : r.msg, r.ok ? "good" : (r.empty ? "info" : (r.partial ? "warn" : "bad")));
    return r;
  }
  function checkAll() {
    var firstBad = null, nOk = 0, nEmpty = 0, res = [];
    items.forEach(function (it) {
      var r = checkOne(it, false);
      res.push(r);
      if (r.ok) nOk++; else if (r.empty) nEmpty++;
      if (!r.ok && !r.empty && !firstBad) firstBad = { it: it, r: r };
    });
    if (!firstBad) items.forEach(function (it, i) { if (!res[i].ok && !firstBad) firstBad = { it: it, r: res[i] }; });
    if (!firstBad) { done(); return; }
    var head = items.length > 1 ? "נכונות: " + nOk + " מתוך " + items.length + ". " : "";
    say(msg, head + (firstBad.r.empty ? (nEmpty === items.length ? "כתבו תשובה בכל משבצת, ואז לחצו ״בדיקה״." : "יש משבצת ריקה.") :
      (items.length > 1 ? "בתשובה המסומנת: " : "") + firstBad.r.msg), firstBad.r.empty ? "info" : (firstBad.r.partial ? "warn" : "bad"));
    firstBad.it.input.focus();
  }
  function allDone() {
    if (items.every(function (it) { return it.sp.classList.contains("ok"); })) done();
  }
  function done() {
    say(msg, items.length > 1 ? "✓ כל התשובות נכונות!" : "✓ נכון!", "good");
    explain.forEach(function (x) { x.classList.remove("ix-hidden"); typeset(x); });
    tellPart(true);
  }
  function tellPart(isDone) {
    if (box.dataset && box.dataset.part)
      box.parentNode.dispatchEvent(new CustomEvent("fill-part", { detail: { part: box.dataset.part, done: isDone } }));
  }
  function showAll() {
    closeInputKeys();
    followup(true);
    items.forEach(function (it) {
      it.input.hidden = true; it.mark.textContent = ""; it.shown.hidden = false; it.sp.classList.add("revealed");
      it.preview.innerHTML = "";
      if (it.plot) { it.plotFold.open=true; it.plot.reveal(); }
    });
    explain.forEach(function (x) { x.classList.remove("ix-hidden"); typeset(x); });
    say(msg, "");
    bShow.hidden = true; bReset.hidden = false;
    tellPart(true);
  }
  function reset() {
    closeInputKeys();
    followup(false);
    items.forEach(function (it) {
      it.input.hidden = false; it.input.value = ""; it.shown.hidden = true; it.mark.textContent = "";
      it.preview.innerHTML = "";
      it.sp.classList.remove("revealed", "ok", "bad", "warn");
      if (it.plot) { it.plot.reset(); it.plotFold.open=!!it.sp.closest(".set-cases"); }
    });
    explain.forEach(function (x) { x.classList.add("ix-hidden"); });
    say(msg, "");
    bShow.hidden = false; bReset.hidden = true;
    tellPart(false);
  }
}
// Classify first, then write the parameters and formula (or numerical evidence).
function initSequenceClassify(box) {
  var expected=attr(box,"answer"), terms=attr(box,"terms").split(","), formula=attr(box,"formula");
  var model=box.querySelector(".explain"), hint=box.querySelector(".hint"), cache={};
  if(model)model.hidden=true;if(hint)hint.hidden=true;
  var select=visibleChoices({class:"sequence-kind-select","aria-label":"סוג הסדרה"},[
    {value:"arithmetic",text:"חשבונית"},
    {value:"geometric",text:"הנדסית"},
    {value:"neither",text:"אף אחת מהן"}
  ]);
  var panels=el("div",{class:"sequence-kind-panels"}),msg=el("div",{class:"ix-msg","aria-live":"polite"});
  var ui=el("div",{class:"sequence-kind-ui"},[
    el("span",{class:"sequence-kind-label"},["סוג הסדרה: ",select]),panels
  ]);
  ui.appendChild(el("div",{class:"ix-bar"},[
    el("button",{type:"button",class:"ix-btn ix-main",text:"בדיקה",onclick:check}),
    hint&&el("button",{type:"button",class:"ix-btn",text:"רמז",onclick:function(){hint.hidden=false;typeset(hint);}}),
    el("button",{type:"button",class:"ix-btn ix-quiet",text:"הצגת תשובה",onclick:function(){if(model){model.hidden=false;typeset(model);}closeInputKeys();}}),
    el("button",{type:"button",class:"ix-btn ix-quiet",text:"ניסיון חדש",onclick:reset})
  ]));
  ui.appendChild(msg);box.insertBefore(ui,box.firstChild);
  select.addEventListener("change",function(){
    closeInputKeys();say(msg,"");if(model)model.hidden=true;if(hint)hint.hidden=true;
    Object.keys(cache).forEach(function(k){cache[k].node.hidden=true;});
    if(select.value){var p=cache[select.value]||build(select.value);p.node.hidden=false;typeset(p.node);}
  });
  function field(panel,host,name,label,ans,kind,width,accessible) {
    var input=mathInput({class:"blank-input",size:String(width),dir:"ltr","aria-label":accessible,autocomplete:"off"},kind);
    var preview=el("span",{class:"ix-preview ix-field-preview",dir:"ltr"}),mark=el("span",{class:"blank-mark","aria-hidden":"true"});
    var entry=el("span",{class:"blank-entry"},[input,preview]),blank=el("span",{class:"blank blank-ready"},[entry,mark]);
    host.appendChild(el("p",{class:"sequence-classify-field",dir:"ltr"},[el("span",{html:mx("\\("+label+"=\\)")}),blank]));
    var item={input:input,preview:preview,mark:mark,blank:blank,ans:ans,kind:kind};
    input.setAttribute("data-field",name);panel.items.push(item);
    bindInputKeys(input,kind==="expr"?[["n","n"],["שבר","/"],["חזקה","^"],["( )","()"]]:kind,true);
    input.addEventListener("input",function(){
      blank.classList.remove("ok","bad","warn");input.removeAttribute("aria-invalid");mark.textContent="";say(msg,"");if(model)model.hidden=true;
      preview.innerHTML="";
      try{if(input.value.trim()){
        var parsed=parsedSoFar(readInput(input),parseExpr);
        if(parsed)showParsed(preview,"\\("+tex(parsed.node)+"\\)",parsed.whole);
      }}catch(_){}
    });

    input.addEventListener("keydown",function(e){if(e.key==="Enter"&&!e.isComposing){e.preventDefault();check();}});
  }
  function build(kind) {
    var panel={node:el("div",{class:"sequence-kind-panel","data-kind":kind}),items:[]};cache[kind]=panel;panels.appendChild(panel.node);
    if(kind==="neither") {
      panel.node.appendChild(el("p",{text:"השוו את ההפרשים ואת המנות הבאים:"}));
      var differences=el("div",{class:"sequence-inputs"}),ratios=el("div",{class:"sequence-inputs"});
      panel.node.appendChild(differences);panel.node.appendChild(ratios);
      field(panel,differences,"difference1","a_2-a_1","("+terms[1]+")-("+terms[0]+")","num",5,"ההפרש בין האיבר השני לראשון");
      field(panel,differences,"difference2","a_3-a_2","("+terms[2]+")-("+terms[1]+")","num",5,"ההפרש בין האיבר השלישי לשני");
      field(panel,ratios,"ratio1","\\frac{a_2}{a_1}","("+terms[1]+")/("+terms[0]+")","num",5,"מנת האיבר השני בראשון");
      field(panel,ratios,"ratio2","\\frac{a_4}{a_3}","("+terms[3]+")/("+terms[2]+")","num",5,"מנת האיבר הרביעי בשלישי");
    } else {
      var params=el("div",{class:"sequence-inputs"}),general=el("div",{class:"sequence-formula"});
      panel.node.appendChild(params);panel.node.appendChild(general);
      field(panel,params,"first","a_1",terms[0],"num",5,"האיבר הראשון");
      field(panel,params,"step",kind==="arithmetic"?"d":"q","("+terms[1]+")"+(kind==="arithmetic"?"-":"/")+"("+terms[0]+")","num",5,kind==="arithmetic"?"ההפרש הקבוע":"המנה הקבועה");
      field(panel,general,"formula","a_n",formula||"0","expr",14,"נוסחה לאיבר הכללי");
    }
    return panel;
  }
  function check() {
    var kind=select.value;
    if(!kind){say(msg,"בחרו תחילה את סוג הסדרה.","info");select.focus();return;}
    if(kind!==expected){
      var why=kind==="arithmetic"?"לא כל ההפרשים בין איברים עוקבים שווים.":kind==="geometric"?"לא כל המנות בין איברים עוקבים שוות.":"בדקו שוב: אפשר להמשיך את האיברים הנתונים לסדרה חשבונית או הנדסית.";
      say(msg,"הבחירה אינה מתאימה. "+why,"bad");return;
    }
    var firstBad=null;
    cache[kind].items.forEach(function(item){
      var result;
      try {result=checkAnswer(item.kind,item.ans,readInput(item.input),item.kind==="expr"?["n"]:[],{positive:["n"],integers:["n"]});}
      catch(e){result={ok:false,msg:errMsg(e)};}
      item.blank.classList.toggle("ok",result.ok);item.blank.classList.toggle("bad",!result.ok&&!result.empty&&!result.partial);item.blank.classList.toggle("warn",!!result.partial);
      item.input.setAttribute("aria-invalid",String(!result.ok&&!result.empty));
      item.mark.textContent=result.ok?"✓":result.empty?"":result.partial?"!":"✗";
      if(!result.ok&&!firstBad)firstBad={item:item,result:result};
    });
    if(firstBad){say(msg,"הבחירה נכונה. "+(firstBad.result.empty?"השלימו את החישובים.":firstBad.result.msg),firstBad.result.empty?"info":firstBad.result.partial?"warn":"bad");firstBad.item.input.focus();return;}
    say(msg,"✓ התשובה נכונה!","good");if(model){model.hidden=false;typeset(model);}
  }
  function reset() {
    closeInputKeys();select.value="";
    Object.keys(cache).forEach(function(k){var p=cache[k];p.node.hidden=true;p.items.forEach(function(it){it.input.value="";it.input.removeAttribute("aria-invalid");it.preview.innerHTML="";it.mark.textContent="";it.blank.classList.remove("ok","bad","warn");});});
    if(model)model.hidden=true;if(hint)hint.hidden=true;say(msg,"");select.focus();
  }
}
function parseMiss(s) {
  if (!s) return [];
  return s.split("||").map(function (p) {
    var i = p.indexOf("::");
    return i < 0 ? null : [p.slice(0, i).trim(), p.slice(i + 2).trim().replace(/\$([^$]+)\$/g, "\\($1\\)")];
  }).filter(Boolean);
}

/* ---------------- Ordering of non-proof items ---------------- */
function initOrder(box) {
  var steps = childDivs(box, "step");
  if (steps.length < 2) return;
  var after = childDivs(box, "after");
  after.forEach(function (x) { x.classList.add("ix-hidden"); });
  var cards = steps.map(function (s, i) {
    var r = attr(s, "rank");
    var c = el("div", { class: "ord-card", role: "button", tabindex: "0" });
    while (s.firstChild) c.appendChild(s.firstChild);
    var why = attr(s, "why");
    return { node: c, rank: r === null ? i : +r, why: why, src: s };
  });
  var ranks = cards.map(function (c) { return c.rank; }).sort(function (a, b) { return a - b; });
  steps.forEach(function (s) { s.remove(); });
  var pool = el("div", { class: "ord-pool", "aria-label": "הצעדים שעוד לא סודרו" });
  var placed = el("ol", { class: "ord-placed", "aria-label": "הסדר שלכם" });
  var msg = el("div", { class: "ix-msg", "aria-live": "polite" });
  var order = [], shuffled = cards.slice();
  var bar = el("div", { class: "ix-bar" }, [
    el("button", { type: "button", class: "ix-btn ix-main", onclick: check }, ["בדיקה"]),
    el("button", { type: "button", class: "ix-btn", onclick: reset }, ["התחלה מחדש"]),
    el("button", { type: "button", class: "ix-btn ix-quiet", onclick: solve }, ["הצגת הסדר הנכון"])]);
  var ui = el("div", { class: "ord-ui" }, [
    el("div", { class: "ord-head", text: "לחצו על הצעדים לפי הסדר הנכון:" }), pool,
    el("div", { class: "ord-head", text: "הסדר שלכם:" }), placed, bar, msg]);
  box.insertBefore(ui, after[0] || null);
  box.classList.add("order-ready");
  cards.forEach(function (c) {
    var act = function () { toggle(c); };
    c.node.addEventListener("click", act);
    c.node.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); act(); } });
  });
  reset();

  function draw() {
    pool.innerHTML = ""; placed.innerHTML = "";
    var inPool = shuffled.filter(function (c) { return order.indexOf(c) < 0; });
    inPool.forEach(function (c) { pool.appendChild(c.node); });
    if (!inPool.length) pool.appendChild(el("div", { class: "ord-empty", text: "כל הצעדים סודרו. לחצו ״בדיקה״." }));
    order.forEach(function (c) { var li = el("li"); li.appendChild(c.node); placed.appendChild(li); });
    if (!order.length) placed.appendChild(el("li", { class: "ord-empty", text: "עוד לא בחרתם צעדים." }));
  }
  function toggle(c) {
    cards.forEach(function (x) { x.node.classList.remove("good", "bad"); });
    say(msg, "");
    var k = order.indexOf(c);
    if (k >= 0) order.splice(k, 1); else order.push(c);
    draw();
    c.node.focus();
  }
  function check() {
    cards.forEach(function (x) { x.node.classList.remove("good", "bad"); });
    if (order.length < cards.length) { say(msg, "עוד לא סידרתם את כל הצעדים (" + order.length + " מתוך " + cards.length + ").", "info"); return; }
    for (var i = 0; i < order.length; i++) {
      if (order[i].rank !== ranks[i]) {
        for (var j = 0; j < i; j++) order[j].node.classList.add("good");
        order[i].node.classList.add("bad");
        say(msg, (i ? "הצעדים הראשונים במקום. " : "") + "הצעד המסומן באדום לא מתאים כאן." + (order[i].why ? " " + order[i].why : " נסו שוב: לחצו עליו כדי להחזיר אותו."), "bad");
        return;
      }
    }
    order.forEach(function (c) { c.node.classList.add("good"); });
    say(msg, "✓ הסדר נכון!", "good");
    after.forEach(function (x) { x.classList.remove("ix-hidden"); typeset(x); });
  }
  function reset() {
    order = [];
    shuffled = cards.slice();
    for (var t = 0; t < 10; t++) {
      for (var i = shuffled.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var tmp = shuffled[i]; shuffled[i] = shuffled[j]; shuffled[j] = tmp; }
      if (shuffled.some(function (c, i) { return c.rank !== ranks[i]; })) break;
    }
    cards.forEach(function (x) { x.node.classList.remove("good", "bad"); });
    after.forEach(function (x) { x.classList.add("ix-hidden"); });
    say(msg, "");
    draw();
  }
  function solve() {
    order = cards.slice().sort(function (a, b) { return a.rank - b.rank; });
    draw();
    check();
  }
}

/* ---------------- 6d. References shown in place ---------------- */
/* Ported from the BGU calculus book. A click on a link to a box (#box-...) opens a
   panel below the paragraph holding the link, with a COPY of the box, instead of
   jumping away; a second click on the link, the × button or Esc closes it. The panel's
   "פתיחת המקור בלשונית חדשה" link opens the source in a new tab. Cross-chapter
   boxes are embedded at build time, so no fetch is needed, including on file://.
   Links inside a panel open further
   panels, up to three deep. Ctrl/Cmd/Shift-click and middle-click navigate as usual.
   The copy is a static summary of the box: blanks show their answers, step-by-step
   reveals show every step, quizzes keep only their explanations, folded answers are
   open, and the widgets' own controls are dropped. A simulation stays live (the iframe
   is copied; _styles.html sizes every widget frame). Ids are removed so none repeat. */
function staticCopy(box) {
  var c = box.cloneNode(true);
  c.querySelectorAll(".checklist-actions, .composition-ui, .ix-panel, .blank-entry, .set-case-nav, .set-stage-nav, .ord-ui, .tf-opt, .tf-feedback, .fill > .hint")
    .forEach(function (n) { n.remove(); });
  c.querySelectorAll(".set-plot").forEach(function(n){if(!n.classList.contains("sp-answer"))n.remove();});
  c.querySelectorAll(".blank-input, .blank-mark").forEach(function (n) { n.remove(); });
  c.querySelectorAll(".blank-answer").forEach(function (n) { n.hidden = false; });
  c.querySelectorAll(".ix-hidden").forEach(function (n) { n.classList.remove("ix-hidden"); });
  c.querySelectorAll(".checklist").forEach(function(n){n.querySelectorAll(".ix-msg").forEach(function(message){message.remove();});});
  c.querySelectorAll(".checklist-input").forEach(function(n){n.disabled=true;n.checked=n.getAttribute("data-correct")==="true";});
  c.querySelectorAll(".tf-quiz").forEach(function (q) { q.classList.remove("tf-js"); });
  c.querySelectorAll("details").forEach(function (d) { d.open = true; });
  c.querySelectorAll(".case").forEach(function (d) { d.hidden = false; });
  c.removeAttribute("id");
  c.style.display = "";
  c.querySelectorAll("[id]").forEach(function (n) { n.removeAttribute("id"); });
  return c;
}
function initRefs() {
  var open = [], data = {page:"",boxes:{}}, cache = document.getElementById("book-reference-data"), targets = Object.create(null);
  if(cache)try { data=JSON.parse(cache.textContent); } catch(_) {}
  function reference(a) {
    var href=a.getAttribute("href")||"", key=a.getAttribute("data-xref"), hash=href.indexOf("#"), id=hash>=0?href.slice(hash+1):"";
    if(!/^box-/.test(id))return null;
    if(!key)key=href.charAt(0)==="#"?(data.page||"")+"#"+id:href.replace(/^\.\//,"");
    var parts=key.split("#"), local=parts[0]===(data.page||"")||href.charAt(0)==="#"&&!a.getAttribute("data-xref");
    return {key:key,id:id,local:local,href:href};
  }
  function newTab(a) {
    a.setAttribute("target","_blank");
    var rel=(a.getAttribute("rel")||"").split(/\s+/).filter(Boolean);
    if(rel.indexOf("noopener")<0)rel.push("noopener");
    a.setAttribute("rel",rel.join(" "));
  }
  function targetFor(ref) {
    if(ref.local)return document.getElementById(ref.id);
    if(!targets[ref.key]&&data.boxes&&data.boxes[ref.key]){
      var holder=document.createElement("div");holder.innerHTML=data.boxes[ref.key];
      targets[ref.key]=holder.querySelector(".thmbox");
    }
    return targets[ref.key]||null;
  }
  document.querySelectorAll("a[href]").forEach(function(a){if(reference(a))newTab(a);});
  function closePanel(entry) {
    open.slice().forEach(function(child){if(child!==entry&&entry.panel.contains(child.link))closePanel(child);});
    entry.panel.remove();
    entry.link.classList.remove("xref-open");
    entry.link.setAttribute("aria-expanded", "false");
    open = open.filter(function (e) { return e !== entry; });
  }
  document.addEventListener("click", function (ev) {
    var a = ev.target.closest && ev.target.closest("a[href]");
    if (!a || a.classList.contains("xref-jump")) return;
    var ref=reference(a);if(!ref)return;
    newTab(a);
    if (ev.button !== 0 || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey) return;
    var depth = 0, n = a;
    while ((n = n.parentElement && n.parentElement.closest(".xref-panel"))) depth++;
    if (depth >= 3) return;
    var target=targetFor(ref);
    if (!target) return;                                   // missing preview: new-tab fallback
    ev.preventDefault();
    var already = open.filter(function (e) { return e.link === a; })[0];
    if (already) { closePanel(already); return; }
    var jump = el("a", { class: "xref-jump", href: ref.href, target:"_blank", rel:"noopener", text: "פתיחת המקור בלשונית חדשה ←" });
    var close = el("button", { type: "button", class: "xref-close", "aria-label": "סגירה", text: "×" });
    var panel = el("div", { class: "xref-panel" }, [el("div", { class: "xref-head" }, [jump, close]), staticCopy(target)]);
    var block = a.closest("p, li, td, th, dd, figcaption") || a.parentElement;
    if (block.tagName === "TD" || block.tagName === "TH") block = block.closest("table");
    block.parentNode.insertBefore(panel, block.nextSibling);
    var entry = { link: a, panel: panel };
    open.push(entry);
    a.classList.add("xref-open");
    a.setAttribute("aria-expanded", "true");
    close.addEventListener("click", function () { closePanel(entry); a.focus(); });
    jump.addEventListener("click", function () { closePanel(entry); });
    typeset(panel);
  });
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape" && open.length) {
      var last = open[open.length - 1];
      closePanel(last);
      last.link.focus();
    }
  });
}

function initSetCases() {
  document.querySelectorAll(".set-cases").forEach(function (box) {
    var cases = childDivs(box, "case"), current = 0;
    if (!cases.length) return;
    if (attr(box, "navigation") === "steps") {
      var stageButtons = cases.map(function (c,i) {
        return el("button", { type:"button", class:"ix-btn ix-quiet", text:(i+1)+". "+attr(c,"title"), onclick:function () { current=i;showStage(); } });
      });
      function showStage() {
        closeInputKeys();
        cases.forEach(function (c,i) { c.hidden=i!==current;stageButtons[i].setAttribute("aria-pressed",String(i===current)); });
      }
      box.insertBefore(el("div", {class:"set-stage-nav",role:"group","aria-label":"שלבי התרגול"},stageButtons),box.firstChild);
      showStage();return;
    }
    var select = el("select", { "aria-label":"בחירת מקרה" });
    cases.forEach(function (c,i) { select.appendChild(el("option", { value:String(i), text:(i+1)+". "+attr(c,"title") })); });
    var previous = el("button", { type:"button", class:"ix-btn ix-quiet", text:"הקודם", onclick:function () { current--;show(); } });
    var next = el("button", { type:"button", class:"ix-btn ix-quiet", text:"הבא", onclick:function () { current++;show(); } });
    function show() { cases.forEach(function(c,i){c.hidden=i!==current;});select.value=String(current);previous.disabled=current===0;next.disabled=current===cases.length-1; }
    select.addEventListener("change", function () { current=+select.value;show(); });
    box.insertBefore(el("div", { class:"set-case-nav" }, [previous,select,next]),box.firstChild);
    show();
  });
}
function initComposition(box){
  var fields={},previews={},ui=el("div",{class:"composition-ui"}),inputs=el("div",{class:"composition-fields"}),msg=el("div",{class:"ix-msg","aria-live":"polite"}),result=el("div",{class:"as-formula",dir:"ltr"});
  ["g","f"].forEach(function(name){
    var input=mathInput({type:"text",class:"blank-input composition-"+name,dir:"ltr","aria-label":"הפונקציה "+name},"expr");fields[name]=input;
    var preview=el("span",{class:"as-field-preview ix-preview",dir:"ltr"});previews[name]=preview;
    var entry=el("span",{class:"as-field as-expr-field composition-entry"},[input,preview]);
    bindInputKeys(input,"expr",true);
    inputs.appendChild(el("label",{class:"composition-field",dir:"ltr"},[el("span",{html:mx("\\("+name+"(x)=\\)")}),entry]));
    function renderPreview(){
      preview.innerHTML="";
      if(!input.value.trim())return;
      try{var parsed=parsedSoFar(readInput(input),parseExpr);
      if(parsed)showParsed(preview,"\\("+tex(parsed.node)+"\\)",parsed.whole);}catch(_){}
    }
    input.addEventListener("input",function(){say(msg,"");result.replaceChildren();renderPreview();});
    input.addEventListener("focus",renderPreview);
    input.addEventListener("keydown",function(e){if(e.key==="Enter"&&!e.isComposing){e.preventDefault();check();}});
  });
  function check(){
    try{
      var r=checkComposition(attr(box,"target"),readInput(fields.f),readInput(fields.g));
      result.innerHTML=r.node?mx("\\(f(g(x))="+tex(r.node)+"\\)"):"";typeset(result);say(msg,r.msg,r.ok?"good":r.empty?"info":"bad");
    }catch(e){result.replaceChildren();say(msg,errMsg(e),"bad");}
  }
  ui.appendChild(inputs);ui.appendChild(el("div",{class:"ix-bar"},[
    el("button",{type:"button",class:"ix-btn ix-main",text:"בדיקת ההרכבה",onclick:check}),
    el("button",{type:"button",class:"ix-btn ix-quiet",text:"רמז",onclick:function(){say(msg,"מה מחשבים קודם? זו g. מה עושים לתוצאה? זו f.","info");}}),
    el("button",{type:"button",class:"ix-btn ix-quiet",text:"ניסיון חדש",onclick:function(){fields.f.value="";fields.g.value="";previews.f.replaceChildren();previews.g.replaceChildren();result.replaceChildren();say(msg,"");closeInputKeys();fields.g.focus();}})
  ]));ui.appendChild(result);ui.appendChild(msg);box.appendChild(ui);typeset(ui);
}
function initChecklist(box){
  var choices=Array.prototype.map.call(box.querySelectorAll(".check-option"),function(option){
    var input=el("input",{type:"checkbox",class:"checklist-input","data-correct":attr(option,"correct")==="true"?"true":"false"});
    return {input:input,content:option};
  });
  var status=el("div",{class:"ix-msg","aria-live":"polite"}),list=el("div",{class:"checklist-options",role:"group","aria-label":attr(box,"aria-label")||"סמנו את כל האפשרויות המתאימות"});
  choices.forEach(function(choice){
    choice.input.addEventListener("change",function(){say(status,"");});
    list.appendChild(el("label",{class:"checklist-option"},[choice.input,choice.content]));
  });
  var controls=el("div",{class:"ix-bar checklist-actions"},[
    el("button",{type:"button",class:"ix-btn ix-main",text:"בדיקת הבחירה",onclick:function(){
      var ok=choices.every(function(choice){return !!choice.input.checked===(choice.input.getAttribute("data-correct")==="true");});
      say(status,ok?"✓ נכון! סימנתם את כל הנקודות השייכות לקבוצה, ורק אותן.":"הבחירה עדיין אינה נכונה. בדקו בכל נקודה את שני התנאים: האיבר הראשון בקטע הראשון, והשני בקטע השני.",ok?"good":"bad");
    }}),
    el("button",{type:"button",class:"ix-btn ix-quiet",text:"ניסיון חדש",onclick:function(){choices.forEach(function(choice){choice.input.checked=false;});say(status,"");}})
  ]);
  box.replaceChildren(list,controls,status);typeset(box);
}
function init() {
  if (root.CourseMathInput) root.CourseMathInput.configure({ toLatex:inputLatex });
  // capture phase: the mark is in place before any widget reads the value
  document.addEventListener("input", function (e) {
    var t = e.target;
    if (t && t.matches && t.matches(".blank-input")) markOr(t);
  }, true);
  initRefs();
  initBlanks();
  document.querySelectorAll(".checklist").forEach(initChecklist);
  document.querySelectorAll(".sequence-classify").forEach(initSequenceClassify);
  initSetCases();
  document.querySelectorAll(".composition-practice").forEach(initComposition);
  document.querySelectorAll(".order").forEach(initOrder);
  // Optional editor downloads must never delay hiding answers or wiring controls.
  if (root.CourseMathInput) root.CourseMathInput.load();
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();

})(typeof window !== "undefined" ? window : this);
