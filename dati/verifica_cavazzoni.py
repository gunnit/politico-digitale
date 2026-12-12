"""Estrae dal CSV di Italia Domani la riga del nido Cavazzoni di Bologna."""

import argparse
import csv
import json
import re
from datetime import datetime
from decimal import Decimal
from pathlib import Path


CUP = "F35E22000310006"
ESTRATTO = Path(__file__).resolve().parents[1] / "assets" / "pagamenti-cavazzoni-2026-06-13.csv"
IMPORTI = ("Finanziamento Totale", "Finanziamento PNRR", "Pagamento Totale", "Pagamento PNRR")
CAMPI = ("CUP", "Codice Locale Progetto", "Data di Estrazione", *IMPORTI)


def euro(valore, campo):
    if not re.fullmatch(r"[0-9]+(?:,[0-9]{1,2})?", valore):
        raise ValueError(f"Importo non valido nel campo «{campo}»")
    return format(Decimal(valore.replace(",", ".")), ".2f")


def estrai(file):
    lettore = csv.reader(file, delimiter=";", strict=True)
    intestazioni = [v.strip() for v in next(lettore, [])]
    if "" in intestazioni or len(set(intestazioni)) != len(intestazioni):
        raise ValueError("Intestazioni vuote o duplicate")
    mancanti = [c for c in CAMPI if c not in intestazioni]
    if mancanti:
        raise ValueError("Campi mancanti nel CSV — " + ", ".join(mancanti))

    indice = intestazioni.index("CUP")
    trovato = None
    for riga in lettore:
        if not riga:
            continue
        if len(riga) != len(intestazioni):
            raise ValueError(f"Numero di colonne errato alla riga {lettore.line_num}")
        if riga[indice].strip() != CUP:
            continue
        if trovato is not None:
            raise ValueError(f"Più righe per il CUP {CUP}. Controlla i codici locali.")
        trovato = dict(zip(intestazioni, (v.strip() for v in riga)))

    if trovato is None:
        raise ValueError(f"CUP {CUP} assente dal CSV")
    if not trovato["Codice Locale Progetto"]:
        raise ValueError("Codice locale del progetto mancante")
    try:
        data = datetime.strptime(trovato["Data di Estrazione"], "%d/%m/%Y").date()
    except ValueError:
        raise ValueError("Data di estrazione non valida. Formato atteso GG/MM/AAAA.") from None
    return {
        "cup": CUP,
        "codice_locale_progetto": trovato["Codice Locale Progetto"],
        "data_estrazione": data.isoformat(),
        "importi_euro": {c: euro(trovato[c], c) for c in IMPORTI},
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv", type=Path, nargs="?", default=ESTRATTO, help="Percorso del CSV da verificare")
    args = parser.parse_args()
    try:
        with args.csv.open(encoding="utf-8-sig", newline="") as file:
            dati = estrai(file)
    except (OSError, ValueError, csv.Error) as errore:
        parser.error(str(errore))
    print(json.dumps(dati, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
