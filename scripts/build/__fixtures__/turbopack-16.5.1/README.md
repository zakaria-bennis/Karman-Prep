# Turbopack output fixtures (Next 16.5.1)

Recorded 2026-12-16 from `npm run cf:build` of this repository on a GitHub runner (Next 16.5.1,
Turbopack, Node 22, the placeholder keys of `.github/workflows/ci.yml`), for
`scripts/build/turbopack-output.mjs` and the calculator bundle checks (AR-32, AR-33, AR-66). Any
other installed Next version fails `assertPinnedNext`; re-capture these files into
`scripts/build/__fixtures__/turbopack-<version>/` and update the parsers.

Unlike the 16.3.8 capture, no probe route was needed: the real quiz route `/learn/diagnostic`
already loads the calculator's lazy group, so these are cut from its own output.

## How

```sh
npm run cf:build
A=.open-next/assets/_next/static/chunks
LAZY=$(grep -l "karman-calculator:lazy-chunk" $A/*.js)                 # the chunk with the sentinel
grep -l "$(basename "$LAZY")" $A/*.js                                   # chunks whose import() loads it
grep -l "turbopack-worker-" $A/*.js                                     # the worker call
```

## Files

- `async-import.txt`: from `static/chunks/2kei0miwo0e-f.js`, an eager chunk of `/learn/diagnostic`,
  the one loader module that loads the lazy group:
  `<id>,a=>{a.v(b=>Promise.all([...].map(b=>a.l(b))).then(()=>b(<id>)))}`. Unchanged from 16.3.8.
- `worker-call.txt`: the whole lazy chunk `static/chunks/39o5h3m-dhaok.js`. In 16.5.1 the worker call
  has a chunk of its own (16.3.8 put it beside the sentinel and `mq-root-block`), together with the
  helper module that builds the worker URL; the helper's export is now named `f` (was `default`):
  `a.v(a.r(<helper>).f("static/chunks/turbopack-worker-<hash>.js",[<chunks>]))`.
- `worker-runtime-helper.txt`: the start of the worker bootstrap
  (`static/chunks/turbopack-worker-3u9zil6-2a08n.js`), which reads the `#params=` list: chunk URLs,
  asset suffix, chunk base path, `NEXT_DEPLOYMENT_ID`, `NEXT_CLIENT_ASSET_SUFFIX`, as in 16.3.8.
- `page_client-reference-manifest.js`: `.next/server/app/learn/diagnostic/page_client-reference-manifest.js`.
  16.5.1 writes it as a small program (paths built from short prefixes, ranges picked by `r(...)`), so
  it is run, not read. Every chunk path carries the deployment id (`?dpl=<commit>-<build>`);
  `eagerFiles` drops it, because the file is the same.
- `expected.json`: values read from those files; `workerUrl` is the URL for origin
  `http://localhost:8787` with no deployment id (the asset server serves a chunk the same with or
  without `?dpl=`), and `probeChunk` is the original path of `async-import.txt`.
