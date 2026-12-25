import manifest from './manifest.json' with { type: 'json' };
export default {
 async fetch(request,env) {
  const url=new URL(request.url);
  if(!['/','/index.html'].includes(url.pathname))return new Response('Not found',{status:404});
  if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
  const headers={'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','X-Wandering-Fist-Version':manifest.version,ETag:'"'+manifest.sha256+'"'};
  if(request.headers.get('If-None-Match')===headers.ETag)return new Response(null,{status:304,headers});
  if(request.method==='HEAD')return new Response(null,{headers});
  const load=async i=>{
   const r=await env.ASSETS.fetch(new Request(new URL(manifest.parts[i].path,url)));
   if(!r.ok||!r.body)throw Error('Game chunk unavailable: '+i);
   return r.body.getReader();
  };
  let i=0,reader;
  try{reader=await load(i++);}catch{return new Response('Game unavailable',{status:503});}
  const stream=new ReadableStream({
   async pull(controller){try{for(;;){const {value,done}=await reader.read();if(!done){controller.enqueue(value);return;}if(i===manifest.parts.length){controller.close();return;}reader=await load(i++);}}catch(e){controller.error(e);}},
   cancel(reason){return reader?.cancel(reason);}
  });
  return new Response(stream,{headers});
 }
};
