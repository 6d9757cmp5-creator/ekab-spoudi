# Scripts no entry point reaches — 3/12/2026

Το repository έχει **274** αρχεία `.js` και `.mjs` (χωρίς `vendor/`, `third_party/`,
`node_modules/` και τη βιβλιοθήκη γνώσης). Από αυτά, **232 φτάνονται** και **42 όχι**.

## Πώς μετρήθηκε

Γράφος εισαγωγών από κάθε αφετηρία: τις 85 σελίδες, το `sw.js`, κάθε `*.test.mjs`, κάθε
εργαλείο στο `tools/ci/`, ό,τι τρέχουν τα workflows και ό,τι τρέχουν τα `package.json`.
Ακολουθούνται `src`, `href`, `import`, `from`, `new Worker`, `importScripts`, `new URL(...)`
και κάθε παράθεμα που μοιάζει με διαδρομή.

**Ο αριθμός ξεκίνησε από 151 και κατέβηκε στα 42 μετά από τρεις διορθώσεις του μετρητή.**
Κάθε φορά η αιτία ήταν δυναμική φόρτωση που ο γράφος δεν έβλεπε: εργαλεία Node χωρίς αφετηρία,
`new URL('../ui-components/notification-center.js', base)` στο `global-tools.js`, διαδρομές με
παράμετρο έκδοσης. Αυτό είναι το βασικό συμπέρασμα της αναφοράς:

> **Το «δεν το φτάνει κανείς» δεν σημαίνει «νεκρό».** Κανένα αρχείο δεν διαγράφεται με βάση
> αυτή τη λίστα χωρίς να διαβαστεί πρώτα ποιος το καλεί.

## Τι είναι τα 42

### `mentor/` — 20 αρχεία · μην τα αγγίζεις ακόμη

```
mentor/app/adaptive.js            mentor/core/store.mjs
mentor/app/ecg-practice.js        mentor/core/study-goals.mjs
mentor/app/ecg.js                 mentor/core/workflow.mjs
mentor/app/personal-v1.js         mentor/intelligence/next-step.mjs
mentor/core/ecg-practice.mjs      mentor/library/corpus.mjs
mentor/core/ecg-synthetic.mjs     mentor/library/create-review-checklist.mjs
mentor/core/engine.mjs            mentor/library/download-open-book.mjs
mentor/core/identity.mjs          mentor/library/ingest.mjs
                                  mentor/library/retrieval.mjs
                                  mentor/library/review-readiness.mjs
                                  mentor/library/search-books.mjs
                                  mentor/library/validate-corpus.mjs
```

Απομεινάρια του AI tutor, που αφαιρέθηκε στις 3/12/2026, και ένας αγωγός εισαγωγής βιβλίων.
Η κατεδάφιση ήταν **σε εξέλιξη** όταν γράφτηκε αυτό. Περίμενε να ολοκληρωθεί πριν κρίνεις τι
απέμεινε, αλλιώς δύο αλλαγές χτυπούν στα ίδια αρχεία.

### `tools/anatomy-library/knowledge-refresh/` — 6 αρχεία · εκκρεμής δουλειά, όχι σκουπίδι

```
live-full-discovery.mjs   pipeline.mjs      scientific-qa.mjs
live-pubmed-probe.mjs     scan.mjs          source-policy.mjs
```

Είναι η υλοποίηση της πολιτικής πηγών που ο **κανόνας 5** ορίζει ως μόνιμη και υποχρεωτική.
Δεν τα φτάνει κανείς επειδή το workflow που τα τρέχει,
`.github/workflows/atla-daily-knowledge-refresh.yml`, **δεν υπάρχει**. Η επιλογή είναι να
φτιαχτεί το workflow ή να δηλωθεί ότι η πολιτική δεν εκτελείται αυτόματα — όχι να σβηστεί ο
κώδικας που ο κανόνας επικαλείται.

### Τα υπόλοιπα 16 · θέλουν έλεγχο ένα προς ένα

```
tools/anatomy-3d/anatomy.js                  ui-tools/anatomy-3d/anatomy.js
tools/anatomy-3d/saek-jumps.js               ui-tools/anatomy-3d/greek-candidates.js
tools/anatomy-library/3d-library.mjs                 ui-tools/anatomy-3d/hires-anatomy.js
tools/anatomy-library/books/build-book-assets.mjs    ui-tools/anatomy-3d/audit-greek-coverage.mjs
tools/anatomy-library/books/text.mjs                 services/study-navigation/hubs.mjs
tools/anatomy-library/eval/run.mjs                   workers/answer-grader/bind-kv.mjs
tools/anatomy-library/nih3d-biomedical-scope.mjs     workers/radio-rooms/src/index.js
tools/anatomy-library/nih3d-original-source-gateway.mjs
tools/anatomy-library/nih3d-scientific-ontology.mjs
```

Δύο προειδοποιήσεις για αυτή τη λίστα:

- `workers/radio-rooms/src/index.js` είναι **σημείο εισόδου Cloudflare Worker**. Το ανεβάζει το
  wrangler, δεν το εισάγει κανείς. Είναι ζωντανό. Το ίδιο ισχύει για το `bind-kv.mjs` που το
  καλεί χειροκίνητα η εγκατάσταση.
- `services/study-navigation/hubs.mjs` είναι καταχωρισμένο στο `services/registry.json` ως
  υλοποίηση του `study-navigation`. Αν είναι όντως νεκρό, πρέπει να αλλάξει και το μητρώο, που
  πλέον το ελέγχει το `tools/ci/registry-check.mjs`.

Το `anatomy.js` υπάρχει **δύο φορές**, σε `tools/anatomy-3d/` και σε `ui-tools/anatomy-3d/`.
Αξίζει να εξεταστεί ποιο από τα δύο είναι το canonical.

## Πώς να ξανατρέξει

Το script δεν μπήκε στο repository γιατί ακόμη βγάζει ψευδώς θετικά και δεν πρέπει να γίνει
πύλη CI με αυτή την ακρίβεια. Για να επαναληφθεί η μέτρηση, χτίζεται ο ίδιος γράφος από τις
αφετηρίες που αναφέρονται παραπάνω.
