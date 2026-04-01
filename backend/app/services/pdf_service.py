"""Generate PDF reports for batch training results."""

from __future__ import annotations

import json
from datetime import datetime
from io import BytesIO
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib import colors
from reportlab.lib.units import mm
from reportlab.platypus import (
    SimpleDocTemplate,
    Table,
    TableStyle,
    Paragraph,
    Spacer,
    Image,
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.cidfonts import UnicodeCIDFont
from sqlmodel import Session, select

from app.models.training_run import TrainingRun
from app.config import settings

# Register CJK font for Chinese text
pdfmetrics.registerFont(UnicodeCIDFont("STSong-Light"))

CLASSIFICATION_METRICS = ["accuracy", "precision", "recall", "f1", "roc_auc", "log_loss"]
REGRESSION_METRICS = ["r2", "rmse", "mae", "mse"]

LOWER_IS_BETTER = {"log_loss", "mse", "rmse", "mae"}


def _cn_style(name: str, parent: str = "Normal", **kwargs) -> ParagraphStyle:
    """Create a ParagraphStyle that uses STSong-Light for Chinese."""
    base = getSampleStyleSheet()[parent]
    return ParagraphStyle(
        name,
        parent=base,
        fontName="STSong-Light",
        **kwargs,
    )


def _parse_metrics(run: TrainingRun) -> dict[str, float]:
    try:
        return json.loads(run.metrics)
    except (json.JSONDecodeError, TypeError):
        return {}


def _build_chart(ranked_runs: list[dict], primary_key: str) -> BytesIO:
    """Create a horizontal bar chart of the primary metric and return PNG bytes."""
    names = [r["name"] for r in ranked_runs]
    values = [r["primary"] for r in ranked_runs]
    bar_colors = ["#3b82f6" if i == 0 else "#94a3b8" for i in range(len(names))]

    fig, ax = plt.subplots(figsize=(8, max(2.5, len(names) * 0.45)))
    bars = ax.barh(names[::-1], values[::-1], color=bar_colors[::-1])

    # Label each bar
    for bar, val in zip(bars, values[::-1]):
        ax.text(
            bar.get_width() + (max(values) - min(values)) * 0.01,
            bar.get_y() + bar.get_height() / 2,
            f"{val:.4f}",
            va="center",
            fontsize=8,
        )

    ax.set_title(primary_key.upper(), fontsize=12, fontweight="bold")
    ax.set_xlabel(primary_key)
    plt.tight_layout()

    buf = BytesIO()
    fig.savefig(buf, format="png", dpi=150)
    plt.close(fig)
    buf.seek(0)
    return buf


def generate_batch_pdf(batch_id: str, session: Session) -> Path:
    """Generate a PDF report for the given batch and return the file path."""

    # --- Query runs ---
    stmt = select(TrainingRun).where(TrainingRun.batch_id == batch_id)
    runs = session.exec(stmt).all()
    if not runs:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Batch not found or has no runs")

    # --- Determine task type & metrics ---
    task_type = runs[0].task_type
    metric_keys = CLASSIFICATION_METRICS if task_type == "classification" else REGRESSION_METRICS
    primary_key = "accuracy" if task_type == "classification" else "r2"

    # --- Parse & rank completed runs ---
    completed = []
    for r in runs:
        if r.status != "completed":
            continue
        m = _parse_metrics(r)
        pv = m.get(primary_key)
        if pv is None:
            continue
        completed.append({"run": r, "metrics": m, "primary": pv, "name": r.name})

    if primary_key in LOWER_IS_BETTER:
        completed.sort(key=lambda x: x["primary"])
    else:
        completed.sort(key=lambda x: x["primary"], reverse=True)

    total_count = len(runs)
    completed_count = len(completed)
    failed_count = sum(1 for r in runs if r.status == "failed")

    # --- Prepare output path ---
    settings.EXPORTS_DIR.mkdir(parents=True, exist_ok=True)
    pdf_path = settings.EXPORTS_DIR / f"batch_{batch_id}.pdf"

    # --- Styles ---
    title_style = _cn_style("CNTitle", "Title", fontSize=18, spaceAfter=6)
    heading_style = _cn_style("CNHeading", "Heading2", fontSize=13, spaceBefore=12, spaceAfter=6)
    body_style = _cn_style("CNBody", "Normal", fontSize=9, leading=14)
    small_style = _cn_style("CNSmall", "Normal", fontSize=8, leading=11, textColor=colors.grey)

    # --- Build PDF elements ---
    elements: list = []

    # Title
    elements.append(Paragraph("AutoML 批次訓練報告", title_style))
    elements.append(Spacer(1, 4 * mm))

    # Batch info
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    task_label = "分類 (Classification)" if task_type == "classification" else "迴歸 (Regression)"
    info_lines = [
        f"Batch ID: {batch_id}",
        f"任務類型: {task_label}",
        f"總模型數: {total_count}　完成: {completed_count}　失敗: {failed_count}",
        f"報告產生時間: {now_str}",
    ]
    for line in info_lines:
        elements.append(Paragraph(line, body_style))
    elements.append(Spacer(1, 6 * mm))

    # --- Best model section ---
    if completed:
        best = completed[0]
        elements.append(Paragraph("🏆 最佳模型", heading_style))
        elements.append(Paragraph(f"模型名稱: {best['name']}", body_style))
        metrics_str = "　".join(f"{k}: {best['metrics'].get(k, 'N/A'):.4f}" if isinstance(best['metrics'].get(k), (int, float)) else f"{k}: N/A" for k in metric_keys)
        elements.append(Paragraph(f"指標: {metrics_str}", body_style))
        dur = best["run"].training_duration_sec
        elements.append(Paragraph(f"訓練時長: {dur:.1f} 秒", body_style))
        elements.append(Spacer(1, 6 * mm))

    # --- Leaderboard table ---
    if completed:
        elements.append(Paragraph("排行榜", heading_style))

        header = ["排名", "模型名稱"] + [k.upper() for k in metric_keys] + ["時長(秒)"]
        table_data = [header]
        for i, entry in enumerate(completed):
            row = [
                str(i + 1),
                entry["name"],
            ]
            for k in metric_keys:
                v = entry["metrics"].get(k)
                row.append(f"{v:.4f}" if isinstance(v, (int, float)) else "N/A")
            row.append(f"{entry['run'].training_duration_sec:.1f}")
            table_data.append(row)

        n_cols = len(header)
        col_widths = [30, 120] + [65] * len(metric_keys) + [50]
        # Adjust if too wide for landscape A4 (~842 pt)
        total_w = sum(col_widths)
        page_w = landscape(A4)[0] - 50  # margins
        if total_w > page_w:
            scale = page_w / total_w
            col_widths = [w * scale for w in col_widths]

        tbl = Table(table_data, colWidths=col_widths, repeatRows=1)
        tbl.setStyle(TableStyle([
            ("FONTNAME", (0, 0), (-1, 0), "STSong-Light"),
            ("FONTNAME", (0, 1), (-1, -1), "Helvetica"),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1e293b")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("ALIGN", (0, 0), (0, -1), "CENTER"),
            ("ALIGN", (2, 0), (-1, -1), "RIGHT"),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f1f5f9")]),
            # Highlight best row
            ("BACKGROUND", (0, 1), (-1, 1), colors.HexColor("#dbeafe")),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ]))
        elements.append(tbl)
        elements.append(Spacer(1, 8 * mm))

    # --- Bar chart ---
    if completed:
        elements.append(Paragraph(f"{primary_key.upper()} 比較圖", heading_style))
        chart_buf = _build_chart(completed, primary_key)
        img = Image(chart_buf)
        # Scale to fit page width
        max_w = landscape(A4)[0] - 60
        aspect = img.imageWidth / img.imageHeight
        img_w = min(max_w, 500)
        img_h = img_w / aspect
        img.drawWidth = img_w
        img.drawHeight = img_h
        elements.append(img)

    # --- Build PDF ---
    doc = SimpleDocTemplate(
        str(pdf_path),
        pagesize=landscape(A4),
        leftMargin=25,
        rightMargin=25,
        topMargin=20,
        bottomMargin=20,
    )
    doc.build(elements)
    return pdf_path
