import { buildBackup, buildIcs, parseBackup } from './src/utils/backup.ts'

const events = [
  { id: 'evt_a', title: '复习高数,线代;第三章', date: '2026-11-11', startTime: '19:00', endTime: '21:00', description: '图书馆\n二楼', color: 'blue', done: false, createdAt: 1762830000000 },
  { id: 'evt_b', title: '提交实验报告', date: '2026-11-12', done: true, createdAt: 1762830000001 },
]

const text = buildBackup(events)
const roundTrip = parseBackup(text)
console.log('backup-keys:', Object.keys(JSON.parse(text)).join(','))
console.log('roundtrip:', roundTrip.ok ? `ok count=${roundTrip.events.length}` : `fail ${roundTrip.error}`)
console.log('bare-array:', (() => {
  const r = parseBackup(JSON.stringify(events))
  return r.ok ? `ok count=${r.events.length}` : `fail ${r.error}`
})())
console.log('bad-json:', JSON.stringify(parseBackup('{')))
console.log('empty:', JSON.stringify(parseBackup('[]')))
console.log('invalid-item-dropped:', (() => {
  const r = parseBackup(JSON.stringify([{ id: 'x', title: 'a', date: '2026-1-1' }, { id: 'y', title: 'b', date: '2026-11-11', startTime: '7:0' }, events[1]]))
  return r.ok ? `ok count=${r.events.length}` : `fail ${r.error}`
})())

const ics = buildIcs(events)
console.log('has-begin:', ics.includes('BEGIN:VCALENDAR'), 'has-end:', ics.trimEnd().endsWith('END:VCALENDAR'))
console.log('crlf:', ics.split('\r\n').length > 3)
console.log(ics.split('\r\n').filter((l) => /SUMMARY|DTSTART|DTEND|UID/.test(l)).join(' | '))