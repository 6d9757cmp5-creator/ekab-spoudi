# Ιστορικός έλεγχος Μέντορα · Οκτώβριος 2026

Τα στοιχεία αφορούν παλαιότερη έκδοση, όχι τη σημερινή εφαρμογή ή πραγματικές κινητές συσκευές.

## Μετρήσεις και όρια (κώδικας `5a7d77b`)
Περιβάλλον: Windows 11, Node 26.13.0, Microsoft Edge (`msedge`). Το Playwright Chromium δεν κατέβηκε.
- **Unit/Worker (mock):** `node --test mentor/presence/*.test.mjs mentor/context/*.test.mjs mentor/knowledge/*.test.mjs mentor/ai/*.test.mjs workers/mentor-chat/*.test.mjs mentor/core/live-sim.test.mjs mentor/core/ecg-practice.test.mjs` ⇒ **67/67** — `unit-tests.log`.
- **Όλα τα `*.test.mjs` του `mentor/` και του Worker + `test-mentor-source-index`:** ⇒ **112/112** — `legacy-tests.log`. Τα scripts `scripts/test-mentor-*.mjs` (3d, cinematic, debrief-export, layout, patient-interview, protocols, quick-answer, source-index, voice) περνούν όλα (`old-mentor-scripts.log`). Παλαιότερες αποτυχίες (έλεγχοι που διάβαζαν τα μονογραμμικά root shims) διορθώθηκαν αλλάζοντας τη διαδρομή ανάγνωσης στα tests, όχι τον κώδικα εφαρμογής.
- **Browser (πραγματικός Edge, αλλά ομιλία/μικρόφωνο ως stubs, «κινητό» = προσομοίωση):** `scripts/verify-mentor-presence-browser.mjs` ⇒ **105/105** — `browser-tests-STUBBED-speech.log`. Το ψεύτικο μικρόφωνο καθυστερεί 5 s (όχι 1,2 s) επειδή το software WebGL καθυστερεί το κύριο νήμα· σε πραγματική GPU δεν υπάρχει καθυστέρηση.. Καλύπτει drag/clamp, persistence, pin, resize, minimize/hide/restore, docked, Ask, context, σιωπή σε εξετάσεις, φραγή δοσολογίας, λειτουργία χωρίς εξωτερικά αιτήματα, 0 uncaught errors.
- **Απόδοση — ΑΠΟΚΛΙΣΗ ΕΞΗΓΗΘΗΚΕ:** το παλιό «≈3 fps» ήταν **αυτόνομη σελίδα σε software WebGL (SwiftShader)**, το «0,3 fps» ήταν το **widget μέσα σε σελίδα μαθήματος, επίσης software**. Δεν αντιπροσωπεύουν συσκευή. Μετρήσεις στο `audit-software-gl.json` και στο `audit-hardware-gpu.json` (και τα δύο φέρουν το commit):
| | Software WebGL | Πραγματική GPU (Intel Iris 540, ενσωματωμένη, desktop Edge) |
| --- | --- | --- |
| Άνοιγμα → έτοιμο 3D, desktop (προσομοίωση) | 4,2 s | 2,9 s |
| Άνοιγμα → έτοιμο 3D, «κινητό» (προσομοίωση viewport) | 1,1 s | 1,4 s |
| FPS με ανοιχτό widget, desktop | 9,7 (παλιό μοντέλο: 0,3) | 57 |
| FPS με ανοιχτό widget, «κινητό» | 9,7 (παλιό: 0,7) | 60 |
| FPS ελαχιστοποιημένο | ≈60 | ≈60 |
| JS heap με ανοιχτό widget | ≈67 MB (παλιό ≈125) | ≈57–58 MB (παλιό ≈125–129) |
 Η αυτόνομη σελίδα `mentor-presence.html` σε πραγματική GPU: ≈60 fps, ready ≈4,5 s, heap ≈84 MB. **Αυτά είναι desktop με ενσωματωμένη GPU· δεν είναι μετρήσεις τηλεφώνου και δεν περιλαμβάνουν μπαταρία/θερμική συμπεριφορά.**
- **Αρχική σελίδα:** έλεγχος (desktop 1440×900 και προσομοίωση κινητού 390×844): η μορφή φορτώνει (`real3d=ready`), το «Απόκρυψη μορφής» τη κρύβει, παραμένει κρυμμένη μετά από refresh, κανένα κουμπί/σύνδεσμος δεν καλύπτεται από το πλαίσιο — `home-*-shown.png`, `home-*-hidden.png`. Δεν ελέγχθηκε με modals/παράθυρα διαλόγου ανοιχτά.
- **Accessibility:** axe-core 4.10.2 στο widget: **0 παραβιάσεις**· `color-contrast` «incomplete» (χρειάζεται χειροκίνητος έλεγχος)· 3 στόχοι αφής <32 px (2 checkboxes 18 px μέσα σε label ≥32 px, λαβή resize 30 px). Όχι screen reader.
- **Ασφάλεια (στατικός έλεγχος):** χωρίς κλειδιά στον νέο κώδικα· `https://` συνδέσμοι πηγών, navigation μόνο allowlist, χωρίς `innerHTML` στο widget, `credentials:"omit"` στον πελάτη της υπηρεσίας. Όχι εξωτερικό penetration test.
- **Δεν έγιναν:** πραγματικό iPhone/Safari, Android, screen reader, πραγματικός ήχος/μικρόφωνο, `scripts/app-load-smoke.mjs` και `verify-mentor-browser.mjs` (απαιτούν `python3`).
- Evidence: `MENTOR_OS_ULTIMATE_V3_EVIDENCE.zip`.
