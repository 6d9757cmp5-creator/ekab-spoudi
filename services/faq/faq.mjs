/* Συχνές ερωτήσεις για την εφαρμογή, μέσα στην εφαρμογή.

   Μία πηγή, το faq.json δίπλα σε αυτό το αρχείο. Το ίδιο αρχείο διαβάζει και ο Worker για την ομάδα
   στο Viber, ώστε η απάντηση να είναι η ίδια όπου κι αν ρωτήσει κάποιος.

   Γιατί εδώ και όχι μόνο στο Viber: το Viber απαντά `6 notSubscribed` όταν ο λογαριασμός προσπαθεί να
   στείλει προσωπικό μήνυμα σε μέλος ομάδας, γιατί τα μέλη μιας ομάδας δεν έχουν 1:1 συνομιλία με τον
   λογαριασμό. Μέσα στην εφαρμογή η απάντηση είναι προσωπική εξ ορισμού: κανείς άλλος δεν τη βλέπει.
*/

/** Τόνοι, κεφαλαία και τελικό σίγμα δεν αποφασίζουν αν θα βρεθεί απάντηση. Ίδιος κανόνας με τον Worker:
    το toLowerCase τρέχει πριν από το τελικό σίγμα, αλλιώς το «ΣΥΓΧΡΟΝΙΣΜΟΣ» δεν ταιριάζει ποτέ. */
export const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/gu, '')
  .toLowerCase().replace(/ς/gu, 'σ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Τα θέματα που ταιριάζουν με την αναζήτηση, ή όλα όταν δεν γράφτηκε τίποτα. */
export function search(items, query) {
  const q = fold(query);
  if (!q) return items;
  return items.filter(item =>
    fold(item.title).includes(q) ||
    fold(item.text).includes(q) ||
    (item.keys || []).some(k => fold(k).includes(q) || q.includes(fold(k))));
}

function card(item) {
  const link = item.href ? `<a class="man-go" href="${esc(item.href)}">Άνοιγμα</a>` : '';
  return `<details class="man-card"><summary>${esc(item.title)}</summary>
<p>${esc(item.text)}</p>${link}</details>`;
}

/**
 * Γεμίζει το μέρος του οδηγού με τα θέματα του faq.json και συνδέει την αναζήτηση.
 * Αν το αρχείο δεν φορτώσει, η ενότητα φεύγει αντί να μείνει άδεια.
 */
export async function mountFaq(root = document.getElementById('faqList'),
  box = document.getElementById('faqQuery'), base = document.baseURI) {
  if (!root) return false;
  let faq;
  try {
    const response = await fetch(new URL('services/faq/faq.json?v=1', base).href, { cache: 'no-cache' });
    if (!response.ok) throw Error('HTTP ' + response.status);
    faq = await response.json();
  } catch (_) {
    root.closest('section')?.remove();
    return false;
  }
  const items = Array.isArray(faq.items) ? faq.items : [];
  const draw = query => {
    const found = search(items, query);
    root.innerHTML = found.length
      ? found.map(card).join('\n')
      : `<p class="man-info">${esc(faq.fallback || 'Δεν βρέθηκε θέμα.')}</p>`;
  };
  draw('');
  if (box) {
    let timer;
    box.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(() => draw(box.value), 120);
    });
  }
  return true;
}
