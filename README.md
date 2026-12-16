# Word Learning

**Word Learning** è una Web App (PWA) leggera, offline-ready e pensata per **iPhone 13 Pro** e **browser desktop** per imparare e ripassare ogni giorno il vocabolario inglese **IELTS livello C1**.

🌐 **App online (GitHub Pages):** [https://francescocasadeivalentini-hash.github.io/word-learning/](https://francescocasadeivalentini-hash.github.io/word-learning/)

---

## Caratteristiche principali

- **334 parole essenziali** estratte da [docs/IELTS_C1_Vocabolario_e_Regole.md](./docs/IELTS_C1_Vocabolario_e_Regole.md), suddivise in **6 gruppi bilanciati (Lunedì – Sabato)** da 55–56 parole al giorno (ognuno con un mix di connettivi, verbi, sostantivi e aggettivi) + **Domenica Ripasso Totale** (*Sfida 50 con priorità errori* oppure *Ripasso Totale*).
- **Counter giornaliero in alto a sinistra (`X / N`):** avanza solo quando una parola viene davvero imparata per la giornata.
- **Ripetizione mescolata:** le parole che non sai (o che sai solo a metà / sbagli a scrivere) vengono rimescolate casualmente tra le rimanenti della giornata, invece di riproporsi subito dopo poche carte.
- **Due modalità di studio automatiche in base alla lingua della carta:**
  - **Inglese → Italiano (`EN → IT`):** **2 tasti** (*"So cosa significa"* / *"Non so cosa significa"*).
  - **Italiano → Inglese (`IT → EN`):** **3 opzioni**:
    1. Scrivi subito la traduzione in inglese con la tastiera.
    2. *"So come si traduce, ma non so come si scrive"* → rivela lo spelling (senza aumentare il counter) e te la ripropone più tardi nella giornata **obbligandoti a scriverla**.
    3. *"Non so minimamente cosa significa"* → rivela la parola e la rimette in coda per oggi.
- **Tasto `+` in alto a destra (Add new word):** puoi inserire nuove parole in qualsiasi momento; l'app le assegna automaticamente al **gruppo del giorno con meno parole** e le rende attive **dal giorno successivo**.
- **Weekly Analytics (`📊` in alto a destra):** registra per ogni giorno della settimana (`Mon`–`Sun`) le parole su cui hai premuto il tasto rosso al primo tentativo, così sai subito quali rivedere con più attenzione.
- **Interfaccia 100% in inglese e supporto PC:** tutti i comandi, giorni della settimana e categorie dell'app sono in inglese, con layout responsive e scorciatoie da tastiera (`1`, `2`, `3`, `Invio`).

---

## Installazione su iPhone 13 Pro (senza PC)

1. Apri **[https://francescocasadeivalentini-hash.github.io/word-learning/](https://francescocasadeivalentini-hash.github.io/word-learning/)** in **Safari** sul tuo iPhone.
2. Tocca il tasto **Condividi** (quadrato con freccia verso l'alto) in basso.
3. Seleziona **"Aggiungi alla schermata Home"** e premi **Aggiungi**.
4. Avvia **Word Learning** dalla schermata Home: funzionerà a tutto schermo, anche offline, salvando progressi e parole aggiunte localmente sul telefono.

---

## Struttura del progetto

- `index.html`, `styles.css`, `app.js` — Interfaccia PWA e logica di ripasso / bilanciamento (100% locale, nessun tracciamento né server esterni).
- `words.js` — Dataset generato delle 334 parole base.
- `manifest.json`, `sw.js`, `icons/` — Configurazione PWA e icone iOS (`WL`).
- `scripts/build_words.py` — Script Python per rigenerare `words.js` e le icone PNG a partire dal file Markdown.
- `docs/IELTS_C1_Vocabolario_e_Regole.md` — Appunti completi organizzati (gruppi di frequenza, regole grammaticali, forme irregolari, pronuncia e strategie IELTS).
