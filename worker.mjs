// Existing Worker name remains unchanged. With asset-first routing, media and
// index.html are delivered directly by Cloudflare's static assets service.
export default { async fetch(request,env){return env.ASSETS.fetch(request);} };
