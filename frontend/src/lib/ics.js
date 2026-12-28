// The calendar file is built in the browser because the deployed API has no
// storage: the board never leaves this device.

function stamp(dateStr, time) {
  const [y, m, d] = dateStr.split('-').map(Number)
  const [hh, mm] = (time || '09:00').split(':').map(Number)
  const pad = (n) => String(n).padStart(2, '0')
  return `${y}${pad(m)}${pad(d)}T${pad(hh)}${pad(mm)}00`
}

export function toIcs(items) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Deadline Radar//EN',
    'X-WR-CALNAME:Deadline Radar',
  ]
  for (const item of items) {
    const start = stamp(item.due, item.dueTime)
    lines.push(
      'BEGIN:VEVENT',
      `UID:${item.id}@deadline-radar`,
      `DTSTART:${start}`,
      `SUMMARY:${item.title.replace(/[\n,]/g, ' ').slice(0, 120)}`,
      `DESCRIPTION:${(item.snippet || '').replace(/[\n,]/g, ' ').slice(0, 300)}`,
      'BEGIN:VALARM',
      'TRIGGER:-P1D',
      'ACTION:DISPLAY',
      'DESCRIPTION:Due tomorrow',
      'END:VALARM',
      'END:VEVENT',
    )
  }
  lines.push('END:VCALENDAR')
  return lines.join('\r\n') + '\r\n'
}

export function downloadIcs(items) {
  const blob = new Blob([toIcs(items)], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'deadline-radar.ics'
  a.click()
  URL.revokeObjectURL(url)
}
