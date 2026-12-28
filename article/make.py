logo=open('../logo.svg').read()
def L(k): return f'<img class="d" src="logos/{k}.svg" alt=""><img class="n" src="logos/{k}-night.svg" alt="">' if k else ''
def row(k,name,*c): return f'<tr><th scope="row"><span class="u"><span class="lg">{L(k)}</span><span>{name}</span></span></th>'+''.join(f'<td data-h="{h}">{v}</td>' for h,v in c)+'</tr>'
def table(cls,head,rows): return f'<table class="{cls}"><thead><tr>'+''.join(f'<th scope="col">{h}</th>' for h in head)+'</tr></thead><tbody>'+''.join(rows)+'</tbody></table>'
A="SAT, middle half"; B="High school GPA"
t1=table('t',["University",A,B],[
 row('gatech','Georgia Tech',(A,'<b>1370 to 1530</b>'),(B,'4.17')),
 row('uga','University of Georgia',(A,'<b>1360 to 1500</b>'),(B,'4.13 to 4.40')),
 row('','Georgia College',(A,'<b>1110 to 1270</b>'),(B,'3.50 to 3.93'))])
A="Lowest SAT"; B="Lowest GPA"; C="Freshman Index"
t2=table('t four',["University",A,B,C],[
 row('kennesaw','Kennesaw State',(A,'<b>990</b>'),(B,'3.0'),(C,'2200')),
 row('gsu','Georgia State',(A,'<b>920</b>'),(B,'2.75'),(C,'2500')),
 row('augusta','Augusta University',(A,'<b>920</b>'),(B,'3.0'),(C,'2500')),
 row('georgiasouthern','Georgia Southern',(A,'<b>920</b>'),(B,'2.5'),(C,'2090'))])
A="HOPE"; B="Zell Miller"
t3=table('t',["University",A,B],[
 row('gatech','Georgia Tech',(A,'$5,256'),(B,'<b>$5,309</b>')),
 row('uga','University of Georgia',(A,'$5,017'),(B,'<b>$5,067</b>')),
 row('gsu','Georgia State',(A,'$4,590'),(B,'<b>$4,635</b>')),
 row('kennesaw','Kennesaw State',(A,'$2,850'),(B,'<b>$2,880</b>')),
 row('georgiasouthern','Georgia Southern',(A,'$2,805'),(B,'<b>$2,835</b>'))])
body=f'''
<section><p class="lead">Seven of Georgia’s public universities ask every applicant for a test score such as the SAT. A good score depends on which one you have in mind. A few consider students from a 920. At the University of Georgia, three in four admitted students scored 1360 or higher.</p>
<p>Here is what each one looks for, how your GPA changes the score you need, and what the state’s two scholarships pay.</p></section>

<section><h2>UGA, Georgia Tech and Georgia College</h2>
<p>These three publish the middle half of their students’ scores. A quarter of the students scored below that range, and a quarter scored above it.</p>
{t1}
<p class="fine">UGA and Georgia College: students admitted for fall 2026. Georgia Tech: students who enrolled in fall 2025. The GPAs are the middle half too, except Georgia Tech’s, which is the average. UGA’s counts core classes only and can go above 4.0.</p>
<p>If UGA is your goal, 1360 is a good first target and 1430 puts you near the middle. For its Honors College, the middle half scored from 1510 to 1550.</p>
<p>For Georgia Tech, pay special attention to Math. The middle half of its students scored from 700 to 790 in that section alone.</p>
<p>The score is only part of it. UGA’s admitted students also took 9 to 14 AP, IB or dual enrollment courses during high school.</p></section>

<section><h2>Kennesaw State, Georgia State, Augusta and Georgia Southern</h2>
<p>These four publish the lowest numbers they consider, and you need all three in the row. The Freshman Index is your GPA and SAT score combined into one number, explained below.</p>
{t2}
<p class="fine">For students who start between fall 2027 and summer 2028. Reading and Writing has to be at least 480 and Math at least 440. At Kennesaw State, it’s 500 and 490. Georgia State’s numbers are for its Atlanta campus. Georgia Southern’s are for Statesboro and Armstrong.</p>
<p>Meeting the minimum lets the university consider you. It doesn’t mean you’re admitted, so a score above it helps.</p></section>

<section><h2>How your GPA changes the score you need</h2>
<p>The Freshman Index is 500 times your GPA, plus 1.06 times your SAT score, minus 74.</p>
<p>Take Georgia State, which asks for a 2500. With a 3.0 GPA, you need a 1020. With a 2.75, you need an 1140. That’s why two friends applying to the same university can need different scores.</p>
<p>It also means a higher score can make up for a lower GPA. Every 100 points on the SAT count about as much as 0.2 on your GPA. The GPA here only includes the 17 courses the state requires, such as English, math and science, so it may differ from the one on your report card.</p></section>

<section><h2>HOPE and Zell Miller</h2>
<p>Georgia has two scholarships for residents who go to college in the state. HOPE goes by your grades and starts at a 3.0 GPA. Zell Miller asks for a 3.7 GPA and a 1200 on the SAT.</p>
<p>This is what each one pays per semester in the 2026 to 2027 school year, for a student taking 15 credit hours.</p>
{t3}
<p>At 15 hours, the two are close. The difference grows if you take fewer. At UGA with 12 hours, HOPE pays $4,014 and Zell Miller still pays $5,067.</p>
<p>Zell Miller has three rules that catch people out:</p>
<ul><li><strong>The 1200 has to come from one test day.</strong> Your best sections from two different days don’t add up here.</li>
<li><strong>It has to be a national SAT, taken by graduation.</strong> If your school gives the SAT during class, ask your counselor whether that one counts.</li>
<li><strong>You keep it with a 3.3 GPA in college.</strong> If you drop below that but stay at a 3.0, you can move to HOPE.</li></ul></section>

<section><h2>If you take the SAT more than once</h2>
<p>Georgia Tech and Georgia College use your highest Reading and Writing score and your highest Math score, even when they come from different days. If one section went well, you can spend the next few weeks on the other one.</p>
<p>That’s different from Zell Miller, which looks at one day at a time. Say your best Math score is a 620 from March and your best Reading and Writing score is a 600 from May. Georgia College counts that as a 1220. For Zell Miller, one of those two days has to reach 1200 by itself.</p></section>

<section><h2>When to take it</h2>
<p>The next SAT dates are March 6, May 1 and June 5, 2027.</p>
<p><strong>If you’re a junior,</strong> a spring test leaves you the summer to improve before you apply. UGA and Georgia Tech both had an early action deadline of October 15 in 2026, so plan to have your score by early October.</p>
<p><strong>If you’re a senior,</strong> a 1200 still counts for Zell Miller as long as you take the test before you graduate.</p></section>

<section class="end"><h2>Find out where you stand</h2>
<p>A full practice test gives you a score out of 1600 and shows which skills cost you the most points. You can compare it with the numbers on this page.</p>
<a class="cta" href="#">Take a free practice test</a></section>

<section class="src"><p>The numbers come from the <a href="#">University System of Georgia</a>, the <a href="#">Georgia Student Finance Commission</a>, <a href="#">UGA</a>, <a href="#">Georgia Tech</a> and <a href="#">Georgia College</a>. Checked in December 2026.</p></section>'''
css='''
@font-face{font-family:Young;src:url(young-serif-latin-400-normal.woff2)}
@font-face{font-family:Hanken;src:url(hanken-grotesk-latin-wght-normal.woff2);font-weight:100 900}
*{box-sizing:border-box;margin:0}
:root{--ink:#241a1c;--soft:#594647;--line:rgb(70 40 30/.17);--pane:rgb(253 247 240/.9);--bg:url(avenue.jpg);--back:#d3d9e0}
:root[data-mode=dark]{--ink:#f6eee6;--soft:#cdbfc0;--line:rgb(255 235 220/.17);--pane:rgb(24 21 40/.86);--bg:url(night.jpg);--back:#17162a}
html{background:var(--back);-webkit-text-size-adjust:100%}
body{font:450 18.500px/1.66 Hanken;color:var(--ink);-webkit-font-smoothing:antialiased}
.bg{position:fixed;inset:0;background:var(--bg) 50% 100%/cover}
header{position:relative;display:flex;align-items:center;gap:32px;height:68px;padding:0 48px;font-size:16px;font-weight:600}
header .k-logo{height:34px;margin-right:auto}
.mn{display:none}
.top{position:relative;padding:44px 24px 40px;text-align:center}
h1{font:400 clamp(35px,4.300vw,60px)/1.08 Young;letter-spacing:-.015em;max-width:13em;margin:auto;text-wrap:balance}
article{position:relative;width:min(820px,100% - 48px);margin:0 auto 110px;padding:60px 72px;border-radius:26px;background:var(--pane);backdrop-filter:blur(20px) saturate(1.3);-webkit-backdrop-filter:blur(20px) saturate(1.3)}
section+section{margin-top:58px}section>*+*{margin-top:18px}
h2{font:400 32px/1.16 Young;letter-spacing:-.01em;text-wrap:balance}
.lead{font-size:21.500px;line-height:1.55;font-weight:500}
p{text-wrap:pretty}
.fine{font-size:15.500px;line-height:1.55;color:var(--soft);font-weight:500}
strong{font-weight:720}
ul{padding-left:1.1em;display:grid;gap:12px}li::marker{color:var(--soft)}
table{width:100%;border-collapse:collapse;margin-top:26px!important;font-variant-numeric:tabular-nums lining-nums}
th,td{text-align:left;padding:13px 16px 13px 0;font-weight:500;font-size:17px;line-height:1.3;vertical-align:middle}
thead th{font-size:15px;font-weight:600;color:var(--soft);padding-top:0;vertical-align:bottom}
tbody tr{border-top:1px solid var(--line)}tbody th{font-weight:680}td b{font-weight:740;font-size:18.500px}
th:last-child,td:last-child{padding-right:0}
.u{display:flex;align-items:center;gap:16px}.lg{flex:none;width:92px;height:40px;display:grid;place-items:center}
.lg img{max-width:92px;max-height:40px;width:100%;height:100%;object-fit:contain}
.n{display:none}[data-mode=dark] .n{display:block}[data-mode=dark] .d{display:none}
.lg:empty{display:none}
.cta{display:inline-flex;align-items:center;height:54px;padding:0 28px;border-radius:27px;background:#f0a32a;color:#231505;font-weight:700;font-size:18px;text-decoration:none;margin-top:24px}
.src{border-top:1px solid var(--line);padding-top:24px}.src p{font-size:15.500px;color:var(--soft);font-weight:500}.src a{color:inherit;text-underline-offset:3px}
@media(max-width:700px){
:root{--bg:url(avenue-phone.jpg)}:root[data-mode=dark]{--bg:url(night-phone.jpg)}
body{font-size:17.500px}header{height:56px;padding:0 20px}header .nl{display:none}header .k-logo{height:28px}.mn{display:block}
.top{padding:26px 20px 30px}article{width:calc(100% - 20px);padding:32px 20px 36px;border-radius:22px;margin-bottom:80px}
.lead{font-size:19.500px}h2{font-size:27px}section+section{margin-top:48px}
.t thead{display:none}.t tbody tr{display:grid;grid-template-columns:1fr 1fr;gap:4px 16px;padding:16px 0}.t.four tbody tr{grid-template-columns:1fr 1fr auto}.t td::before{white-space:nowrap}
.t tbody th{grid-column:1/-1;padding:0 0 6px;font-size:18px}.t td{padding:0}.t td::before{content:attr(data-h);display:block;font-size:14px;line-height:1.35;color:var(--soft);font-weight:550;margin-bottom:2px}
.lg{width:84px;height:36px}.u{gap:12px}}
'''
menu='<svg class="mn" width="26" height="18" viewBox="0 0 26 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M2 2h22M8 9h16M14 16h10"/></svg>'
open('index.html','w').write(f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>What SAT score do you need in Georgia?</title><style>{css}</style><script>document.documentElement.dataset.mode=new URLSearchParams(location.search).get("mode")||"light"</script></head><body><div class="bg"></div><header>{logo}<span class="nl">The SAT Program</span><span class="nl">Private tutoring</span><span class="nl">Pricing</span><span class="nl">Sign in</span>{menu}</header><div class="top"><h1>What SAT score do you need in Georgia?</h1></div><article>{body}</article></body></html>''')
