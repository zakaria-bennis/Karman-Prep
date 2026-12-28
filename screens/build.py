import json,sys,os
S='/private/tmp/claude-501/s/907851727570/scratchpad/mock/'
logo=open(S+'logo.svg').read()
css='''
@font-face{font-family:Young;src:url(f/young-serif-latin-400-normal.woff2)}
@font-face{font-family:Hanken;src:url(f/hanken-grotesk-latin-wght-normal.woff2);font-weight:100 900}
*{box-sizing:border-box;margin:0}
:root{--ink:#241a1c;--soft:#4d3b3c;--cta:#f0a32a;--sky:#eef2f4}
html,body{height:100%}
body{font:500 18px/1.45 Hanken;color:var(--ink);overflow:hidden;position:relative;background:var(--sky);-webkit-font-smoothing:antialiased}
.bg{position:absolute;inset:0;background-size:cover;background-position:50% 100%}
.veil{position:absolute;inset:0}
header{position:absolute;inset:0 0 auto;height:64px;display:flex;align-items:center;gap:32px;padding:0 48px;z-index:5;font-size:16px;font-weight:600}
header .k-logo{height:34px;margin-right:auto}
main{position:absolute;inset:64px 0 0;z-index:4}
h1{font:400 56px/1.08 Young;letter-spacing:-.015em;text-wrap:balance}
.cta{display:inline-flex;align-items:center;gap:12px;height:56px;padding:0 30px;border-radius:28px;background:var(--cta);font-weight:700;font-size:19px;color:#231505;box-shadow:0 10px 24px rgb(70 35 5/.22)}
.cta svg{width:18px}
.num{font-weight:750;font-variant-numeric:tabular-nums;letter-spacing:-.02em}
.track{height:6px;border-radius:3px;background:rgb(36 26 28/.2);position:relative}
.track i{position:absolute;inset:0 auto 0 0;border-radius:3px;background:var(--ink)}
.track b{position:absolute;top:50%;width:26px;height:26px;border-radius:50%;background:var(--ink);transform:translate(-50%,-50%);box-shadow:0 3px 8px rgb(0 0 0/.25)}
@media(max-width:700px){header{height:56px;padding:0 20px}header .nl{display:none}header .k-logo{height:28px}main{inset:56px 0 0}h1{font-size:35px}.cta{height:54px}}
'''
arrow='<svg viewBox="0 0 18 14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M1 7h15M10.500 1.500 16 7l-5.500 5.500"/></svg>'
menu='<svg class="mn" width="26" height="18" viewBox="0 0 26 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M2 2h22M8 9h16M14 16h10"/></svg>'
head='<header>'+logo+'<span class="nl">The SAT Program</span><span class="nl">Private tutoring</span><span class="nl">Pricing</span><span class="nl">Sign in</span><span class="phone">'+menu+'</span></header>'
css+='.phone{display:none}@media(max-width:700px){.phone{display:block}}'
def slider(pct): return f'<div class="track"><i style="width:{pct}%"></i><b style="left:{pct}%"></b></div>'
unis=[("Georgia Southern",0,"You meet the minimum"),("Kennesaw State",1,"You meet the minimum"),("Georgia State",0,"You meet the minimum"),("Augusta",1,"You meet the minimum"),("Georgia College",0,"In the middle half"),("UGA",1,"160 points to go"),("Georgia Tech",0,"170 points to go")]
A_css='''
main{display:block;text-align:center;padding-top:34px}
.set{display:grid;grid-template-columns:300px 300px;gap:72px;justify-content:center;margin-top:30px}
.set p{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:14px;font-weight:600}.set .num{font-size:40px;line-height:1}
.row{position:absolute;top:572px;left:50%;transform:translateX(-50%);display:grid;grid-template-columns:repeat(7,193px);color:#fff;text-shadow:0 1px 3px rgb(25 12 8/.8),0 0 16px rgb(25 12 8/.55)}
.row strong{display:block;font-size:19px;line-height:1.25;font-weight:750}.row span{font-size:16.500px;font-weight:600;line-height:1.3}
.low{position:absolute;left:0;right:0;bottom:44px}
.one{display:none}.w0{white-space:nowrap}
@media(max-width:700px){main{padding:16px 20px 0}.set{grid-template-columns:1fr 1fr;gap:24px;margin-top:18px}.set .num{font-size:30px}.set p{font-size:14.500px;margin-bottom:12px}.set .num{font-size:28px!important}
.row{display:none}.one{display:block;position:absolute;left:20px;right:20px;top:572px;color:#fff;text-shadow:0 1px 3px rgb(25 12 8/.8),0 0 16px rgb(25 12 8/.55)}.one strong{display:block;font:400 30px/1.1 Young}.one span{display:block;font-size:18px;font-weight:650;margin-top:6px}
.dots{display:flex;gap:10px;justify-content:center;margin-top:16px}.dots i{width:9px;height:9px;border-radius:50%;background:rgb(255 255 255/.75)}.dots .on{background:#fff;width:24px;border-radius:5px}.low{bottom:26px}}
'''
def A():
    t=''.join(f'<div><strong>{n}</strong><span>{s}</span></div>' for n,k,s in unis)
    dots=''.join(f'<i class="{"on" if i==4 else ""}"></i>' for i in range(7))
    return A_css,f'<main><h1>Where you stand in Georgia</h1><div class="set"><div><p><span class="w0">Your SAT score</span> <span class="num">1200</span></p>{slider(66)}</div><div><p><span class="w0">Your GPA</span> <span class="num">3.3</span></p>{slider(65)}</div></div><div class="row">{t}</div><div class="one"><strong>Georgia College</strong><span>In the middle half</span><div class="dots">{dots}</div></div><div class="low"><a class="cta">Get your study plan {arrow}</a></div></main>'
B_css='''
main{padding:0 80px}
.say{position:absolute;left:80px;top:34px;width:700px}
.say h2{font:700 25px/1.3 Hanken;margin-top:20px}.say p{margin-top:6px;font-size:19px;max-width:32em;text-wrap:pretty}
.say .cta{margin-top:24px}
.year{position:absolute;left:80px;right:80px;bottom:44px;display:grid;grid-template-columns:repeat(4,1fr);color:#fff;text-shadow:0 1px 3px rgb(25 12 8/.75),0 0 18px rgb(25 12 8/.6)}
.year::before{content:"";position:absolute;left:0;right:0;top:9px;height:2px;background:rgb(255 255 255/.65)}
.year div{position:relative;padding:34px 24px 0 0}.year div::before{content:"";position:absolute;left:0;top:2px;width:16px;height:16px;border-radius:50%;background:#fff}
.year .on::before{width:28px;height:28px;top:-4px;background:var(--cta);border:4px solid #fff}
.year strong{display:block;font:400 25px/1.15 Young}.year span{font-size:17px;font-weight:600;display:block;margin-top:4px;text-wrap:balance}
@media(max-width:700px){.say{left:20px;right:20px;top:14px;width:auto}.say h2{font-size:20px;margin-top:14px}.say p{font-size:16.500px;margin-top:4px}.say .cta{margin-top:16px}
.year{left:20px;right:20px;bottom:24px;grid-template-columns:1fr;gap:12px}.year::before{left:7px;right:auto;width:2px;height:auto;top:8px;bottom:26px}.year div{padding:0 0 0 38px}.year .on::before{left:-6px;top:0}.year strong{font-size:20px}.year span{font-size:15px;margin-top:0}}
'''
def B():
    y=[("Spring","Take your first SAT",1),("Summer","Win back the points you missed",0),("October 15","UGA and Georgia Tech, early action",0),("Graduation","Last day a 1200 counts for Zell Miller",0)]
    t=''.join(f'<div class="{"on" if o else ""}"><strong>{a}</strong><span>{b}</span></div>' for a,b,o in y)
    return B_css,f'<main><div class="say"><h1>Your SAT year in Georgia</h1><h2>Spring: take your first SAT</h2><p>The next three are on March 6, May 1 and June 5. Take one of them and you still have the summer to raise it before UGA and Georgia Tech ask.</p><a class="cta">Get your study plan {arrow}</a></div><div class="year">{t}</div></main>'
C_css='''
main{display:grid;justify-items:center;align-content:start;padding:36px 48px 0;text-align:center}
.big{font-size:140px;line-height:1;margin:16px 0 22px}.w{width:560px}.ends{display:flex;justify-content:space-between;margin-top:16px;font-size:16px;font-weight:600;color:var(--soft)}
.low{position:absolute;left:0;right:0;bottom:40px;display:grid;justify-items:center}.no{color:#fff;text-shadow:0 1px 3px rgb(25 12 8/.8),0 0 16px rgb(25 12 8/.55);margin-top:14px;font-weight:700;text-decoration:underline;text-underline-offset:4px}
@media(max-width:700px){main{padding:34px 24px 0}.big{font-size:104px;margin:18px 0 24px}.w{width:100%}}
'''
def C(): return C_css,f'<main><h1>What’s your SAT score?</h1><div class="num big">1200</div><div class="w">{slider(66)}<div class="ends"><span>400</span><span>1600</span></div></div><div class="low"><a class="cta">See where it stands {arrow}</a><span class="no">I don’t have a score yet</span></div></main>'
D_css='''
main{display:grid;justify-items:center;align-content:start;padding:36px 48px 0;text-align:center}
.next{font-size:23px;font-weight:650;margin-top:14px;max-width:34em;text-wrap:balance}
.list{display:grid;grid-template-columns:1fr auto;gap:7px 56px;margin-top:30px;font-size:20px;line-height:1.35;text-align:left}.list b{font-weight:700}.list span{color:var(--soft);font-weight:600}
.low{position:absolute;left:0;right:0;bottom:64px}
@media(max-width:700px){main{padding:16px 20px 0}h1{font-size:33px;max-width:9.5em}.next{font-size:17px;margin-top:10px;font-weight:600}.list{font-size:15.500px;gap:5px 16px;margin-top:16px;width:100%;line-height:1.3}.low{bottom:40px}}
'''
def D():
    l=[("Georgia Southern, Kennesaw State, Georgia State, Augusta","You meet the minimum"),("Georgia College","In the middle half"),("UGA","160 points to go"),("Georgia Tech","170 points to go")]
    t=''.join(f'<b>{n}</b><span>{x}</span>' for n,x in l)
    return D_css,f'<main><h1>1200 meets every minimum in Georgia</h1><p class="next">Aim for 1360 next. That’s where the middle half of UGA’s admitted students starts.</p><div class="list">{t}</div><div class="low"><a class="cta">Get your study plan {arrow}</a></div></main>'
bg=json.load(open(S+'bg.json'))
for k,f in dict(a=A,b=B,c=C,d=D).items():
    c,h=f(); g=bg[k]
    open(S+k+'.html','w').write(f'<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><style>{css}{c}{g.get("css","")}</style><div class="bg" style="background-image:url({g["img"]}.jpg)"></div><style>@media(max-width:700px){{.bg{{background-image:url({g["img"]}-phone.jpg)!important}}}}</style><div class="veil" style="background:{g["veil"]}"></div>{head}{h}')
