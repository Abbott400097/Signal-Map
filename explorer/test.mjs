import assert from 'node:assert/strict';
import worker from './dist/server/index.js';
const base='https://example.com';
const call=(path,opts)=>worker.fetch(new Request(base+path,opts));
assert.equal((await call('/')).status,200);
assert.match(await (await call('/')).text(), /SignalMap Explorer/);
assert.equal((await call('/site.js')).status,200);
assert.equal((await call('/site.css')).status,200);
assert.ok((await (await call('/buildings.geojson')).json()).features.length>100);
assert.equal((await call('/constructor')).status,404);
assert.equal((await call('/api/events',{method:'POST'})).status,405);
assert.equal((await call('/api/events?from=no')).status,400);
let accessed;
globalThis.fetch=async (u, opts)=> {
 accessed=new URL(u.toString()); assert.equal(opts.redirect,'error');
 return Response.json({items:[
   {id:'x',title:'Test',startTime:new Date().toISOString(),status:'ACTIVE',someInternalField:'not public'},
   {id:'y',title:'Cancelled',startTime:new Date().toISOString(),status:'CANCELLED'}
 ]});
};
const ok=await call('/api/events');
assert.equal(ok.status,200);
assert.equal(accessed.origin,'https://hdmap.live');
assert.equal(accessed.pathname,'/api/events');
const {items}=await ok.json();
assert.equal(items.length,1);
assert.equal(items[0].id,'x');
assert.equal(items[0].someInternalField,undefined);
globalThis.fetch=async()=>new Response('bad',{status:500});
assert.equal((await call('/api/events')).status,503);
console.log('SignalMap worker checks passed');
