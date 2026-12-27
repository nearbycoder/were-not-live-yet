import { build } from 'esbuild'
import { cp, copyFile, mkdir, rm, writeFile } from 'node:fs/promises'
import './registers.mjs'
const dev = process.argv.includes('--dev')
await rm('dist', { force: true, recursive: true })
await mkdir('dist', { recursive: true })
await cp('public', 'dist', { recursive: true })
await copyFile('LICENSE', 'dist/licenses/code.txt')
const fonts = [
  ['barlow-condensed', 600],
  ['barlow-condensed', 800],
  ['barlow', 500],
  ['barlow', 700],
  ['ibm-plex-mono', 500],
  ['bebas-neue', 400],
  ['dm-serif-display', 400]
]
await mkdir('dist/fonts', { recursive: true })
for (const [family, weight] of fonts) {
  const name = family + '-latin-' + weight + '-normal.woff2'
  await copyFile(
    'node_modules/@fontsource/' + family + '/files/' + name,
    'dist/fonts/' + family + '-' + weight + '.woff2'
  )
}
await build({
  entryPoints: { 'play/game': 'src/entry.js', site: 'src/site.js' },
  bundle: true,
  format: 'esm',
  target: 'es2020',
  outdir: 'dist',
  minify: !dev,
  legalComments: 'eof',
  logLevel: 'info'
})
await writeFile('dist/.nojekyll', '')
