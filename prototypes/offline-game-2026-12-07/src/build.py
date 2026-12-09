import base64, json, re, sys
S = "/private/tmp/claude-501/s/655259875348/scratchpad"
mode = sys.argv[1]  # preview | final
out = sys.argv[2]
t = open(S + "/offline.src.html").read()
frag = open(S + "/frag.glsl").read()
t = t.replace("__HK__", base64.b64encode(open(S + "/hk.woff2", "rb").read()).decode())
t = t.replace("__YS__", base64.b64encode(open(S + "/ys.woff2", "rb").read()).decode())
if mode == "final":
    look = int(sys.argv[3])
    t = re.sub(r"\n[ \t]*/\*preview\*/.*?/\*end preview\*/\n", "\n", t, flags=re.S)
    t = re.sub(r"\n[ \t]*<!--preview-->.*?<!--end preview-->\n", "\n", t, flags=re.S)
    t = t.replace("/*preview*/ true || /*end preview*/ false", "false")
    t = t.replace("var LOOK = 0;", "var LOOK = %d;" % look)
    assert "preview" not in t.lower().replace("previewing", ""), "preview left"
if mode == "preview":
    t = t.replace("</title>\n", "</title>\n    <meta name=\"claude:search\" content=\"A small paddle-and-ball game played against a character named Karman, shown on an offline page while the connection is down. You slide your paddle under the ball on a glowing night court. Three looks to switch between: a moonlit lake, a gold dusk sea and a starfield. First to seven wins.\" />\n", 1)
t = t.replace("__FRAG__", json.dumps(frag))
open(out, "w").write(t)
print(out, len(t.encode()))
