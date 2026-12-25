import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Readable} from 'node:stream';
import {createHash} from 'node:crypto';
import manifest from './manifest.json' with {type:'json'};
import worker from './worker.mjs';
const base='https://wandering-fist.example';
const env={ASSETS:{async fetch(r){const path=new URL(r.url).pathname;if(!manifest.parts.some(x=>x.path===path))return new Response(null,{status:404});return new Response(Readable.toWeb(fs.createReadStream('assets'+path)));}}};
const res=await worker.fetch(new Request(base),env);
assert.equal(res.status,200);
assert.equal(res.headers.get('x-wandering-fist-version'),'0.392');
const sha=createHash('sha256');let total=0;
for await(const b of res.body){sha.update(b);total+=b.length;}
assert.equal(total,manifest.total);
assert.equal(sha.digest('hex'),manifest.sha256);
for(const p of manifest.parts){const data=fs.readFileSync('assets'+p.path);assert(data.length<=25*1024*1024);assert.equal(createHash('sha256').update(data).digest('hex'),p.sha256);}
for(const [path,method,status] of [['/index.html','HEAD',200],['/_chunks/00.bin','GET',404],['/','POST',405]])assert.equal((await worker.fetch(new Request(base+path,{method}),env)).status,status);
assert.equal((await worker.fetch(new Request(base,{headers:{'If-None-Match':res.headers.get('etag')}}),env)).status,304);
console.log('PASS byte-identical Worker HTML, '+total+' bytes in '+manifest.parts.length+' chunks; HEAD, 304, route isolation and asset size limits.');
