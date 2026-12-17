// Step 3: a wall-builder selection becomes the list of layers it is costed for, exterior to
// interior, plus the layers added by rule. Only the fields the wall builder offers for the
// wall type are read.
import wallData from '../../data/generated/wall-data.json'
import doubleStudData from '../../data/generated/double-stud-data.json'
import continuousIns from '../../data/generated/continuous-ins.json'
import boundaryOptions from '../../data/generated/boundary-options.json'
import icfData from '../../data/generated/icf-data.json'

const MM_PER_IN = 25.4
const NOT_FINISHED = { status: 'notCosted', reason: 'wall not finished' }
// The rule layers this function knows where to place.
const RULE_PLACED = ['strapping']
const noInch = (spacing) => (spacing || '').replace('"', '')

// '1-1/2"' -> 1.5
function thicknessIn(label) {
  const [whole, frac] = label.replace('"', '').split('-')
  if (frac === undefined) {
    return whole.includes('/') ? fraction(whole) : parseFloat(whole)
  }
  return parseInt(whole, 10) + fraction(frac)
}
function fraction(text) {
  const [n, d] = text.split('/')
  return parseInt(n, 10) / parseInt(d, 10)
}

function contInsKnown(type, thickness) {
  const data = continuousIns[type === 'PIC' ? 'Polyiso' : type]
  return Boolean(data?.thicknesses[thickness])
}

function optionLabel(group, id) {
  return boundaryOptions[group].options.find((o) => o.id === id)?.label ?? id
}

// Whether a layer rule applies to this wall; `layers` are those built so far.
function ruleApplies(rule, wallType, layers) {
  if (!rule.applies_to.includes(wallType)) return false
  if (rule.when === 'always') return true
  const threshold = rule.when.exterior_continuous_insulation_in_at_least
  if (threshold === undefined) throw new Error(`Unknown layer rule condition: ${JSON.stringify(rule.when)}`)
  const ci = layers.find((l) => l.slot === 'continuousInsulation')
  return Boolean(ci) && thicknessIn(ci.lookup.key.split('|')[1]) >= threshold
}

export default function wallToLayers(wall, builtIn, { assumed = false } = {}) {
  const w = wall || {}
  const { wallType } = w
  if (!['wood', 'steel', 'icf'].includes(wallType)) return NOT_FINISHED

  const pickBy = assumed ? 'assumed wall' : 'pick'
  const layer = (slot, section, key, addedBy, description, extra = {}) =>
    ({ slot, instance: 1, lookup: { section, key }, addedBy, description, ...extra })

  // Cladding, sheathing and interior finish, with the wall builder's defaults where not chosen.
  const claddingId = w.claddingId || boundaryOptions.cladding.defaults[wallType]
  const cladding = layer('cladding', 'cladding', claddingId, w.claddingId ? pickBy : 'wall builder default',
    optionLabel('cladding', claddingId))
  const sheathingId = w.sheathingId || boundaryOptions.sheathing.defaults?.[wallType]
  const sheathing = layer('sheathing', 'sheathing', sheathingId, w.sheathingId ? pickBy : 'wall builder default',
    optionLabel('sheathing', sheathingId))
  const finish = layer('interiorFinish', 'interior_finish', 'drywall', 'wall builder default', '1/2 in drywall')

  if (wallType === 'icf') {
    const form = icfData.forms.find((f) => f.label === w.icfFormThickness)
    if (!form) return NOT_FINISHED
    return {
      status: 'ok', wallType, hasServiceWall: false,
      layers: [cladding, layer('icfForm', 'icf_form', form.label, pickBy, `ICF form, ${form.label} EPS each side`), finish],
    }
  }

  const wood = wallData.wood
  const hasServiceWall = wallType === 'wood' && Boolean(w.hasServiceWall)
  const assemblyType = w.assemblyType || 'single'
  const spacing = noInch(w.studSpacing)
  const spacingData = wallData[wallType].spacings[spacing]
  if (!spacingData) return NOT_FINISHED

  // The primary wall: its framing and cavity layers, and its continuous insulation.
  let continuous = null
  let primary
  if (assemblyType === 'doubleStud') {
    if (wallType !== 'wood') return NOT_FINISHED
    const { outerStud, innerStud, plate, doubleStudMaterial } = w
    const entry = doubleStudData[spacing]?.[`${outerStud}+${innerStud}|${plate}|${doubleStudMaterial}`]
    if (!entry) return NOT_FINISHED
    const depth = (stud) => wood.studs[stud].depth_mm / MM_PER_IN
    const gapIn = (wood.studs[plate].depth_mm - wood.studs[outerStud].depth_mm - wood.studs[innerStud].depth_mm) / MM_PER_IN
    const framing = (stud, instance) =>
      layer('framing', 'framing', `wood|${stud}|${spacing}`, pickBy, `${stud} studs at ${spacing} in`, { instance })
    // The fill in each stud row is a cavity fill; the same material in the gap is its own item.
    const fill = (slot, section, depthIn, instance, what) =>
      layer(slot, section, doubleStudMaterial, pickBy, `${doubleStudMaterial}, ${what}`, { instance, depthIn })
    primary = [
      layer('plates', 'plates', plate, pickBy, `${plate} plates`),
      framing(outerStud, 1), fill('cavityInsulation', 'fill', depth(outerStud), 1, `${outerStud} cavity`),
      ...(gapIn > 1e-9 ? [fill('gapFill', 'gap_fill', gapIn, 1, 'gap between the rows')] : []),
      framing(innerStud, 2), fill('cavityInsulation', 'fill', depth(innerStud), 2, `${innerStud} cavity`),
    ]
  } else {
    if (assemblyType !== 'single') return NOT_FINISHED
    const entry = spacingData.materials[w.cavityMaterial]?.[w.cavityType]
    if (!entry) return NOT_FINISHED
    if (w.contInsType && !hasServiceWall) {
      if (w.contInsThickness === undefined || w.contInsThickness === null) return NOT_FINISHED
      if (w.contInsThickness !== 'None') {
        if (!contInsKnown(w.contInsType, w.contInsThickness)) return NOT_FINISHED
        continuous = layer('continuousInsulation', 'continuous_insulation', `${w.contInsType}|${w.contInsThickness}`,
          pickBy, `${w.contInsType} ${w.contInsThickness}`)
      }
    }
    const cavityRow = builtIn.taxonomyLookup.aboveGroundWalls.cavity_insulation[`${wallType}|${w.cavityMaterial}|${w.cavityType}`]
    const studDepthIn = wallData[wallType].studs[entry.stud].depth_mm / MM_PER_IN
    primary = [
      layer('framing', 'framing', `${wallType}|${entry.stud}|${spacing}`, pickBy, `${entry.stud} studs at ${spacing} in`),
      layer('cavityInsulation', 'cavity_insulation', `${wallType}|${w.cavityMaterial}|${w.cavityType}`, pickBy,
        `${w.cavityMaterial} ${w.cavityType}`, cavityRow?.per_inch ? { depthIn: studDepthIn } : {}),
    ]
  }

  // A service wall: the primary has no continuous insulation, no strapping, and no interior finish.
  let service = []
  if (hasServiceWall) {
    const svcSpacing = noInch(w.serviceSpacing)
    const svcEntry = wood.spacings[svcSpacing]?.materials[w.serviceCavityMaterial]?.[w.serviceCavityType]
    const material = w.interiorLayerMaterial
    if (!svcEntry) return NOT_FINISHED
    const isPanel = boundaryOptions.sheathing.options.some((o) => o.id === material)
    if (material && !isPanel && !contInsKnown(material, w.interiorLayerThickness)) return NOT_FINISHED
    continuous = null
    service = [
      !material ? null : isPanel
        ? layer('interiorLayer', 'interior_layer', material, pickBy, optionLabel('sheathing', material))
        : layer('interiorLayer', 'interior_layer', `${material}|${w.interiorLayerThickness}`, pickBy,
          `${material} ${w.interiorLayerThickness}`),
      layer('serviceFraming', 'service_framing', `${svcEntry.stud}|${svcSpacing}`, pickBy,
        `${svcEntry.stud} service studs at ${svcSpacing} in`),
      layer('serviceCavityInsulation', 'cavity_insulation', `wood|${w.serviceCavityMaterial}|${w.serviceCavityType}`,
        pickBy, `${w.serviceCavityMaterial} ${w.serviceCavityType}`),
    ]
    service = service.filter(Boolean)
    const svcRow = builtIn.taxonomyLookup.aboveGroundWalls.cavity_insulation[`wood|${w.serviceCavityMaterial}|${w.serviceCavityType}`]
    if (svcRow?.per_inch) service[service.length - 1].depthIn = wood.studs[svcEntry.stud].depth_mm / MM_PER_IN
  }
  if (assemblyType === 'doubleStud') continuous = null

  // Layers added by rule, each placed where its slot belongs.
  const ruleLayers = {}
  const exterior = [cladding, ...(continuous ? [continuous] : [])]
  for (const [ruleId, rule] of Object.entries(builtIn.layerRules)) {
    if (!ruleApplies(rule, wallType, exterior)) continue
    if (!RULE_PLACED.includes(rule.adds)) {
      throw new Error(`Layer rule ${ruleId} adds "${rule.adds}", which wallToLayers has no place for`)
    }
    ruleLayers[rule.adds] = layer(rule.adds, 'rule_layers', rule.adds, `rule:${ruleId}`, rule.description)
  }

  const outside = assemblyType === 'doubleStud'
    ? [cladding, sheathing]
    : [cladding, ruleLayers.strapping, continuous, sheathing]
  const layers = [
    ...outside, ...primary, ...service, finish,
  ].filter(Boolean)
  return { status: 'ok', wallType, hasServiceWall, layers }
}
