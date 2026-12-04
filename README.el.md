# MagentaTV / COSMOTE TV για Linux

Η αυθεντική τηλεοπτική εμπειρία MagentaTV / COSMOTE TV σε Linux host διαλειτουργικότητας.

**Λειτουργική αναπαραγωγή σε Linux.** Δοκιμάστηκαν σύνδεση QR, επιλογή προφίλ, πλοήγηση καταλόγου και live τηλεόραση με εικόνα και ήχο. Η λειτουργική τοπική υλοποίηση διατηρείται όσο ολοκληρώνεται το αυτόνομο AppImage.

[English](README.md) · [Όλα τα apps](https://github.com/SteamDeckConsoleAPPS) · [Releases](https://github.com/SteamDeckConsoleAPPS/MagentaTV-TV-Linux/releases)

<!-- release-status:start -->
**AppImage: προχωρά το αυτόνομο πακετάρισμα.** Η τοπική αναπαραγωγή λειτουργεί. Το αυτόνομο πακέτο ετοιμάζεται με το αναγκαίο TV frontend· το ελεγμένο αρχείο θα συνδεθεί εδώ μετά τη δημοσίευσή του.
<!-- release-status:end -->

## Δυνατότητες

- Αυθεντικό τηλεοπτικό frontend και σύνδεση λογαριασμού από τον πάροχο.
- Κανονική επιλογή προφίλ, κατάλογος και live τηλεόραση στην ελεγμένη development υλοποίηση.
- Δικοί μας adapters για μη διαθέσιμες TV υπηρεσίες και μεταφορά player/session.
- Linux παράθυρο/fullscreen, χωρίς αντικατάσταση της διεπαφής του παρόχου.
- Δεν διανέμονται λογαριασμός, αντιγραμμένη ταυτότητα τηλεόρασης ή media-license υλικό.

## Εικόνες εφαρμογής

<table>
<tr><td width="50%"><img src="docs/screenshots/magenta-tv-welcome.png" alt="Αυθεντικό MagentaTV welcome — προηγούμενη καταγραφή UI." width="480" /><br />Αυθεντικό MagentaTV welcome — προηγούμενη καταγραφή UI.</td><td width="50%"><img src="docs/screenshots/magenta-tv-login-empty.png" alt="Αυθεντική φόρμα Telekom ID με κενά πεδία." width="480" /><br />Αυθεντική φόρμα Telekom ID με κενά πεδία.</td></tr>
</table>

## Δοκιμή σε Steam Deck / Linux

Δεν υπάρχει ακόμη αυτόνομο AppImage. Η λειτουργική τοπική υλοποίηση χρειάζεται πόρους frontend του παρόχου, για τους οποίους εκκρεμεί δημόσια διαδρομή λήψης ή διανομής. Το πακέτο σχεδιάζεται με αυτόματη προετοιμασία, χωρίς χειροκίνητη εισαγωγή frontend. Όταν δημοσιευθεί, πρόσθεσέ το στο Steam ως native Linux non-Steam game, **χωρίς Proton**, και συνδέσου από τη διεπαφή του παρόχου.

Αν δεν υπάρχει FUSE, το `--appimage-extract-and-run` είναι η εναλλακτική των AppImages που το υποστηρίζουν. Κράτησε ενεργό το sandbox. Η φυσική δοκιμή κάθε app/έκδοσης/handheld παραμένει ξεχωριστή από την επιβεβαίωση λειτουργίας σε development PC.

## Χειρισμός

Χρησιμοποίησε το αρχικό UI με πληκτρολόγιο/ποντίκι. Οι αντιστοιχίσεις χειριστηρίου και το φυσικό handheld χρειάζονται έλεγχο στον τελικό portable host.

## Έλεγχοι και όρια

Οι εικόνες τεκμηριώνουν το προηγούμενο welcome/login checkpoint, όχι τη μεταγενέστερη λειτουργική αναπαραγωγή. Η live αναπαραγωγή και η αλλαγή καναλιών εξετάστηκαν στην τοπική υλοποίηση. Πλήρης κάλυψη καναλιών/VOD, πολύωρη χρήση και φυσικά handhelds χρειάζονται επαναλήψιμες δοκιμές. Το αυτόνομο πακετάρισμα εκκρεμεί μέχρι να εξασφαλιστεί κατάλληλη άδεια διανομής ή επίσημη δημόσια διαδρομή λήψης των αναγκαίων frontend πόρων.

[Findings and retained checkpoints](docs/FINDINGS.md) · [Evidence manifest](research/manifest.json)

<details>
<summary>Ανάπτυξη από τον πηγαίο κώδικα</summary>

Το repository διατηρεί δικούς μας adapters, εργαλεία και tests. Ο λειτουργικός development host και ο τρόπος απόκτησης πόρων για διανομή είναι διαφορετικά στάδια.

```sh
node --test test/*.test.cjs
python3 -m unittest discover -s tools -p 'test_*.py'
```

Μην ανεβάζεις αρχικά TV πακέτα, ανακτημένο ιδιόκτητο κώδικα, application credentials, λογαριασμούς ή raw diagnostics.

</details>

## Άδεια και credits

Δικός μας host, εργαλεία και τεκμηρίωση: [MIT](LICENSE), συντελεστές SteamDeckConsoleAPPS. Το MagentaTV / COSMOTE TV for Linux, η διεπαφή, η υπηρεσία και το περιεχόμενο ανήκουν στους κατόχους τους. Ανεξάρτητο project, χωρίς επίσημη σχέση με τον πάροχο. Δεν διανέμονται αρχικά πακέτα, ιδιόκτητοι πόροι του frontend, στοιχεία λογαριασμού ή DRM υλικό.
