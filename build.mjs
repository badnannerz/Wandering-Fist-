import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const sha=b=>createHash('sha256').update(b).digest('hex');
const manifest=JSON.parse(fs.readFileSync('manifest.json','utf8'));
const original=Buffer.concat(manifest.parts.map(p=>{
  const b=fs.readFileSync('assets'+p.path);
  assert.equal(b.length,p.size);assert.equal(sha(b),p.sha256);return b;
}));
assert.equal(original.length,manifest.total);assert.equal(sha(original),manifest.sha256);
let html=original.toString('utf8');
assert.equal(Buffer.from(html).compare(original),0,'original UTF8 roundtrip');
assert.equal(html.split('<head>').length,2,'head declaration');
html=html.replace('<head>','<head><meta charset="utf-8">');
const out='dist';fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(path.join(out,'media'),{recursive:true});
const media=new Map();let direct=0,bare=0;
function saveMedia(encoded,extension){
 const data=Buffer.from(encoded,'base64');
 assert.equal(data.toString('base64'),encoded,'lossless base64');
 if(extension==='png')assert.equal(data.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 if(extension==='webp')assert.equal(data.toString('ascii',8,12),'WEBP');
 if(extension==='mp3')assert(data.toString('ascii',0,3)==='ID3'||data[0]===255);
 const hash=sha(data),file=hash+'.'+extension;
 if(!media.has(file)){fs.writeFileSync(path.join(out,'media',file),data);media.set(file,data.length);}
 return '/media/'+file;
}
// Complete data URIs: CSS backgrounds, markup and JS Image/Audio URLs.
html=html.replace(/data:(image\/(?:png|webp)|audio\/mpeg);base64,([A-Za-z0-9+/=]{24,})/g,(_,mime,b)=>{direct++;return saveMedia(b,{'image/png':'png','image/webp':'webp','audio/mpeg':'mp3'}[mime]);});
// Sprite tables store PNG/WebP base64 without prefixes. Preserve short and
// long data equally and accept only fully quoted typed base64.
html=html.replace(/(["'])(iVBORw0KGgo[A-Za-z0-9+/=]{24,}|UklGR[A-Za-z0-9+/=]{24,})\1/g,(whole,q,b)=>{
 const bin=Buffer.from(b,'base64');
 const ext=b.startsWith('iVBOR')?'png':'webp';
 if(ext==='webp'&&bin.toString('ascii',8,12)!=='WEBP')return whole;
 bare++;return q+saveMedia(b,ext)+q;
});
let prefixed=0;
html=html.replace(/(["'])(data:image\/(?:png|webp);base64,)\1\s*\+\s*(b|src|data)\b/g,(_,q,m,v)=>{prefixed++;return 'wfHostedImage('+JSON.stringify(m)+','+v+')';});
const special='(k==="idle"?"data:image/png;base64,":"data:image/webp;base64,")+b';
assert.equal(html.split(special).length,2,'known Nyx image prefix');
html=html.replace(special,'wfHostedImage(k==="idle"?"data:image/png;base64,":"data:image/webp;base64,",b)');
assert.equal(prefixed,7,'all original direct sprite prefixes');
// Keep the exact PCM and OGG byte strings consumed by the original audio
// routines, but move their literal maps to separately loaded JS blocks so
// no one HTML response is huge. These are data only, not synthesized audio.
const audioFiles=[];let audioCount=0;
for(const name of ['WF_SFX_PCM','WF_STAGE_MUSIC_TRACKS']){
 const re=new RegExp('const '+name+'=(\\{[^\\n]*?\\});');
 const match=html.match(re);
 assert(match,'all original audio literals located: '+name);
 const rows=JSON.parse(match[1]);html=html.replace(re,'const '+name+'=window.__wfHostedAudio.'+name+';');
 for(const [key,value] of Object.entries(rows)){
  assert(typeof value==='string');const bytes=Buffer.from(value,'base64');assert.equal(bytes.toString('base64'),value);
  const file='audio-'+String(audioCount++).padStart(3,'0')+'.js';
  const text='window.__wfHostedAudio.'+name+'['+JSON.stringify(key)+']='+JSON.stringify(value)+';\n';
  fs.writeFileSync(path.join(out,file),text);audioFiles.push({file,name,key,sha256:sha(bytes),bytes:bytes.length});
 }
}
assert.equal(html.split('<script>').length,2,'original inline script');
const audioTags=audioFiles.map(x=>'<script src="/'+x.file+'"></script>').join('');
html=html.replace('<script>','<script>window.__wfHostedAudio={WF_SFX_PCM:{},WF_STAGE_MUSIC_TRACKS:{}};</script>'+audioTags+
'<script>function wfHostedImage(prefix,value){return value.startsWith("/media/")?value:prefix+value;}\n');
const remaining=html.match(/[A-Za-z0-9+/=]{4096,}/g)||[];
assert.equal(remaining.length,0,'no unexplained huge inline data');
fs.writeFileSync(path.join(out,'index.html'),html);
fs.writeFileSync(path.join(out,'_headers'),'/media/*\n  Cache-Control: public, max-age=31536000, immutable\n/\n  X-Wandering-Fist-Version: '+manifest.version+'\n/index.html\n  X-Wandering-Fist-Version: '+manifest.version+'\n');
assert(Buffer.byteLength(html)<4*1024*1024,'small document');
const files=fs.readdirSync(out,{recursive:true,withFileTypes:true}).filter(x=>x.isFile());
for(const f of files)assert(fs.statSync(path.join(f.parentPath||f.path,f.name)).size<=25*1024*1024,'Cloudflare asset size');
const report={sourceSha256:manifest.sha256,originalBytes:original.length,htmlBytes:Buffer.byteLength(html),direct,bare,prefixed,pngWebpAndMp3:media.size,audioFiles:audioFiles.length,assets:[...media].map(([file,bytes])=>({file,bytes})),audio:audioFiles};
fs.writeFileSync('build-report.json',JSON.stringify(report,null,2));
console.log('Verified source SHA, extracted',direct,bare,'references;',media.size,'unique original media and',audioFiles.length,'audio blocks;',report.htmlBytes,'bytes of HTML.');
