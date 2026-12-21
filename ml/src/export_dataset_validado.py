"""
Exporta el dataset validado para reentrenamiento (RF IA validación).

Solo incluye tickets con validación técnica (vista dataset_entrenamiento_ia:
estado confirmada/corregida). Sin respuesta del técnico el registro NO aparece
y por tanto NO es apto para entrenamiento.

Uso:
    export SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=...
    python ml/src/export_dataset_validado.py --output data/processed/dataset_validado.csv
"""
import argparse
import os
import sys
import urllib.request
import urllib.parse
import json
import csv


COLUMNS = [
    "ticket_id", "asunto", "descripcion", "mesa_id", "categoria_id",
    "mesa_nombre", "categoria_nombre", "fuente", "confianza",
    "estado", "fue_corregida", "validado_en",
]


def fetch_rows(base_url: str, service_key: str) -> list:
    endpoint = f"{base_url.rstrip('/')}/rest/v1/dataset_entrenamiento_ia"
    headers = {
        "apikey": service_key,
        "Authorization": f"Bearer {service_key}",
        "Accept": "application/json",
    }
    params = {
        "select": ",".join(COLUMNS),
        "estado": "in.(confirmada,corregida)",
        "order": "ticket_id.asc",
        "limit": "500",
    }
    rows = []
    last_ticket_id = ""
    while True:
        req = urllib.request.Request(
            f"{endpoint}?{urllib.parse.urlencode(params)}", headers=headers
        )
        with urllib.request.urlopen(req, timeout=60) as res:
            page = json.load(res)
        if not isinstance(page, list):
            raise ValueError("Respuesta inesperada del dataset validado")
        if not page:
            return rows
        for row in page:
            ticket_id = row["ticket_id"]
            if ticket_id <= last_ticket_id or row["estado"] not in ("confirmada", "corregida"):
                raise ValueError("El dataset contiene un ticket repetido, fuera de orden o sin validar")
            last_ticket_id = ticket_id
        rows.extend(page)
        # PostgREST puede limitar las filas por debajo del tamaño solicitado.
        params["ticket_id"] = f"gt.{last_ticket_id}"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--output", default="data/processed/dataset_validado.csv")
    args = ap.parse_args()
    base_url = os.environ.get("SUPABASE_URL", "")
    service_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
    if not base_url or not service_key:
        print("Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY", file=sys.stderr)
        return 2
    rows = fetch_rows(base_url, service_key)
    print(f"Filas validadas: {len(rows)} (solo confirmada/corregida)")
    out = args.output
    os.makedirs(os.path.dirname(out) or ".", exist_ok=True)
    with open(out, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=COLUMNS, extrasaction="ignore")
        w.writeheader()
        w.writerows(rows)
    print(f"Dataset escrito en {out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
