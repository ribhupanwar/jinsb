import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url));
const target = path.join(root,'repo.json');
const repo=JSON.parse(fs.readFileSync(target,'utf8'));
const all=[];
for(const dir of fs.readdirSync(path.join(root,'tweaks')).sort()) {
  const folder=path.join(root,'tweaks',dir);
  if(!fs.statSync(folder).isDirectory())continue;
  const metadata=JSON.parse(fs.readFileSync(path.join(folder,'package.json'),'utf8'));
  if(!metadata.id || all.some(p=>p.id===metadata.id))throw Error('Duplicate/missing package ID');
  all.push({...metadata,script:fs.readFileSync(path.join(folder,'tweak.js'),'utf8')});
}
const ids=new Set(all.map(p=>p.id));
repo.packages=[...repo.packages.filter(p=>!ids.has(p.id)),...all];
const updated=JSON.stringify(repo,null,2)+'\n';
if(process.argv.includes('--check')) {
 if(fs.readFileSync(target,'utf8')!==updated)throw Error('Manifest out of sync');
} else fs.writeFileSync(target,updated);
