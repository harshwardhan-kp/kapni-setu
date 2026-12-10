"""KapniSetu data pipeline CLI."""

from __future__ import annotations

import json
import logging
import os
import shutil
from pathlib import Path

import typer

# Ensure GDAL/PROJ inherit any proxy CA bundle before rasterio is imported.
if os.environ.get("CURL_CA_BUNDLE"):
    os.environ.setdefault("GDAL_CURL_CA_BUNDLE", os.environ["CURL_CA_BUNDLE"])
    os.environ.setdefault("PROJ_CURL_CA_BUNDLE", os.environ["CURL_CA_BUNDLE"])

from . import brix, fields, model, register, s1
from .config import DATA_DIR, TODAY, WEB_DATA_DIR, ensure_dirs

app = typer.Typer(add_completion=False, help="KapniSetu sugarcane radar & ripeness pipeline.")


def _setup_logging(verbose: bool = False) -> None:
    logging.basicConfig(
        level=logging.DEBUG if verbose else logging.INFO,
        format="%(asctime)s %(levelname)s %(name)s: %(message)s",
        datefmt="%H:%M:%S",
    )


def _load_candidate_ts() -> dict:
    return json.loads(s1.CAND_TS_PATH.read_text())


def _series_for_registered(fields_list: list[dict]) -> dict[str, list[dict]]:
    ts_dir = WEB_DATA_DIR / "timeseries"
    if all((ts_dir / f"{f['properties']['id']}.json").exists() for f in fields_list):
        return {
            f["properties"]["id"]: json.loads(
                (ts_dir / f"{f['properties']['id']}.json").read_text()
            )["points"]
            for f in fields_list
        }
    cand_ts = _load_candidate_ts()
    return {f["properties"]["id"]: cand_ts["series"][f["_cid"]] for f in fields_list}


def _write_timeseries(fields_list: list[dict], cand_ts: dict) -> None:
    ts_dir = WEB_DATA_DIR / "timeseries"
    ts_dir.mkdir(parents=True, exist_ok=True)
    for stale in ts_dir.glob("*.json"):
        stale.unlink()
    src = cand_ts.get("source", s1.SOURCE)
    for f in fields_list:
        fid = f["properties"]["id"]
        pts = cand_ts["series"][f["_cid"]]
        payload = {"id": fid, "source": src, "points": pts}
        (ts_dir / f"{fid}.json").write_text(json.dumps(payload, separators=(",", ":")))


def _write_brix(brix_out: dict[str, dict]) -> None:
    brix_dir = WEB_DATA_DIR / "brix"
    brix_dir.mkdir(parents=True, exist_ok=True)
    for stale in brix_dir.glob("*.json"):
        stale.unlink()
    for fid, payload in brix_out.items():
        (brix_dir / f"{fid}.json").write_text(json.dumps(payload, separators=(",", ":")))


@app.command("fields")
def cmd_fields(force: bool = typer.Option(False, help="Recompute candidates ignoring cache."),
               verbose: bool = typer.Option(False, "-v", help="Verbose logging.")) -> None:
    """Step 1: pick candidate fields from ESA WorldCover + dry-season Sentinel-2."""
    _setup_logging(verbose)
    ensure_dirs()
    fc = fields.build_candidates(force=force)
    typer.echo(f"Candidates: {len(fc['features'])} written to {fields.CANDIDATES_PATH}")


@app.command("fetch")
def cmd_fetch(force: bool = typer.Option(False, help="Re-fetch Sentinel-1 ignoring cache."),
              verbose: bool = typer.Option(False, "-v", help="Verbose logging.")) -> None:
    """Step 2: fetch real Sentinel-1 RTC backscatter and register ~120 demo fields."""
    _setup_logging(verbose)
    ensure_dirs()
    cands = json.loads(fields.CANDIDATES_PATH.read_text())
    cand_ts = s1.fetch(cands, force=force)
    reg = register.register(cands, cand_ts)
    register.write_fields(reg)
    _write_timeseries(reg, cand_ts)
    typer.echo(
        f"Registered {len(reg)} fields (min spacing {register.nearest_spacing_m(reg):.0f} m); "
        f"wrote timeseries to {WEB_DATA_DIR / 'timeseries'}"
    )


@app.command("features")
def cmd_features(verbose: bool = typer.Option(False, "-v", help="Verbose logging.")) -> None:
    """Step 3: compute radar features and generate synthetic Brix readings."""
    _setup_logging(verbose)
    ensure_dirs()
    reg = register.load_fields()
    series = _series_for_registered(reg)
    ft_rows, ft_by_id = model.build_feature_table(reg, series, TODAY)
    model.write_features(ft_rows)
    anomalies = model.canopy_anomalies(reg, ft_by_id)
    brix_out, labels = brix.generate(reg, anomalies)
    brix.write_labels(labels)
    _write_brix(brix_out)
    typer.echo(f"Computed features for {len(ft_rows)} fields and synthetic Brix readings.")


@app.command("model")
def cmd_model(verbose: bool = typer.Option(False, "-v", help="Verbose logging.")) -> None:
    """Step 4: run leave-fields-out backtest and generate ranked predictions."""
    _setup_logging(verbose)
    ensure_dirs()
    reg = register.load_fields()
    series = _series_for_registered(reg)
    ft_rows, ft_by_id = model.build_feature_table(reg, series, TODAY)
    labels = json.loads(brix.LABELS_PATH.read_text())["fields"]
    predictions, metrics = model.run_backtest_and_predict(reg, ft_rows, ft_by_id, labels, TODAY)
    (DATA_DIR / "predictions.json").write_text(json.dumps(predictions, indent=1))
    (DATA_DIR / "metrics.json").write_text(json.dumps(metrics, indent=1))
    typer.echo(
        f"Backtest model ±1w={100 * metrics['model']['within_1_week_rate']:.1f}% "
        f"(MAE {metrics['model']['mae_days']:.1f}d) vs baseline "
        f"±1w={100 * metrics['baseline']['within_1_week_rate']:.1f}% "
        f"(MAE {metrics['baseline']['mae_days']:.1f}d)"
    )


@app.command("export")
def cmd_export(verbose: bool = typer.Option(False, "-v", help="Verbose logging.")) -> None:
    """Step 5: sync exported JSON to web/public/data/ and print summary."""
    _setup_logging(verbose)
    ensure_dirs()
    for name in ("fields.geojson", "predictions.json", "metrics.json"):
        src = DATA_DIR / name
        if not src.exists():
            raise typer.BadParameter(f"Missing {src}; run earlier pipeline steps first.")
        shutil.copy2(src, WEB_DATA_DIR / name)

    reg = register.load_fields()
    series = _series_for_registered(reg)
    if not all((WEB_DATA_DIR / "timeseries" / f"{f['properties']['id']}.json").exists()
               for f in reg):
        _write_timeseries(reg, _load_candidate_ts())

    brix_dir = WEB_DATA_DIR / "brix"
    if not all((brix_dir / f"{f['properties']['id']}.json").exists() for f in reg):
        raise typer.BadParameter("Missing brix/*.json; run `kapni features` first.")

    counts = [len(v) for v in series.values()]
    dates = [p["date"] for pts in series.values() for p in pts]
    metrics = json.loads((WEB_DATA_DIR / "metrics.json").read_text())
    preds = json.loads((WEB_DATA_DIR / "predictions.json").read_text())

    total_bytes = sum(p.stat().st_size for p in Path(WEB_DATA_DIR).rglob("*") if p.is_file())
    if total_bytes >= 20 * 1024 * 1024:
        raise RuntimeError(f"Exported web/public/data exceeds 20 MB ({total_bytes / 1e6:.2f} MB)")

    statuses: dict[str, int] = {}
    for e in preds["fields"]:
        statuses[e["status"]] = statuses.get(e["status"], 0) + 1

    typer.echo("=== KapniSetu pipeline summary ===")
    typer.echo(f"Fields:            {len(reg)}")
    typer.echo(f"S1 passes/field:   min={min(counts)}, median={sorted(counts)[len(counts)//2]}, "
               f"max={max(counts)}")
    typer.echo(f"S1 date range:     {min(dates)} to {max(dates)} (as_of={TODAY.isoformat()})")
    typer.echo(f"Status breakdown:  {statuses}")
    typer.echo(f"Backtest (synth):  model ±1w={100*metrics['model']['within_1_week_rate']:.1f}% "
               f"(MAE {metrics['model']['mae_days']:.1f}d) vs baseline "
               f"±1w={100*metrics['baseline']['within_1_week_rate']:.1f}% "
               f"(MAE {metrics['baseline']['mae_days']:.1f}d)")
    typer.echo(f"Export size:       {total_bytes / (1024 * 1024):.2f} MB (limit 20 MB)")


@app.command("build")
def cmd_build(force: bool = typer.Option(False, help="Recompute cached candidates and S1 fetch."),
              verbose: bool = typer.Option(False, "-v", help="Verbose logging.")) -> None:
    """Run the full pipeline: fields -> fetch -> features -> model -> export."""
    _setup_logging(verbose)
    ensure_dirs()
    cands = fields.build_candidates(force=force)
    cand_ts = s1.fetch(cands, force=force)
    reg = register.register(cands, cand_ts)
    register.write_fields(reg)
    _write_timeseries(reg, cand_ts)

    series = {f["properties"]["id"]: cand_ts["series"][f["_cid"]] for f in reg}
    ft_rows, ft_by_id = model.build_feature_table(reg, series, TODAY)
    model.write_features(ft_rows)
    anomalies = model.canopy_anomalies(reg, ft_by_id)
    brix_out, labels = brix.generate(reg, anomalies)
    brix.write_labels(labels)
    _write_brix(brix_out)

    predictions, metrics = model.run_backtest_and_predict(reg, ft_rows, ft_by_id, labels, TODAY)
    (DATA_DIR / "predictions.json").write_text(json.dumps(predictions, indent=1))
    (DATA_DIR / "metrics.json").write_text(json.dumps(metrics, indent=1))
    cmd_export(verbose=verbose)


def main() -> None:
    app()
