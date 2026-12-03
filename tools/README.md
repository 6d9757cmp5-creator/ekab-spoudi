# ΕΚΑΒ Σπουδή — ανεξάρτητα εργαλεία

Η κεντρική εφαρμογή και τα δημόσια HTML entrypoints παραμένουν **στη ρίζα** ώστε να μη σπάσουν οι σύνδεσμοι GitHub Pages.

| Εργαλείο | Φάκελος ιδιοκτησίας | Ενεργές θέσεις |
|---|---|---|
| Ελληνικά Πρωτόκολλα | [protocol-lab](protocol-lab/) | protocols.html, mentor-protocol-suite.html |
| ΣΑΕΚ | [saek-study](saek-study/) | saek.html και σελίδες μαθημάτων |
| ΕΟΠΠΕΠ | [eoppep-exams](eoppep-exams/) | eoppep.html, written_exam.html |
| Κοινή εφαρμογή | [shared](shared/) | index.html, navigation.js, app.js, sw.js |

**Κανόνας ανάπτυξης:** Κάθε καινούργιος κώδικας/asset ανήκει σε ένα εργαλείο. Οι άλλες root λειτουργίες δεν μετακινούνται χωρίς ξεχωριστή έγκυρη δοκιμή και wrappers. Δες τα README κάθε φακέλου.


## Ενεργή μεταφορά ειδικών εργαλείων · 2026-11-01

| Ανεξάρτητο εργαλείο | Canonical source | Δημόσια είσοδος | Κατάσταση |
|---|---|---|---|
| [3D Ανατομία](anatomy-3d/) | `tools/anatomy-3d/` | `ui-tools/anatomy-3d/index.html` | Viewer/CSS/ελληνική ορολογία/δοκιμές χρησιμοποιούνται από canonical κατάλογο, διατηρούνται παλιές διαδρομές |
| [Φαρμακολογία](pharmacology/) | `tools/pharmacology/` | `farmaka.html` | 5 ενεργά classic scripts από canonical κατάλογο, τα root παλιά scripts δεν φορτώνονται αλλά διατηρούνται ιστορικά |
| [Σεμινάρια](seminars/) | `tools/seminars/` | `seminar-prep.html` | Εκπαιδευτικό υλικό/engine/CSS από canonical κατάλογο, κοινό sync και AI παραμένουν στα shared |
| [ECG Lab](ecg-lab/) | `tools/ecg-lab/` | `mentor-ecg.html` | Πλήρης μεταφορά engine, UI, unit tests· παλιά paths μικρές γέφυρες |
| [Vital Signs Lab](vital-signs/) | `tools/vital-signs/` | `mentor-vitals.html` | Εκτελέσιμο εκπαιδευτικό εργαλείο με 7 θεματικές, χωρίς κλινική πιστοποίηση ή δεύτερη μηχανή ΗΚΓ |

Οι παραπάνω μεταφορές είναι **αρχιτεκτονικές**: δεν προσθέτουν κλινική επικύρωση ούτε αλλάζουν το αποθηκευμένο μαθητικό σκορ. Τα HTML URLs και η αρχική της ΕΚΑΒ Σπουδή παραμένουν στη ρίζα. Δοκιμή διαχωρισμού `scripts/verify-specialized-tools.mjs`.

## Πρόσθετα εργαλεία που επιβεβαιώθηκαν στο υπάρχον repository

- [Βιβλιοθήκη PDF](pdf-library/) — υπάρχον root reader, χωρίς δεύτερη βάση εγγράφων.
- [Χάρτης AED & επαφές](emergency-directory/) — τοποθεσίες και πληροφορίες απαιτούν επαλήθευση.
- [Επάγγελμα & νομοθεσία](profession-law/) — στοιχεία με επίσημες πηγές και ημερομηνία.
- [Πρόγραμμα μελέτης](study-planner/) — χρησιμοποιεί τον κοινό scheduler.
- [Προφορική εξάσκηση](oral-practice/) — χρησιμοποιεί την κοινή βαθμολόγηση.
- [Άτλας περιστατικών](scenario-library/) — μοιράζεται περιπτώσεις με Προσομοιωτή, όχι τα ίδια assets.
- [Κοινές υπηρεσίες](../services/) — σημειώσεις, sync, AI grading, progress, notifications, search, media.
- [Εκπαιδευτικό περιεχόμενο](../content/library/) — πηγές και έλεγχος ποιότητας.

Οι παραπάνω νέοι φάκελοι είναι **owner-mapped** εκτός από τις υπηρεσίες σημειώσεων/sync που έχουν πραγματικά μεταφερθεί. Δεν ισχυριζόμαστε ότι όλος ο root κώδικας μετακινήθηκε. Για την ακριβή, αυτόματα ελεγμένη κατάσταση ανατρέχουμε στο [μητρώο](../services/registry.json) και στους [κανόνες αρχιτεκτονικής 2026](../docs/ARCHITECTURE_2026.md).

**Σημείωση PDF:** Η Βιβλιοθήκη PDF διαθέτει πλέον πραγματικό canonical app script στο [tools/pdf-library/app/](pdf-library/app/) και σταθερή root είσοδο. Έγινε αντικατάσταση της παλιάς PDF.js 3.11.174 με pinned ESM 6.4.299· η πλήρης offline προβολή και η δυναμική ανάγνωση iPhone απαιτούν επιπλέον browser validation.

## Εβδομαδιαία αναφορά μελέτης · 2026-12-03

[analytics-report](analytics-report/) — κάθε Δευτέρα (`.github/workflows/analytics-report.yml`) τραβά από το Google
Analytics 4 τα ανώνυμα γεγονότα μάθησης (`services/analytics/analytics.mjs`: απαντήσεις, τεστ, κεφάλαια, εργαστήρια,
κάρτα αρχικής), τα ενώνει με τις τράπεζες ερωτήσεων και ανοίγει issue στο private `ekab-spoudi-reports`: οι πιο
δύσκολες ερωτήσεις, βαθμοί τεστ, σελίδες όπου μένουν λίγο. Χρειάζεται τα secrets `GA4_SERVICE_ACCOUNT`,
`GA4_PROPERTY_ID` και `ISSUES_REPORT_TOKEN`. Δοκιμή: `node tools/analytics-report/weekly.test.mjs`.
