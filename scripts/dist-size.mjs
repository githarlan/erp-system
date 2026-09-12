import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const distDir = path.resolve(__dirname, '../dist')

function walk(dir) {
  let total = 0
  let gzipTotal = 0
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      const [t, g] = walk(full)
      total += t
      gzipTotal += g
    } else {
      total += fs.statSync(full).size
      if (full.endsWith('.gz')) gzipTotal += fs.statSync(full).size
    }
  }
  return [total, gzipTotal]
}

function human(bytes) {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / 1024 / 1024).toFixed(2) + ' MB'
}

if (!fs.existsSync(distDir)) {
  console.error('dist 目录不存在，请先执行 vite build')
  process.exit(1)
}

const [total, gzipTotal] = walk(distDir)
console.log(`📦总结： dist: ${human(total)}  |  gzip: ${human(gzipTotal)}`)
