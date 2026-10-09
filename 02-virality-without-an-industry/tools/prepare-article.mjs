// Adapt the canonical root-level build for the nested article/ reader path.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const source=fs.readFileSync(path.join(root,'pakistan_music_research_package.html'),'utf8');
const article=source.replaceAll('href="/','href="../').replaceAll('assets/hiphop-pakistan/','../assets/hiphop-pakistan/');
const target=path.join(root,'article/virality-without-an-industry.html');
for(const match of article.matchAll(/(?:href|src)="(\.\.\/[^"#]+)"/g)){
  if(!fs.existsSync(path.resolve(path.dirname(target),decodeURIComponent(match[1]))))throw Error('Missing article link: '+match[1]);
}
fs.writeFileSync(target,article);
console.log('Prepared nested article with resolvable local data and assets.');
