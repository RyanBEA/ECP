// @vitest-environment node
// The cost layer's module boundaries, checked by reading every import under src/.
import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const SRC = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.dirname(SRC)

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) return walk(p)
    return /\.jsx?$/.test(e.name) ? [p] : []
  })
}

const SPEC = [
  /\bimport\s+(?:[^'"()]*?\sfrom\s*)?['"]([^'"]+)['"]/g,
  /\bexport\s+[^'"()]*?\sfrom\s*['"]([^'"]+)['"]/g,
  /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
]
const rel = (p) => path.relative(SRC, p).split(path.sep).join('/')

const imports = walk(SRC).flatMap((file) => {
  const text = fs.readFileSync(file, 'utf8')
  const found = new Set()
  for (const re of SPEC) for (const m of text.matchAll(re)) found.add(m[1])
  return [...found].filter((s) => s.startsWith('.')).map((s) => ({
    from: rel(file), to: rel(path.resolve(path.dirname(file), s)),
  }))
})

const inDir = (p, dir) => p.startsWith(`${dir}/`)
const isTest = (p) => /\.test\.jsx?$/.test(p)
const offending = (pred) => imports.filter(pred).map((i) => `${i.from} -> ${i.to}`)
const expectNone = (list) => expect(list, list.join('\n')).toEqual([])

describe('module boundaries', () => {
  it('the scanner sees the import of ./transport.js in src/costSystem/index.js', () => {
    expect(imports).toContainEqual({ from: 'costSystem/index.js', to: 'costSystem/transport.js' })
  })

  it('nothing outside src/costing/ imports src/costSystem/', () => {
    expectNone(offending((i) => !inDir(i.from, 'costing') && !inDir(i.from, 'costSystem') && inDir(i.to, 'costSystem')))
  })

  it('nothing outside src/costing/ imports a file under src/costing/ other than index.js', () => {
    expectNone(offending((i) => !inDir(i.from, 'costing') && inDir(i.to, 'costing') && i.to !== 'costing/index.js'))
  })

  it('src/costSystem/ imports nothing from src/costing/', () => {
    expectNone(offending((i) => inDir(i.from, 'costSystem') && inDir(i.to, 'costing')))
  })

  it('only src/costSystem/transport.js (and tests in src/costSystem/) import src/costSystemStandIn/', () => {
    expectNone(offending((i) => inDir(i.to, 'costSystemStandIn') && !inDir(i.from, 'costSystemStandIn')
      && i.from !== 'costSystem/transport.js'
      && !(isTest(i.from) && inDir(i.from, 'costSystem'))))
  })

  it('src/costSystemStandIn/ imports nothing from src/ except src/data/generated/', () => {
    expectNone(offending((i) => inDir(i.from, 'costSystemStandIn') && !inDir(i.to, 'costSystemStandIn')
      && !inDir(i.to, 'data/generated')))
  })

  it('the cost modules import nothing from src/components/ or src/App.jsx', () => {
    expectNone(offending((i) => ['costing', 'costSystem', 'costSystemStandIn'].some((d) => inDir(i.from, d))
      && (inDir(i.to, 'components') || i.to === 'App.jsx')))
  })

  it('src/costing/ imports src/data/ecpData.js only in test files', () => {
    expectNone(offending((i) => inDir(i.from, 'costing') && !isTest(i.from) && i.to === 'data/ecpData.js'))
  })
})

const mainExists = (() => {
  try {
    execFileSync('git', ['rev-parse', '--verify', '--quiet', 'refs/heads/main'], { cwd: ROOT, stdio: 'ignore' })
    return true
  } catch { return false }
})()

describe('production untouched', () => {
  const run = mainExists ? it : it.skip
  run('src/components, App, ecpData, compute.js and the YAML materials are unchanged from main', () => {
    const out = execFileSync('git', ['diff', '--name-only', 'main', '--',
      'src/components', 'src/App.jsx', 'src/App.css', 'src/data/ecpData.js', 'scripts/compute.js', 'data/materials'],
    { cwd: ROOT, encoding: 'utf8' })
    expect(out.trim().split('\n').filter(Boolean)).toEqual([])
  })
})
