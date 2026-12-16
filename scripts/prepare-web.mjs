import { mkdir, copyFile, readFile, writeFile, cp } from 'node:fs/promises';

await mkdir('www', { recursive: true });
await copyFile('index.html', 'www/index.html');
await copyFile('styles.css', 'www/styles.css');
await copyFile('game.js', 'www/game.js');
await cp('assets', 'www/assets', { recursive: true });

// Native iPhone/iPad layout corrections for the landscape home screen.
const homeLayoutFix = `
<style id="champsword-native-layout-fix">
#home.active {
  justify-content: flex-start !important;
  align-items: stretch !important;
  text-align: initial !important;
}
#home .home-topbar {
  flex: 0 0 clamp(76px, 17vh, 130px);
  width: 100%;
  align-items: center;
  padding-top: env(safe-area-inset-top, 0px);
}
#home .mode-grid {
  top: 24%;
  height: 56%;
  align-items: stretch;
}
#home .mode-card {
  justify-content: flex-start;
  gap: 4px;
  padding: clamp(7px, 1vw, 13px);
}
#home .mode-art {
  height: auto;
  flex: 1 1 0;
  min-height: 0;
}
#home .mode-title {
  flex: 0 0 auto;
  margin: 0 0 22px;
  line-height: 1.08;
  overflow-wrap: anywhere;
}
#home .mode-spark {
  bottom: 7px;
  font-size: clamp(8px, 1vw, 12px);
  line-height: 1.05;
  padding: 0 3px;
}
#home .home-footer {
  bottom: max(2.5%, env(safe-area-inset-bottom, 0px));
}
@media (max-height: 520px) {
  #home .home-topbar { flex-basis: 17vh; }
  #home .mode-grid { top: 24%; height: 57%; }
  #home .mode-title { margin-bottom: 18px; }
}
@media (max-width: 760px) {
  #home .mode-grid { left: 5%; right: 5%; gap: 6px; }
  #home .mode-title { font-size: clamp(11px, 1.6vw, 18px); }
  #home .mode-spark { font-size: clamp(7px, .95vw, 10px); }
}
</style>`;

const output = await readFile('www/index.html', 'utf8');
if (!output.includes('champsword-native-layout-fix')) {
  await writeFile('www/index.html', output.replace('</head>', homeLayoutFix + '\\n</head>'));
}
console.log('Prepared CHAMPSWORD web assets (index.html, styles.css, game.js, assets) for Capacitor.');
