import {readdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
for (const name of await readdir('src')) {
  if (name.endsWith('.js')) execFileSync(process.execPath,['--check','src/'+name],{stdio:'inherit'});
}
