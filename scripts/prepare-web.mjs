import { mkdir, copyFile } from 'node:fs/promises';

await mkdir('www', { recursive: true });
await copyFile('index.html', 'www/index.html');
await copyFile('loading-screen.svg', 'www/loading-screen.svg');
console.log('Prepared CHAMPSWORD web assets for the native app.');
