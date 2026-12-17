import {createHash} from 'node:crypto';
import {readdir,readFile,writeFile} from 'node:fs/promises';
const lines = [];
async function walk(dir) {
  for (const item of (await readdir(dir,{withFileTypes:true})).sort((a,b) => a.name < b.name ? -1 : 1)) {
    const file = (dir === '.' ? '' : dir + '/') + item.name;
    if (item.name === 'SHA256SUMS' || ['.git','node_modules'].includes(item.name)) continue;
    if (item.isDirectory()) await walk(file);
    else if (item.isFile()) lines.push(createHash('sha256').update(await readFile(file)).digest('hex') + '  ' + file);
  }
}
await walk('.');
await writeFile('SHA256SUMS',lines.join('\n') + '\n');
