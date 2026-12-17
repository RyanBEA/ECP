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

// Relative specifiers in a source text, each once.
function extractSpecifiers(text) {
  const found = new Set()
  for (const re of SPEC) for (const m of text.matchAll(re)) found.add(m[1])
  return [...found].filter((s) => s.startsWith('.'))
}

// The src-relative file a specifier names, seen from the importing file (src-relative). A directory
// becomes <dir>/index.js; an extensionless name tries .js, .jsx, then /index.js; a name that matches
// nothing is kept as written so the rules still see its directory.
function resolveSpecifier(fromRel, specifier) {
  const target = path.resolve(SRC, path.dirname(fromRel), specifier)
  const isFile = (p) => fs.existsSync(p) && fs.statSync(p).isFile()
  const candidates = [target, `${target}.js`, `${target}.jsx`, path.join(target, 'index.js')]
  return rel(candidates.find(isFile) ?? target)
}

const inDir = (p, dir) => p.startsWith(`${dir}/`)
const isTest = (p) => /\.test\.jsx?$/.test(p)
// The screens: the components (src/components/, including src/components/cost/), the Cost tab's own modules
// (src/costTab/) and the root component.
const isScreen = (p) => inDir(p, 'components') || inDir(p, 'costTab') || p === 'App.jsx'
const COST_DIRS = ['costing', 'costSystem', 'costSystemStandIn']

// Each rule says whether one { from, to } import breaks it.
const RULES = {
  costSystemPrivate: {
    title: 'nothing outside src/costing/ imports src/costSystem/',
    breaks: (i) => !inDir(i.from, 'costing') && !inDir(i.from, 'costSystem') && inDir(i.to, 'costSystem'),
  },
  costingPublicOnly: {
    title: 'nothing outside src/costing/ imports a file under src/costing/ other than index.js',
    breaks: (i) => !inDir(i.from, 'costing') && inDir(i.to, 'costing') && i.to !== 'costing/index.js',
  },
  screensCostingIndexOnly: {
    title: 'screens (src/components/**, src/costTab/**, src/App.jsx) import src/costing/ only through src/costing/index.js, and no other cost module',
    breaks: (i) => isScreen(i.from)
      && ((inDir(i.to, 'costing') && i.to !== 'costing/index.js') || inDir(i.to, 'costSystem') || inDir(i.to, 'costSystemStandIn')),
  },
  costSystemNotCosting: {
    title: 'src/costSystem/ imports nothing from src/costing/',
    breaks: (i) => inDir(i.from, 'costSystem') && inDir(i.to, 'costing'),
  },
  standInOnlyTransport: {
    title: 'only src/costSystem/transport.js (and tests in src/costSystem/) import src/costSystemStandIn/',
    breaks: (i) => inDir(i.to, 'costSystemStandIn') && !inDir(i.from, 'costSystemStandIn')
      && i.from !== 'costSystem/transport.js' && !(isTest(i.from) && inDir(i.from, 'costSystem')),
  },
  standInSelfContained: {
    title: 'src/costSystemStandIn/ imports nothing from src/ except src/data/generated/',
    breaks: (i) => inDir(i.from, 'costSystemStandIn') && !inDir(i.to, 'costSystemStandIn') && !inDir(i.to, 'data/generated'),
  },
  noComponents: {
    title: 'the cost modules import nothing from src/components/ or src/App.jsx',
    breaks: (i) => COST_DIRS.some((d) => inDir(i.from, d)) && (inDir(i.to, 'components') || i.to === 'App.jsx'),
  },
  noEcpDataInCosting: {
    title: 'src/costing/ imports src/data/ecpData.js only in test files',
    breaks: (i) => inDir(i.from, 'costing') && !isTest(i.from) && i.to === 'data/ecpData.js',
  },
}

const imports = walk(SRC).flatMap((file) => {
  const from = rel(file)
  return extractSpecifiers(fs.readFileSync(file, 'utf8')).map((s) => ({ from, to: resolveSpecifier(from, s) }))
})
const offending = (rule, pairs = imports) => pairs.filter(RULES[rule].breaks).map((i) => `${i.from} -> ${i.to}`)
const expectNone = (list) => expect(list, list.join('\n')).toEqual([])
const pair = (from, specifier) => ({ from, to: resolveSpecifier(from, specifier) })

describe('module boundaries', () => {
  for (const [rule, { title }] of Object.entries(RULES)) {
    it(title, () => expectNone(offending(rule)))
  }
})

describe('the scanner and the rule checks', () => {
  it('sees the import of ./transport.js in src/costSystem/index.js', () => {
    expect(imports).toContainEqual({ from: 'costSystem/index.js', to: 'costSystem/transport.js' })
  })

  it('resolves a directory specifier to its index.js', () => {
    expect(resolveSpecifier('components/x.jsx', '../costing')).toBe('costing/index.js')
  })

  it('resolves an extensionless specifier to the file that exists', () => {
    expect(resolveSpecifier('components/x.jsx', '../costing/index')).toBe('costing/index.js')
  })

  it('extracts import, side-effect import, re-export and dynamic import specifiers', () => {
    const text = "import a from './a.js'\nimport './b.js'\nexport { c } from './c.js'\nconst d = import('./d.js')\nimport e from 'react'"
    expect(extractSpecifiers(text).sort()).toEqual(['./a.js', './b.js', './c.js', './d.js'])
  })

  it.each([
    ['costSystemPrivate', 'components/Foo.jsx', '../costSystem'],
    ['costingPublicOnly', 'components/Foo.jsx', '../costing/engine.js'],
    ['screensCostingIndexOnly', 'components/cost/Result.jsx', '../../costing/engine.js'],
    ['screensCostingIndexOnly', 'components/cost/Result.jsx', '../../costing/steps/display.js'],
    ['screensCostingIndexOnly', 'components/cost/Result.jsx', '../../costSystem/index.js'],
    ['screensCostingIndexOnly', 'costTab/useCosting.js', '../costing/words.js'],
    ['screensCostingIndexOnly', 'costTab/useCosting.js', '../costSystemStandIn/index.js'],
    ['screensCostingIndexOnly', 'App.jsx', './costing/builtIn.js'],
    ['costSystemNotCosting', 'costSystem/index.js', '../costing'],
    ['standInOnlyTransport', 'components/Foo.jsx', '../costSystemStandIn'],
    ['standInSelfContained', 'costSystemStandIn/index.js', '../costing/index.js'],
    ['standInOnlyTransport', 'costing/engine.js', '../costSystemStandIn/index.js'],
    ['noComponents', 'costing/engine.js', '../components/WallBuilder.jsx'],
    ['noEcpDataInCosting', 'costing/engine.js', '../data/ecpData.js'],
  ])('%s flags %s importing %s', (rule, from, specifier) => {
    expect(offending(rule, [pair(from, specifier)])).toHaveLength(1)
  })

  it.each(['../costing/index.js', '../costing/index', '../costing'])(
    'components/Foo.jsx importing %s breaks no rule', (specifier) => {
      const p = pair('components/Foo.jsx', specifier)
      for (const rule of Object.keys(RULES)) expect(offending(rule, [p])).toEqual([])
    })

  it.each([
    ['components/cost/Result.jsx', '../../costing/index.js'],
    ['costTab/useCosting.js', '../costing'],
    ['App.jsx', './costing/index.js'],
  ])('%s importing %s (a screen using the one public entry) breaks no rule', (from, specifier) => {
    const p = pair(from, specifier)
    for (const rule of Object.keys(RULES)) expect(offending(rule, [p])).toEqual([])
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
  const title = `Points-side production files untouched since main (App.jsx, App.css and components/cost/ excepted; the Points snapshot guards App)${mainExists ? '' : ' (skipped: no main branch in this checkout)'}`
  run(title, () => {
    const out = execFileSync('git', ['diff', '--name-only', 'main', '--',
      'src/components', 'src/App.jsx', 'src/App.css', 'src/data/ecpData.js', 'scripts/compute.js', 'data/materials'],
    { cwd: ROOT, encoding: 'utf8' })
    const changed = out.trim().split('\n').filter(Boolean)
      .filter(f => f !== 'src/App.jsx' && f !== 'src/App.css' && !f.startsWith('src/components/cost/'))
    expect(changed).toEqual([])
  })
})
