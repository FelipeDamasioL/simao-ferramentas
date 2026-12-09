import fs from 'node:fs/promises';
import path from 'node:path';
// HTML is generated per request from D1. Keep assets, remove stale build-time pages.
const root=path.resolve('dist/client');
if(root!==path.join(process.cwd(),'dist','client'))throw Error('Unexpected output directory');
async function walk(directory){for(const item of await fs.readdir(directory,{withFileTypes:true})){
 const target=path.resolve(directory,item.name);if(!target.startsWith(root+path.sep)||item.isSymbolicLink())throw Error('Unexpected build output');
 if(item.isDirectory())await walk(target);else if(item.isFile()&&item.name.endsWith('.html'))await fs.unlink(target);
}}
await walk(root);
