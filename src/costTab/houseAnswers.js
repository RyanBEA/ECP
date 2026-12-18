// The Cost tab's answers about the house, and the rules between them (Cost tab design 7.3). Pure; no cost
// arithmetic. answers: { houseType, storeys, sizeBand, windowsBand, foundation, heatPump, baselineId }, a
// question not yet answered being undefined. The heat pump answer is kept for the builder's own record only:
// it is not part of what costing is asked (houseDetailsOf leaves it out).

export const HOUSE_FIELDS = ['houseType', 'storeys', 'sizeBand', 'windowsBand', 'foundation']
export const QUESTION_FIELDS = [...HOUSE_FIELDS, 'heatPump', 'baselineId']

// The values each question can hold (the buttons of HouseQuestions), for checking answers read back from storage.
export const ANSWER_VALUES = {
  houseType: ['singleDetached', 'rowEnd', 'rowMiddle', 'miniHome'],
  storeys: [1, 2],
  sizeBand: ['under2000', 'atLeast2000', 'miniHome'],
  windowsBand: ['fewer', 'typical', 'more'],
  foundation: ['basement', 'crawlSpace', 'slab'],
  heatPump: ['no', 'yes'],
  baselineId: ['codeMinimum', 'typicalTier2'],
}

// A mini-home has one value for each of these, and they cannot be changed while it is the type.
export const MINI_HOME_FIXED = { storeys: 1, sizeBand: 'miniHome', foundation: 'crawlSpace' }

export const isFixed = (answers, field) => answers.houseType === 'miniHome' && Object.hasOwn(MINI_HOME_FIXED, field)

// The answers after one answer is given. Choosing a mini-home fills the three it fixes; choosing another type
// after it clears those three back to unanswered; a fixed question cannot be changed.
export function answer(answers, field, value) {
  if (isFixed(answers, field)) return answers
  if (field === 'houseType' && value === 'miniHome') return { ...answers, houseType: value, ...MINI_HOME_FIXED }
  if (field === 'houseType' && answers.houseType === 'miniHome') {
    return { ...answers, houseType: value, storeys: undefined, sizeBand: undefined, foundation: undefined }
  }
  return { ...answers, [field]: value }
}

export const unanswered = (answers) => QUESTION_FIELDS.filter((f) => answers[f] === undefined)

// What costHouse takes as houseDetails: the five house answers, or null while any is unanswered.
export function houseDetailsOf(answers) {
  if (HOUSE_FIELDS.some((f) => answers[f] === undefined)) return null
  return Object.fromEntries(HOUSE_FIELDS.map((f) => [f, answers[f]]))
}

// The house answers given so far, for the words functions (which take a partial house).
export const partialHouseOf = (answers) => Object.fromEntries(HOUSE_FIELDS.filter((f) => answers[f] !== undefined).map((f) => [f, answers[f]]))
