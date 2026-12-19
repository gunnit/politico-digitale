# Politico Digitale

Politico Digitale è un progetto editoriale italiano. L’intelligenza artificiale confronta le esperienze di altri Paesi e scrive proposte per l’Italia tenendo conto dei vincoli di bilancio. La redazione controlla le fonti e i costi. I lettori possono proporre modifiche.

La [prima proposta nazionale](https://politicodigitale.eu/asili-nido) riguarda gli orari dei nidi. Il caso di Bologna illustra il problema. La stima di spesa è ancora da verificare e la copertura è da individuare.

[Il metodo](https://politicodigitale.eu/metodo) · [Partecipa](https://politicodigitale.eu/partecipa) · [La proposta originaria del fondatore](https://politicodigitale.eu/proposta) · [Il film delle origini](https://politicodigitale.eu/video)

## Quanto è stato pagato per il nido Cavazzoni di Bologna?

Nell’estrazione del 13 giugno 2026, il registro nazionale riporta **4.043.820,44 euro di pagamenti** per il progetto `F35E22000310006`, a fronte di 5.148.109 euro di finanziamenti complessivi. La data indica quando sono stati estratti i dati. Per conoscere il costo finale serve il consuntivo.

[Leggi il dossier sul nido Cavazzoni](https://politicodigitale.eu/nido-cavazzoni-bologna)

La [scheda del Comune su Cresce Bologna](https://crescebologna.it/progetti/ricostruzione-dellasilo-nido-cavazzoni) indica un importo di progetto di 4.558.550 euro. Per spiegare la differenza rispetto al finanziamento registrato occorre confrontare i quadri economici e le loro date. La [determina comunale del 9 ottobre 2026](https://atti9.comune.bologna.it/atti/determine.nsf/%24%24OpenDominoDocument.xsp?action=openDocument&documentId=11090692136E33F9C1258E8B003C89AC) dispone una liquidazione per il quinto stato di avanzamento. Sommarla ai pagamenti di giugno senza verificare i mandati rischia di produrre un totale errato.

## Come ripetere la verifica

Con Python 3.9 o successivo, dalla cartella principale del repository esegui il comando seguente. Lo script usa solo la libreria standard e lavora in locale.

```sh
python dati/verifica_cavazzoni.py
```

Il comando legge [l’estratto del 13 giugno 2026](assets/pagamenti-cavazzoni-2026-06-13.csv). Cerca una sola riga con il codice unico di progetto (CUP), verifica la data e gli importi e restituisce un documento JSON. Gli importi sono stringhe in euro con due decimali e il punto come separatore.

Per controllare un’altra edizione, scarica il [CSV integrale di Italia Domani](https://www.italiadomani.gov.it/content/dam/sogei-ng/opendata/PNRR_Pagamenti_di_Progetto.csv) e passa il percorso del file allo script.

```sh
python dati/verifica_cavazzoni.py PNRR_Pagamenti_di_Progetto.csv
```

Controlla la data di estrazione prima di confrontare le cifre. Se il CUP compare più volte, lo script si ferma per consentire di verificare i singoli codici locali.

## Fonte e licenza dell’estratto

Italia Domani, [*Pagamenti dei progetti del PNRR*](https://www.italiadomani.gov.it/it/catalogo-open-data.html?fulltext=Pagamenti), sistema ReGiS. Estrazione del 13 giugno 2026, consultata il 12 dicembre 2026. I [metadati ufficiali (ZIP)](https://www.italiadomani.gov.it/content/dam/sogei-ng/opendata/PNRR_Pagamenti_di_Progetto_Metadati.zip) descrivono i campi e la licenza.

Politico Digitale ha selezionato la riga del nido e conservato le intestazioni e i valori originali. L’estratto è distribuito con licenza [Creative Commons Attribuzione 4.0 Internazionale](https://creativecommons.org/licenses/by/4.0/deed.it). Questa indicazione riguarda il CSV. Le valutazioni nel dossier sono di Politico Digitale.
