# VS-00 documentation audit

Reviewed the root README, PARAMETERS, DEVELOPMENT, LISTENING, SPECIFICATION, repository instructions, both integration prompts and all eight original AI pages against the engine, package scripts, workbench, static server and tests. Requirements and historical measurements provide context.

| Location | Finding | Correction |
|---|---|---|
| Index and overview | Empty filename slots and repeated headings | Relative links and VS-01 handoff |
| Parameters and validation | Missing names, integer-only pitch claims, exclusive minimum and speculative combined limits | Runtime descriptors, inclusive bounds and per-operation fallback |
| Effects and interactions | Empty bold operands and unsupported perceptual guarantees | Signal order, equations and labeled listening hypotheses |
| Presets | Shell account and group output where the ID belonged, blank fields and fictional profiles | Removed machine details from working files and materialized runtime differences from Studio |
| Operations | Invented calls including set_parameter and incomplete contracts | Actual module calls and executable assertions |
| Root README | Three-minute wording omitted the tail | Clarified the plan limit and linked the guide |

Output resembles shell command substitution. The original generation command is unknown. Use direct file APIs or quoted heredoc delimiters. Git already had staged AI files and prompts. The previous index may retain generated artifacts.

## Verification

Node v21.5.0 from repository root. Run `npm test` (17 passed). Reproduce the table comparison, preset renders, link checks and guide example in a POSIX shell.

```sh
node --input-type=module <<'JS'
import * as e from './engine/index.js'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const read=id=>fs.readFileSync('docs/ai/'+id+'.md','utf8')
const rows=id=>read(id).split('\n').filter(l=>l.startsWith('|`')).map(l=>l.replaceAll('`','').split('|').slice(1,-1))
assert.equal(rows('synthesis_parameters').length,Object.keys(e.definitions).length)
for(const [id,u,min,max,d,s] of rows('synthesis_parameters')){
const spec=e.definitions[id]
assert.deepEqual([u,+min,+max,+d,+s],[spec.unit||'—',spec.min,spec.max,spec.initial,spec.step])
assert.equal(e.validateVoice({[id]:+min-1})[id],+min)
assert.equal(e.validateVoice({[id]:+max+1})[id],+max)
}
assert.equal(rows('presets').length,e.presets.length)
for(const [id,name,category,description,json] of rows('presets')){
assert.deepEqual({id,name,category,description,parameters:{...e.defaultVoice,...JSON.parse(json)}},e.getPreset(id))
assert(e.createVoice({preset:id}).renderText('Hallo!').samples.some(x=>x!==0))
}
for(const file of fs.readdirSync('docs/ai')){
const doc=fs.readFileSync('docs/ai/'+file,'utf8')
for(const [,link] of doc.matchAll(/\]\(([^)#]+)/g)) assert(fs.existsSync('docs/ai/'+link),link)
}
await import('data:text/javascript,'+encodeURIComponent(read('operations_and_interfaces').split('```js')[1].split('```')[0].replace('./engine/index.js',new URL('./engine/index.js',import.meta.url).href)))
console.log('passed',Object.keys(e.definitions).length,e.presets.length)
JS
```

Browser playback, performance, cross-runtime parity and human listening were outside this run. See [development history](../../DEVELOPMENT.md) for prior checks. Continue with [VS-01](application_overview.md).
