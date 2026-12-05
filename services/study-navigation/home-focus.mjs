// Home: the one thing the student should do now, chosen from what they have been doing on this device.
// Order: an exam close at hand, then cards waiting for review, then answers that keep going wrong, then the
// lesson where they stopped (or the first ΣΑΕΚ lesson for a new student). Pure: the page passes the data in.
export const EXAM_SOON_DAYS = 14, DUE_MIN = 5;
const EXAM_HREF = { 'saek': 'pages/practice/exam-sim.html?type=saek', 'eoppep-theory': 'pages/practice/exam-sim.html', 'eoppep-practical': 'pages/practice/exam-sim.html?type=practical' };

/**
 * @param {{exam?:{type:string,label:string,days:number}|null, dueCards?:number, rec?:{source:string,label:string,href:string}|null,
 *          resume:{kind:string,title:string,href:string}}} s
 * @returns {{kind:string,title:string,href:string,button:string,reason:string}}
 */
export function chooseFocus(s) {
  const { exam, dueCards = 0, rec, resume } = s;
  if (exam && exam.days >= 1 && exam.days <= EXAM_SOON_DAYS && EXAM_HREF[exam.type])
    return { kind: exam.days === 1 ? 'Η εξέταση είναι αύριο' : `Η εξέταση είναι σε ${exam.days} ημέρες`, title: exam.label, href: EXAM_HREF[exam.type], button: 'Τεστ', reason: 'exam' };
  if (dueCards >= DUE_MIN)
    return { kind: 'Επανάληψη σήμερα', title: `${dueCards} κάρτες πριν ξεχαστούν`, href: 'pages/practice/flashcards.html', button: 'Επανάληψη', reason: 'due-cards' };
  if (rec && (rec.source === 'due-review' || rec.source === 'historical-errors') && rec.href)
    return { kind: rec.source === 'due-review' ? 'Επανάληψη ΕΟΠΠΕΠ' : 'Ερωτήσεις που ξαναπέφτεις', title: rec.label, href: rec.href, button: 'Συνέχεια', reason: rec.source };
  return { ...resume, button: 'Συνέχεια', reason: 'resume' };
}
