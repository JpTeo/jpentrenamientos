import { resizeValues } from './planItems'
import { normalizeName } from './normalizeName'

export { normalizeName }

const DAY_RE = /^d[íi]a\b/i
const CIRCUIT_RE = /^circuito\b/i
const DASH_SETS_RE = /^(.*\S)\s+(\d+(?:-\d+){1,})\s*:?\s*$/
const X_SETS_RE = /^(.*\S)\s+(\d+)\s*[xX]\s*(\d+)\s*:?\s*$/

// Time-based exercises: an amount with a unit — seconds (30”, 30", 30s,
// 30 seg) or minutes (10 min) — optionally repeated (x3) or listed per round
// (30”-40”-50”). Quote characters are written as escapes so they survive
// editors that "smarten" or mangle punctuation.
const TIME_NUM = '\\d+(?:[.,]\\d+)?'
const TIME_MIN = 'min(?:utos?|s)?(?![a-wyz\\u00e1-\\u00fa])'
const TIME_SEC =
  "(?:(?:seg(?:undos?|s)?|s)(?![a-wyz\\u00e1-\\u00fa])|\\u201d|\\u201c|\\u2033|\"|''|\\u2019\\u2019)"
const TIME_TOKEN = `${TIME_NUM}\\s*(?:${TIME_MIN}|${TIME_SEC})`
const TIME_LINE_RE = new RegExp(
  `^(.*\\S)\\s+(${TIME_TOKEN}(?:\\s*-\\s*${TIME_TOKEN})*)\\s*(?:[xX\\u00d7]\\s*(\\d+))?\\s*:?\\s*$`,
  'i',
)
const TIME_TOKEN_RE = new RegExp(TIME_TOKEN, 'gi')

// Distance-based exercises: meters (200 m, 200m, 200 mts, 200 metros) or
// kilometers (1 km), optionally repeated (x4) or listed per round
// (100m-200m-300m). Kilometers are stored as meters.
const DIST_UNIT = '(?:km|kil[o\\u00f3]metros?|metros?|mts?|m)(?![a-z\\u00e1-\\u00fa])'
const DIST_TOKEN = `${TIME_NUM}\\s*${DIST_UNIT}`
const DIST_LINE_RE = new RegExp(
  `^(.*\\S)\\s+(${DIST_TOKEN}(?:\\s*-\\s*${DIST_TOKEN})*)\\s*(?:[xX\\u00d7]\\s*(\\d+))?\\s*:?\\s*$`,
  'i',
)
const DIST_TOKEN_RE = new RegExp(DIST_TOKEN, 'gi')

function formatDistanceToken(token) {
  const amount = parseFloat(token.match(/\d+(?:[.,]\d+)?/)[0].replace(',', '.'))
  const meters = /^\s*[\d.,]+\s*(?:km|kil)/i.test(token) ? amount * 1000 : amount
  return String(Math.round(meters * 100) / 100)
}

function formatTimeToken(token) {
  const amount = token.match(/\d+(?:[.,]\d+)?/)[0].replace(',', '.')
  return /min/i.test(token) ? `${amount} min` : `${amount}s`
}

// Weight and rest go after the quantity, in any order:
// "Sentadilla 12-10-8 peso 20-25-30 descanso 60s". One value applies to every
// set; a "-" or "/" list gives one value per set.
const LIST_SEP = '\\s*[-/]\\s*'
const WEIGHT_ONE = `${TIME_NUM}(?:\\s*(?:kgs?|kilos?)(?![a-z]))?`
const REST_ONE =
  `(?:${TIME_NUM}\\s*(?:${TIME_MIN})(?:\\s*(?:y\\s+)?${TIME_NUM}\\s*(?:${TIME_SEC}))?` +
  `|${TIME_NUM}(?:\\s*(?:${TIME_SEC}))?)`
const REST_WORD = '(?:descanso|desc\\.?|pausa)'
const listOf = (one) => `${one}(?:${LIST_SEP}${one})*`
const tailRe = (word, one) =>
  new RegExp(`^(.*?\\S)[\\s,;|]+${word}\\s*:?\\s*(${listOf(one)})\\s*[.:]?$`, 'i')
const WEIGHT_TAIL_RE = tailRe('(?:peso|carga)', WEIGHT_ONE)
const REST_TAIL_RE = tailRe(REST_WORD, REST_ONE)
// A line on its own: "Descanso entre rondas 90s".
const REST_LINE_RE = new RegExp(
  `^${REST_WORD}(?:\\s+entre\\s+(?:rondas?|vueltas?|series?))?\\s*:?\\s*(${REST_ONE})\\s*\\.?$`,
  'i',
)

function formatWeightToken(token) {
  return token.match(/\d+(?:[.,]\d+)?/)[0]
}

// "60", 60" and 60 seg all become "60s"; minutes become "1 min 30s". This is
// the shape the rest countdown understands.
function formatRestToken(token) {
  const amounts = token.match(/\d+(?:[.,]\d+)?/g).map((n) => n.replace(',', '.'))
  if (!/min/i.test(token)) return `${amounts[0]}s`
  return amounts[1] ? `${amounts[0]} min ${amounts[1]}s` : `${amounts[0]} min`
}

function splitList(list, one, format) {
  return list.match(new RegExp(one, 'gi')).map(format)
}

function hasQuantity(text) {
  return [TIME_LINE_RE, DIST_LINE_RE, DASH_SETS_RE, X_SETS_RE].some((re) => re.test(text))
}

function extractWeightAndRest(line) {
  let text = line
  let weights = []
  let rests = []
  for (let pass = 0; pass < 2; pass++) {
    const rest = rests.length === 0 && text.match(REST_TAIL_RE)
    if (rest) {
      text = rest[1].replace(/[\s,;|]+$/, '')
      rests = splitList(rest[2], REST_ONE, formatRestToken)
    }
    const weight = weights.length === 0 && text.match(WEIGHT_TAIL_RE)
    if (weight) {
      const before = weight[1].replace(/[\s,;|]+$/, '')
      // Without reps/time/meters left over, "peso 12-10-8" is more likely the
      // quantity itself ("Sentadilla con peso 12-10-8") than a weight.
      if (hasQuantity(before) || REST_TAIL_RE.test(before)) {
        text = before
        weights = splitList(weight[2], WEIGHT_ONE, formatWeightToken)
      }
    }
  }
  return { text, weights, rests }
}

// One value is repeated on every set; a list fills the sets in order.
function spreadValues(list, count) {
  if (list?.length === 1) return Array.from({ length: count }, () => list[0])
  return resizeValues(list || [], count)
}

// Pulls every "(...)" out of the line: they become the exercise's comment.
function extractNotes(line) {
  const notes = []
  const text = line
    .replace(/\(([^()]*)\)/g, (_, inner) => {
      if (inner.trim()) notes.push(inner.trim())
      return ' '
    })
    .replace(/\s+/g, ' ')
    .trim()
  return { text, notes: notes.join('. ') }
}

function parseExerciseLine(line) {
  const original = line.trim()
  const extracted = extractNotes(original)
  if (!extracted.text) {
    return { name: original, sets: 1, values: [''], mode: 'reps', notes: '', matched: false }
  }
  const { text, weights, rests } = extractWeightAndRest(extracted.text)
  return { ...parseQuantity(text, extracted.notes), weights, rests }
}

// Reads the exercise name and its quantity (reps, time or meters).
function parseQuantity(text, notes) {

  const timeMatch = text.match(TIME_LINE_RE)
  if (timeMatch) {
    const tokens = timeMatch[2].match(TIME_TOKEN_RE).map(formatTimeToken)
    const repeat = Math.max(1, parseInt(timeMatch[3], 10) || 1)
    const values = tokens.length > 1 ? tokens : Array.from({ length: repeat }, () => tokens[0])
    return { name: timeMatch[1].trim(), sets: values.length, values, mode: 'time', notes, matched: true }
  }

  const distMatch = text.match(DIST_LINE_RE)
  if (distMatch) {
    const tokens = distMatch[2].match(DIST_TOKEN_RE).map(formatDistanceToken)
    const repeat = Math.max(1, parseInt(distMatch[3], 10) || 1)
    const values = tokens.length > 1 ? tokens : Array.from({ length: repeat }, () => tokens[0])
    return { name: distMatch[1].trim(), sets: values.length, values, mode: 'distance', notes, matched: true }
  }

  const dashMatch = text.match(DASH_SETS_RE)
  if (dashMatch) {
    const values = dashMatch[2].split('-').map((v) => v.trim())
    return { name: dashMatch[1].trim(), sets: values.length, values, mode: 'reps', notes, matched: true }
  }

  const xMatch = text.match(X_SETS_RE)
  if (xMatch) {
    const reps = xMatch[2]
    const sets = Math.max(1, parseInt(xMatch[3], 10) || 1)
    return {
      name: xMatch[1].trim(),
      sets,
      values: Array.from({ length: sets }, () => reps),
      mode: 'reps',
      notes,
      matched: true,
    }
  }

  return { name: text, sets: 1, values: [''], mode: 'reps', notes, matched: false }
}

// Parses free-form text describing one or more training days into an
// intermediate structure: [{ title, blocks }], where each block is either
// { type: 'circuit', name, exercises: [{ name, sets, values, matched }] }
// or { type: 'exercise', name, sets, values, matched }.
export function parsePlanText(text) {
  const lines = (text || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)

  const days = []
  let currentDay = null
  let currentCircuit = null

  function ensureDay(title) {
    currentDay = { title, blocks: [] }
    days.push(currentDay)
    currentCircuit = null
  }

  for (const line of lines) {
    if (DAY_RE.test(line)) {
      ensureDay(line)
      continue
    }
    if (CIRCUIT_RE.test(line)) {
      if (!currentDay) ensureDay('Día 1')
      currentCircuit = { type: 'circuit', name: line, exercises: [] }
      currentDay.blocks.push(currentCircuit)
      continue
    }

    // A rest line belongs to the open circuit (rest between rounds), or else
    // to the exercise right above it.
    const restLine = line.match(REST_LINE_RE)
    if (restLine) {
      const rest = formatRestToken(restLine[1])
      const previous = currentDay?.blocks.at(-1)
      if (currentCircuit) {
        currentCircuit.rest = rest
        continue
      }
      if (previous) {
        if (previous.rests.length === 0) previous.rests = [rest]
        continue
      }
    }

    if (!currentDay) ensureDay('Día 1')
    const parsed = parseExerciseLine(line)
    if (currentCircuit) {
      currentCircuit.exercises.push(parsed)
    } else {
      currentDay.blocks.push({ type: 'exercise', ...parsed })
    }
  }

  return days
}

export function collectExerciseNames(days) {
  const names = new Set()
  for (const day of days) {
    for (const block of day.blocks) {
      if (block.type === 'circuit') {
        for (const ex of block.exercises) names.add(ex.name)
      } else {
        names.add(block.name)
      }
    }
  }
  return names
}

function resolveExercise(name, nameToExercise) {
  const found = nameToExercise.get(normalizeName(name))
  return {
    exerciseId: found?.id ?? null,
    name: found?.name ?? name,
    imageUrl: found?.imageUrl ?? null,
  }
}

// Builds Firestore-ready `items` for one parsed day, resolving each exercise
// name against nameToExercise (Map of normalizeName(name) -> { id, name, imageUrl }).
export function buildDayItems(day, nameToExercise) {
  return day.blocks.map((block) => {
    if (block.type === 'circuit') {
      const rounds = Math.max(1, ...block.exercises.map((ex) => ex.sets || 1))
      return {
        type: 'circuit',
        name: block.name || 'Circuito',
        rounds,
        rest: block.rest || '',
        notes: '',
        exercises: block.exercises.map((ex) => {
          const resolved = resolveExercise(ex.name, nameToExercise)
          return {
            ...resolved,
            mode: ex.mode || 'reps',
            values: resizeValues(ex.values, rounds),
            weights: spreadValues(ex.weights, rounds),
            rests: spreadValues(ex.rests, rounds),
            tempo: '',
            notes: ex.notes || '',
          }
        }),
      }
    }

    const resolved = resolveExercise(block.name, nameToExercise)
    return {
      type: 'exercise',
      ...resolved,
      mode: block.mode || 'reps',
      sets: block.sets,
      values: block.values,
      weights: spreadValues(block.weights, block.sets),
      rests: spreadValues(block.rests, block.sets),
      tempo: '',
      notes: block.notes || '',
    }
  })
}
