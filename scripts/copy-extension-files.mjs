import fs from 'fs';
import path from 'path';

const srcDir = path.resolve('extension');
const destDir = path.resolve('dist-extension');

fs.copyFileSync(path.join(srcDir, 'manifest.json'), path.join(destDir, 'manifest.json'));
fs.copyFileSync(path.join(srcDir, 'background.js'), path.join(destDir, 'background.js'));

const iconsSrc = path.join(srcDir, 'icons');
const iconsDest = path.join(destDir, 'icons');
fs.mkdirSync(iconsDest, { recursive: true });

for (const file of fs.readdirSync(iconsSrc)) {
  fs.copyFileSync(path.join(iconsSrc, file), path.join(iconsDest, file));
}

console.log('✅ Chrome Extension (Full-Tab) ready in dist-extension/');
