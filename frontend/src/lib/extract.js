/**
 * extract.js — the same extraction as backend/app/extract.py, in the browser.
 *
 * The deployed demo is a static site with no Python behind it, and a deadline
 * tool that stops working when a server is down is not much of a tool. Keeping
 * the rules here means the board works offline, and the FastAPI endpoints stay
 * for anyone who wants to call it from a script.
 */

const MONTHS = {
  jan: 1, january: 1, 'जनवरी': 1,
  feb: 2, february: 2, 'फरवरी': 2,
  mar: 3, march: 3, 'मार्च': 3,
  apr: 4, april: 4, 'अप्रैल': 4,
  may: 5, 'मई': 5,
  jun: 6, june: 6, 'जून': 6,
  jul: 7, july: 7, 'जुलाई': 7,
  aug: 8, august: 8, 'अगस्त': 8,
  sep: 9, sept: 9, september: 9, 'सितंबर': 9,
  oct: 10, october: 10, 'अक्टूबर': 10,
  nov: 11, november: 11, 'नवंबर': 11,
  dec: 12, december: 12, 'दिसंबर': 12,
}

const WEEKDAYS = {
  sunday: 0, sun: 0, 'रविवार': 0,
  monday: 1, mon: 1, 'सोमवार': 1,
  tuesday: 2, tue: 2, tues: 2, 'मंगलवार': 2,
  wednesday: 3, wed: 3, 'बुधवार': 3,
  thursday: 4, thu: 4, thur: 4, thurs: 4, 'गुरुवार': 4,
  friday: 5, fri: 5, 'शुक्रवार': 5,
  saturday: 6, sat: 6, 'शनिवार': 6,
}

// JavaScript's \b is ASCII-only, so a word boundary never matches next to
// Devanagari. The Hindi alternatives are matched without it.
const ACTIONS = [
  ['pay', /\b(pay|payment|remit|deposit|fee)\b|(भुगतान|शुल्क|जमा)/i],
  ['apply', /\b(apply|application|register|registration|enrol)\b|(आवेदन|रजिस्टर)/i],
  ['submit', /\b(submit|upload|send|share|fill|complete)\b|(जमा कर|भेज)/i],
  ['attend', /\b(attend|report to|join|interview|session)\b|(उपस्थित|सत्र)/i],
  ['respond', /\b(reply|respond|confirm|acknowledge)\b|(जवाब|पुष्टि)/i],
]

const DATE_PATTERNS = [
  { re: /\b(\d{4})-(\d{2})-(\d{2})\b/g, kind: 'ymd', confidence: 0.95 },
  { re: /\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/g, kind: 'dmy', confidence: 0.95 },
  { re: /\b(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z\u0900-\u097F]+)\.?,?\s+(\d{4})\b/g, kind: 'dMonthY', confidence: 0.95 },
  { re: /\b([A-Za-z\u0900-\u097F]+)\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/g, kind: 'monthDY', confidence: 0.95 },
  { re: /\b(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z\u0900-\u097F]+)\b(?!\s+\d{4})/g, kind: 'dMonth', confidence: 0.7 },
]

const TIME_RE = /\b(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)\b|\b([01]?\d|2[0-3]):([0-5]\d)\b/i
const RELATIVE_RE = /\b(today|tomorrow|day after tomorrow|in\s+(\d{1,2})\s+days?)\b|(आज|कल|परसों)/gi

const iso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

const monthOf = (word) => MONTHS[word.trim().toLowerCase().replace(/\.$/, '')] || null

function addDays(date, days) {
  const d = new Date(date)
  d.setDate(d.getDate() + days)
  return d
}

/** A date with no year is the next time it comes round. */
function resolveDayFirst(day, month, ref) {
  for (const year of [ref.getFullYear(), ref.getFullYear() + 1]) {
    const candidate = new Date(year, month - 1, day)
    if (candidate.getDate() !== day) continue
    if (candidate >= addDays(ref, -1)) return candidate
  }
  return null
}

function parseTime(text) {
  const m = TIME_RE.exec(text)
  if (!m) return ''
  if (m[1]) {
    let hour = parseInt(m[1], 10) % 12
    const minute = parseInt(m[2] || '0', 10)
    if (m[3].toLowerCase().startsWith('p')) hour += 12
    return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
  }
  return `${String(parseInt(m[4], 10)).padStart(2, '0')}:${m[5]}`
}

function sentenceAround(text, start, end) {
  const left = Math.max(text.lastIndexOf('.', start), text.lastIndexOf('।', start), text.lastIndexOf('\n', start))
  const rights = [text.indexOf('.', end), text.indexOf('।', end), text.indexOf('\n', end)].filter((i) => i !== -1)
  const right = rights.length ? Math.min(...rights) : text.length
  return text.slice(left + 1, right).trim().replace(/\s+/g, ' ').slice(0, 240)
}

function actionFor(snippet) {
  for (const [label, re] of ACTIONS) if (re.test(snippet)) return label
  return 'other'
}

/**
 * The title is the clause that carries the date, not the first clause: in
 * "Dear student, the fee must be paid by 12 January 2027" the first clause is a
 * salutation and says nothing about what is due.
 */
function titleFor(snippet, dateText) {
  const clauses = snippet.split(/[,;—–]|\s-\s/).map((c) => c.trim()).filter(Boolean)
  const withDate = dateText ? clauses.find((c) => c.includes(dateText)) : null
  const head = (withDate || clauses[0] || snippet)
    .replace(/^(please|kindly|request(ed)? to|dear[^,]*)\s+/i, '')
    .trim()
  const text = head || snippet
  return (text.charAt(0).toUpperCase() + text.slice(1)).slice(0, 120)
}

function weekdayDate(text, ref) {
  for (const [word, index] of Object.entries(WEEKDAYS)) {
    const m = new RegExp(`\\b${word}\\b`, 'i').exec(text)
    if (!m) continue
    const delta = (index - ref.getDay() + 7) % 7
    return { date: addDays(ref, delta || 7), match: m }
  }
  return null
}

/**
 * @param {string} text
 * @param {Date} [reference]
 * @returns {Array<{title,due,due_time,action,confidence,snippet}>}
 */
export function extractItems(text, reference = new Date()) {
  if (!text || !text.trim()) return []
  const ref = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate())
  const items = []
  const seen = new Set()

  for (const { re, kind, confidence } of DATE_PATTERNS) {
    re.lastIndex = 0
    let m
    while ((m = re.exec(text)) !== null) {
      let parsed = null
      try {
        if (kind === 'ymd') parsed = new Date(+m[1], +m[2] - 1, +m[3])
        else if (kind === 'dmy') parsed = new Date(+m[3], +m[2] - 1, +m[1])
        else if (kind === 'dMonthY') {
          const month = monthOf(m[2])
          parsed = month ? new Date(+m[3], month - 1, +m[1]) : null
        } else if (kind === 'monthDY') {
          const month = monthOf(m[1])
          parsed = month ? new Date(+m[3], month - 1, +m[2]) : null
        } else if (kind === 'dMonth') {
          const month = monthOf(m[2])
          parsed = month ? resolveDayFirst(+m[1], month, ref) : null
        }
      } catch {
        parsed = null
      }
      if (!parsed || Number.isNaN(parsed.getTime())) continue

      const snippet = sentenceAround(text, m.index, m.index + m[0].length)
      const key = `${iso(parsed)}|${snippet.slice(0, 60)}`
      if (seen.has(key)) continue
      seen.add(key)
      items.push({
        title: titleFor(snippet, m[0]),
        due: iso(parsed),
        due_time: parseTime(snippet),
        action: actionFor(snippet),
        confidence,
        snippet,
      })
    }
  }

  if (items.length) return items

  // No explicit date: a relative word or a bare weekday still names a day.
  RELATIVE_RE.lastIndex = 0
  let rel
  while ((rel = RELATIVE_RE.exec(text)) !== null) {
    const word = (rel[1] || rel[3] || '').toLowerCase()
    let parsed = null
    if (word === 'today' || word === 'आज') parsed = ref
    else if (word === 'tomorrow' || word === 'कल') parsed = addDays(ref, 1)
    else if (word === 'day after tomorrow' || word === 'परसों') parsed = addDays(ref, 2)
    else if (rel[2]) parsed = addDays(ref, parseInt(rel[2], 10))
    if (!parsed) continue
    const snippet = sentenceAround(text, rel.index, rel.index + rel[0].length)
    items.push({
      title: titleFor(snippet),
      due: iso(parsed),
      due_time: parseTime(snippet),
      action: actionFor(snippet),
      confidence: 0.55,
      snippet,
    })
  }
  if (items.length) return items

  const weekday = weekdayDate(text, ref)
  if (weekday) {
    const snippet = sentenceAround(text, weekday.match.index, weekday.match.index + weekday.match[0].length)
    items.push({
      title: titleFor(snippet),
      due: iso(weekday.date),
      due_time: parseTime(snippet),
      action: actionFor(snippet),
      confidence: 0.55,
      snippet,
    })
  }
  return items
}
