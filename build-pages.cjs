// Cloudflare Pages menerima hanya aset publik yang diperlukan Planner.
const fs = require('node:fs')
const path = require('node:path')
const output = path.join(__dirname, 'dist')
const files = [
  'index.html', 'manifest.webmanifest', 'sw.js', 'storage.js', 'storage.css',
  'vendor/supabase.js', 'vendor/LICENSE',
  ...['fonts', 'icons'].flatMap(dir => fs.readdirSync(path.join(__dirname, dir))
    .filter(name => /^[\w-]+\.(png|woff2)$/.test(name))
    .map(name => dir + '/' + name))
]

fs.mkdirSync(output, {recursive: true})
function checkOutput(dir) {
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const target = path.join(dir, entry.name)
    if (entry.isDirectory()) checkOutput(target)
    else if (!entry.isFile() || !files.includes(path.relative(output, target).split(path.sep).join('/'))) {
      throw new Error('Berkas di luar daftar publik dalam dist. Periksa sebelum rilis: ' + target)
    }
  }
}
checkOutput(output)
for (const file of files) {
  const destination = path.join(output, file)
  fs.mkdirSync(path.dirname(destination), {recursive: true})
  fs.copyFileSync(path.join(__dirname, file), destination)
}
console.log(files.length, 'berkas publik siap di dist/')
