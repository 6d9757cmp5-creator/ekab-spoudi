# Αριθμοί του README

Μετράει την ύλη και γράφει το `readme-stats.json`. Τα badges του README διαβάζουν το αρχείο από τη δημοσιευμένη σελίδα, άρα οι αριθμοί αλλάζουν μόνοι τους σε κάθε δημοσίευση.

- **Χρήση:** `node site/tools/readme-stats/build-stats.mjs [αρχείο-εξόδου]` (χωρίς όρισμα τυπώνει στην οθόνη).
- **Δεδομένα:** μόνο ανάγνωση από `site/content/eoppep`, `site/content/saek`, `site/content/glossary` και τις πηγαίες σελίδες.
- **Δημοσίευση:** το workflow «Publish site» γράφει το αρχείο στη ρίζα του site.
- **Έλεγχος:** `node --test site/tools/readme-stats/build-stats.test.mjs`.
- **Δεν ανήκει εδώ:** οτιδήποτε αλλάζει την ύλη.
