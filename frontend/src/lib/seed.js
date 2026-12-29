// Example rows for a first visit. A deadline board with nothing in it looks
// broken, so the board opens with a handful of example items drawn from the
// kind of mail it reads. They carry `sample: true`, the board labels them, and
// one click clears them. Dates are relative to today so they stay current.
const DAY = 86_400_000

const isoDay = (offsetDays) => new Date(Date.now() + offsetDays * DAY).toISOString().slice(0, 10)

const ROWS = [
  {
    title: 'Semester fee payment closes',
    action: 'pay',
    offset: 6,
    time: '17:00',
    snippet: 'The semester fee must be paid by the date above, after which a late fee applies.',
  },
  {
    title: 'Placement drive registration closes',
    action: 'apply',
    offset: 9,
    time: '',
    snippet: 'Register on the training and placement portal before the drive closes.',
  },
  {
    title: 'Hostel registration for next semester',
    action: 'submit',
    offset: 12,
    time: '',
    snippet: 'Hostel registration closes for continuing students; submit the form with the fee receipt.',
  },
  {
    title: 'Summer internship application deadline',
    action: 'apply',
    offset: 4,
    time: '23:59',
    snippet: 'Applications close at the time above; shortlisted candidates hear back within a week.',
  },
  {
    title: 'Interview: online assessment window',
    action: 'attend',
    offset: 18,
    time: '10:00',
    snippet: 'The assessment link opens at the time above and stays open for two hours.',
  },
]

export function seedItems() {
  return ROWS.map((row, index) => ({
    id: `example-${index}`,
    title: row.title,
    due: isoDay(row.offset),
    dueTime: row.time,
    action: row.action,
    snippet: row.snippet,
    done: false,
    sample: true,
  }))
}
