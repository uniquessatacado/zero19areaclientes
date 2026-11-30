// Monte sua peça (30/11 (2)): copia para o 019 as regras e o desenho da peça do NovoVenduss (src/lib/zero19Studio.ts e
// zero19StudioRender.ts), para o 019 posicionar as estampas com a MESMA conta do site e do PDV.
// Uso: node scripts/sync-studio-core.mjs [pasta do NovoVenduss] (padrão: ../novo venduss). Gera loja-estampas/studio-core.js.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const venduss = path.resolve(process.argv[2] || path.join(root, '..', 'novo venduss'));
const require = createRequire(path.join(venduss, 'package.json'));
const { build } = require(require.resolve('esbuild', { paths: [path.dirname(require.resolve('vite'))] }));
const entry = `export * from './src/lib/zero19Studio';\nexport * from './src/lib/zero19StudioRender';`;
const result = await build({ stdin: { contents: entry, resolveDir: venduss, loader: 'ts' }, bundle: true, format: 'esm', target: 'es2020', write: false, legalComments: 'none' });
const header = '// GERADO por scripts/sync-studio-core.mjs a partir do NovoVenduss (src/lib/zero19Studio.ts + zero19StudioRender.ts). Não edite aqui.\n';
fs.writeFileSync(path.join(root, 'loja-estampas', 'studio-core.js'), header + result.outputFiles[0].text);
console.log('loja-estampas/studio-core.js atualizado a partir de', venduss);
