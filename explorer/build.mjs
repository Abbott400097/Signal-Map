import { build } from 'esbuild';
import { readFile, mkdir, writeFile, copyFile } from 'node:fs/promises';
await mkdir('.build', {recursive:true});
await mkdir('dist/server', {recursive:true});
await mkdir('dist/.openai', {recursive:true});
const common = { bundle: true, minify: true, charset:'utf8', logLevel:'warning' };
const page = await build({...common, entryPoints:['src/client.tsx'], alias:{'@':'./src'},
  jsx:'automatic', define:{'process.env.NODE_ENV':'"production"'}, loader:{'.png':'dataurl'},
  outdir:'.build/ui', write:false});
const pick = suffix => page.outputFiles.find(f=>f.path.endsWith(suffix)).text;
const html = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="description" content="Explore UNC Chapel Hill campus events on a map."><title>SignalMap Explorer</title><link rel="stylesheet" href="/site.css"><script defer src="/site.js"></script><div id="root"><p class="boot">Loading SignalMap…</p></div><noscript>Enable JavaScript to use the interactive campus map.</noscript></html>';
const css = ':root{--font-display:Georgia,serif}.boot{padding:24px}.venue-link{cursor:pointer}'+pick('.css');
const files = {'/':['text/html; charset=utf-8',html], '/site.js':['text/javascript; charset=utf-8',pick('.js')],
 '/site.css':['text/css; charset=utf-8',css], '/buildings.geojson':['application/geo+json',await readFile('assets/buildings.geojson','utf8')]};
await writeFile('.build/assets.mjs','export const files='+JSON.stringify(files)+';');
await build({...common, entryPoints:['worker.mjs'], format:'esm', platform:'neutral', outfile:'dist/server/index.js'});
await copyFile('.openai/hosting.json','dist/.openai/hosting.json');
