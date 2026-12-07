/* Bundles the home page flight (tools/mission/scene.js + the parts of
   Three.js it uses) into one minified file that Eleventy copies as is. */
import { build } from 'esbuild';
await build({
  entryPoints: ['tools/mission/scene.js'],
  outfile: 'src/assets/mission.js',
  bundle: true, minify: true, format: 'esm', target: 'es2020',
  legalComments: 'eof', logLevel: 'warning',
});
