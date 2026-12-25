import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
const sha=b=>createHash('sha256').update(b).digest('hex');
execFileSync(process.execPath,['build.mjs'],{stdio:'inherit'});
const report=JSON.parse(fs.readFileSync('build-report.json','utf8'));
const manifest=JSON.parse(fs.readFileSync('manifest.json','utf8'));
const original=Buffer.concat(manifest.parts.map(p=>fs.readFileSync('assets'+p.path)));
assert.equal(sha(original),report.sourceSha256);
for(const a of report.assets){const buf=fs.readFileSync('dist/media/'+a.file);assert.equal(buf.length,a.bytes);assert.equal(sha(buf),a.file.split('.')[0]);}
const html=fs.readFileSync('dist/index.html','utf8');
assert.equal(Buffer.byteLength(html),report.htmlBytes);
const ctx=vm.createContext({window:{__wfHostedAudio:{WF_SFX_PCM:{},WF_STAGE_MUSIC_TRACKS:{}}}});
for(const a of report.audio){const source=fs.readFileSync('dist/'+a.file,'utf8');vm.runInContext(source,ctx);const b=Buffer.from(ctx.window.__wfHostedAudio[a.name][a.key],'base64');assert.equal(sha(b),a.sha256);assert.equal(b.length,a.bytes);}
for(const name of ['WF_SFX_PCM','WF_STAGE_MUSIC_TRACKS']){
 const m=original.toString('utf8').match(new RegExp('const '+name+'=(\\{[^\\n]*?\\});'));
 assert.deepEqual(JSON.parse(JSON.stringify(ctx.window.__wfHostedAudio[name])),JSON.parse(m[1]));
}
let i=0;for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)){new vm.Script(m[1],{filename:'inline-'+(++i)+'.js'});}
assert.equal(i,2);
const urls=[...html.matchAll(/\/media\/[0-9a-f]{64}\.(?:webp|png|mp3)/g)].map(x=>x[0]);
for(const url of urls)assert(fs.existsSync('dist'+url));
assert.equal(new Set(urls).size,report.assets.length);
assert.equal(urls.length,report.direct+report.bare);
console.log('PASS original SHA, every unique media hash, exact original audio maps, script syntax and all hosted media references.');
