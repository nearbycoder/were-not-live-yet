// A loopback-only build for repeatable visual and control tests. The
// shipped game is booted by src/entry.js, never by the driver below.
import { build } from 'esbuild'
import { cp, mkdir, rm } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import '../tools/build.mjs'
const destination = '.work/control-test'
await mkdir('.work', { recursive: true })
await rm(destination, { force: true, recursive: true })
await cp('dist', destination, { recursive: true })
await build({
  entryPoints: ['test/driver.js'],
  format: 'esm',
  bundle: true,
  outfile: destination + '/play/game.js',
  target: 'es2020',
  legalComments: 'eof'
})
const port = process.env.PORT || '48419'
if (!process.argv.includes('--build-only')) {
  const child = spawn(process.execPath, ['tools/serve.mjs', destination], {
    stdio: 'inherit',
    env: { ...process.env, PORT: port }
  })
  console.log(
    'Open http://127.0.0.1:' + port + '/play/?test=all in a fresh browser profile. Tests run in the page.'
  )
  child.on('exit', (code) => (process.exitCode = code))
}
