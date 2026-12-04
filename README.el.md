# MagentaTV / COSMOTE TV για Linux

Η αυθεντική τηλεοπτική διεπαφή MagentaTV / COSMOTE TV σε ανεξάρτητη εφαρμογή Linux για Steam Machine, Steam Deck και άλλες φορητές gaming κονσόλες Linux.

**Λειτουργική αναπαραγωγή σε Linux.** Στη development υλοποίηση επιβεβαιώθηκαν κανονική σύνδεση QR, επιλογή προφίλ, πλοήγηση καταλόγου και live τηλεόραση με εικόνα και ήχο. Το αυτόνομο AppImage περιλαμβάνει πλέον το TV frontend και το Linux playback runtime· ο έλεγχος του τελικού πακέτου παραμένει χωριστό στάδιο.

[English](README.md) · [Όλα τα apps](https://github.com/SteamDeckConsoleAPPS) · [Releases](https://github.com/SteamDeckConsoleAPPS/MagentaTV-TV-Linux/releases) · [Συστατικά και άδειες](packaging/NOTICE.md)

<!-- release-status:start -->
**AppImage:** [Λήψη 0.1.0-preview.1](https://github.com/SteamDeckConsoleAPPS/MagentaTV-TV-Linux/releases/tag/v0.1.0-preview.1) · [AppImage Linux x86_64](https://github.com/SteamDeckConsoleAPPS/MagentaTV-TV-Linux/releases/download/v0.1.0-preview.1/MagentaTV-TV-Linux-0.1.0-preview.1-x86_64.AppImage). Το TV frontend και το Linux runtime περιλαμβάνονται, χωρίς εισαγωγή αρχείων από τηλεόραση. Το release παρέχει στοιχεία build, manifests υλικών, πηγές/γνωστοποιήσεις συστατικών και SHA-256 checksums.
<!-- release-status:end -->

## Δυνατότητες

- Αυθεντικές τηλεοπτικές οθόνες, κατάλογος και κανονική σύνδεση από τον πάροχο.
- Ενσωματωμένα γενικό frontend, ανώνυμο config και native Linux playback runtime: δεν χρειάζεται τηλεόραση ή χειροκίνητη εισαγωγή frontend.
- Προετοιμασία του επίσημου playback component στην πρώτη εκκίνηση, με μία αυτόματη επανεκκίνηση της εφαρμογής αν χρειαστεί.
- Ξεχωριστό ιδιωτικό προφίλ εφαρμογής και σύνδεση με τον δικό σου λογαριασμό, χωρίς εισαγωγή browser session, ταυτότητας τηλεόρασης ή δεδομένων λογαριασμού.
- Διατήρηση των λειτουργικών auth/player και concurrency/session adapters, μαζί με κανονική αποδέσμευση της συνεδρίας αναπαραγωγής κατά την έξοδο.
- Παράθυρο με αλλαγή μεγέθους, αναλογικό TV layout, πλήρης οθόνη με F11 και αυτόματα στο Steam Gaming Mode.
- Γέφυρα εισόδου για τυπικά gamepads, παράλληλα με τον χειρισμό πληκτρολογίου και ποντικιού της αυθεντικής διεπαφής.
- Chromium sandbox, context isolation, περιορισμένα διαγνωστικά και κανονικός έλεγχος TLS.

## Εικόνες εφαρμογής

<table>
<tr><td width="50%"><img src="docs/screenshots/magenta-tv-welcome.png" alt="Αυθεντική τηλεοπτική οθόνη υποδοχής MagentaTV." width="480" /><br />Αυθεντική τηλεοπτική οθόνη υποδοχής.</td><td width="50%"><img src="docs/screenshots/magenta-tv-login-empty.png" alt="Αυθεντική φόρμα Telekom ID με κενά πεδία." width="480" /><br />Σύνδεση Telekom ID με κενά πεδία.</td></tr>
</table>

Οι διατηρημένες εικόνες δείχνουν τις οθόνες υποδοχής και σύνδεσης. Δεν απεικονίζουν τη μεταγενέστερη επιβεβαιωμένη live αναπαραγωγή.

## Εκτέλεση σε Steam Deck / Linux

Το πακέτο προορίζεται για **Linux x86_64** και περιλαμβάνει το TV interface και το Linux runtime. Η πρώτη εκκίνηση χρειάζεται σύνδεση στο διαδίκτυο για την προετοιμασία του επίσημου playback component. Το component κατεβαίνει στον ιδιωτικό χώρο της εφαρμογής και δεν ενσωματώνεται στο release. Χρειάζονται κανονικός λογαριασμός MagentaTV / COSMOTE TV και πρόσβαση στο επιλεγμένο περιεχόμενο.

1. Κατέβασε το `MagentaTV-TV-Linux-0.1.0-preview.1-x86_64.AppImage` και σύγκρινε το SHA-256 με το συνοδευτικό checksum αρχείο.
2. Στο Desktop Mode, κάνε το αρχείο εκτελέσιμο από Ιδιότητες → Δικαιώματα και άνοιξέ το.
3. Περίμενε να ολοκληρωθεί η αρχική προετοιμασία. Η εφαρμογή μπορεί να επανεκκινηθεί μία φορά αυτόματα.
4. Χρησιμοποίησε την κανονική οθόνη σύνδεσης, ενέκρινε το QR/device code στη δική σου συσκευή και διάλεξε προφίλ.
5. Πρόσθεσε το AppImage στο Steam ως non-Steam game, με απενεργοποιημένα compatibility tools: εκτελείται **χωρίς Proton ή Wine**.

Αν δεν υπάρχει FUSE, χρησιμοποίησε την εναλλακτική εκτέλεση με εξαγωγή:

```sh
./MagentaTV-TV-Linux-0.1.0-preview.1-x86_64.AppImage --appimage-extract-and-run
```

[Οδηγίες Steam Deck και αντιμετώπιση προβλημάτων](packaging/STEAM-DECK.md). Το Chromium sandbox παραμένει ενεργό και το πακέτο δεν αλλάζει τις ρυθμίσεις sandbox του συστήματος.

## Χειρισμός

| Είσοδος | Ενέργεια |
| --- | --- |
| D-pad / αριστερός μοχλός | Πλοήγηση στο TV interface |
| A / Enter | Επιλογή |
| B | Επιστροφή |
| F11 | Εναλλαγή πλήρους οθόνης |
| Ποντίκι / trackpad | Χειρισμός δείκτη της αυθεντικής διεπαφής |

Η άμεση είσοδος χειριστηρίου και η πλήρης κάλυψη αφής στο Steam Deck χρειάζονται δοκιμή στη συσκευή. Μια διάταξη Steam Input με πλήκτρα αποτελεί εναλλακτική όταν το χειριστήριο δεν εμφανίζεται ως τυπικό gamepad.

## Έλεγχοι και όρια

Στη development υλοποίηση επιβεβαιώθηκαν κανονική σύνδεση, επιλογή προφίλ και live βίντεο με ήχο. Ο δημόσιος host διατηρεί τα λειτουργικά v3 auth/player modules και ενσωματώνει frontend πόρους ελεγμένους με hashes. Το ίδιο το προσαρτημένο AppImage έφτασε στην αυθεντική οθόνη Welcome με νέο προφίλ, σε απομονωμένη γραφική δοκιμή με υπάρχον sandbox helper που ανήκει στον διαχειριστή. Αυτό επιβεβαιώνει την εκκίνηση του πακέτου, όχι σύνδεση λογαριασμού ή live αναπαραγωγή σε αυτό το συγκεκριμένο build.

Ο launcher χρησιμοποιεί από προεπιλογή το namespace sandbox του Chromium. Αυτή η προεπιλεγμένη διαδρομή και το πραγματικό Steam Deck χρειάζονται ακόμη δοκιμή· η εφαρμογή δεν επαναλαμβάνει την εκκίνηση με απενεργοποιημένο sandbox. Ο προαιρετικός helper δεν εγκαθίσταται ούτε τροποποιείται από την εφαρμογή.

Η λειτουργία σε πραγματικό Steam Deck, η πλήρης κάλυψη καναλιών/VOD, οι πολύωρες συνεδρίες και το 4K παραμένουν ανεπιβεβαίωτα για αυτό το πακέτο. Η υπηρεσία διατηρεί τον έλεγχο συνδρομών, ορίων συσκευών και media licenses.

[Findings and retained checkpoints](docs/FINDINGS.md) · [Evidence manifest](research/manifest.json)

<details>
<summary>Ανάπτυξη από τον πηγαίο κώδικα</summary>

Το repository περιλαμβάνει τον δικό μας Linux host, adapters, tests και οδηγίες πακεταρίσματος. Τα γενικά υλικά του παρόχου διατίθενται ως χωριστά release assets και ενσωματώνονται επίσης στο AppImage. Το manifest `src/provider-materials.json` ορίζει hashes για κάθε frontend/config αρχείο και ο builder δέχεται μόνο τα αντίστοιχα αρχεία υλικών.

```sh
npm test
npm run build:appimage
```

Για build χρειάζονται τα καθορισμένα runtime/tooling και τα δύο αντίστοιχα γενικά αρχεία υλικών που περιγράφουν τα packaging scripts. Κράτησε εκτός Git και releases τα προφίλ, cookies, pairing δεδομένα, provisioning τηλεόρασης, CDM αρχεία και raw diagnostics.

</details>

## Άδεια και credits

Δικός μας Linux host, εργαλεία και τεκμηρίωση: [MIT](LICENSE), συντελεστές SteamDeckConsoleAPPS. Το γενικό frontend του παρόχου, τα σήματα, οι γραμματοσειρές και οι βιβλιοθήκες τρίτων διατηρούν τις αρχικές άδειες και τα πνευματικά τους δικαιώματα· η MIT άδεια του host δεν εφαρμόζεται σε αυτά. Δες τις [γνωστοποιήσεις συστατικών και παρόχων](packaging/NOTICE.md).

Το MagentaTV / COSMOTE TV, η διεπαφή, η υπηρεσία και το περιεχόμενο ανήκουν στους κατόχους τους. Ανεξάρτητο project, χωρίς επίσημη σχέση με τον πάροχο. Δεν διανέμονται δεδομένα λογαριασμού, provisioning τηλεόρασης, CDM binary ή προστατευμένα media.
