import re
from typing import List, Tuple, Optional, Union
import pandas as pd
from io import BytesIO, StringIO
import csv

# ---------- Patterns ----------
TERM_RX   = re.compile(r'(Fall|Spring|Summer)\s+(20\d{2})(?:\s+Session)?', re.I)  # search anywhere
END_RX    = re.compile(r'\*{3}\s*END OF TRANSCRIPT\s*\*{3}', re.I)
PAGE_RX   = re.compile(r'^\s*Page\s+\d+\s*$', re.I)
LEGEND_RX = re.compile(r'^\s*(\*\*|R\*|♦|E\*|#)\b')
GRD_RX    = re.compile(r'^(?:[ABCDF][+-]?|S|W|IP)$', re.I)

# Course code like "CSCI 211", "EEEN 332A"
INLINE_CODE_RX  = re.compile(r'^([A-Z]{2,5})\s*(\d{3}[A-Z]?)\b')

# Full single-line course row (dept num title credits qpts grade)
RAW_ROW_RX = re.compile(
    r'^\s*([A-Z]{2,5})\s*(\d{3}[A-Z]?)\s+(.+?)\s+(\d+(?:\.\d{1,2})?)\s+(\d+(?:\.\d{1,2})?)\s+([ABCDF][+-]?|S|W|IP)\s*$',
    re.I
)

# Header aliasing when it IS tabular
HEADER_ALIASES = {
    "course code": "course_code",
    "course": "course_code",
    "code": "course_code",
    "course title": "course_title",
    "title": "course_title",
    "credit hours": "credits",
    "credits": "credits",
    "quality points": "quality_points",
    "qpts": "quality_points",
    "grade": "grade",
    "r": "r_flag",
    "term": "term",
}

# ---------- helpers ----------
def _status_from_grade(g: Optional[str]) -> str:
    if not g or pd.isna(g):
        return "in_progress"
    g = str(g).upper()
    if g == "S": return "completed"   # Internship / Pass
    if g == "W": return "withdrawn"
    if g == "F": return "failed"
    if re.match(r'^[ABCDF][+-]?$', g): return "completed" if g != "F" else "failed"
    return "in_progress"

def _canonize_columns(df: pd.DataFrame) -> pd.DataFrame:
    cols = {}
    for c in df.columns:
        key = re.sub(r'\s+', ' ', str(c)).strip().lower()
        cols[c] = HEADER_ALIASES.get(key, key)
    return df.rename(columns=cols)

def _clean_title(s: str) -> str:
    if s is None: return ""
    s = s.strip().strip('"').strip("'")
    toks = str(s).split()
    # drop trailing numeric / grade / 'R'
    while toks and (re.match(r'^\d+(?:\.\d{1,2})?$', toks[-1]) or GRD_RX.match(toks[-1]) or toks[-1] == "R"):
        toks.pop()
    # drop single-letter crumbs at ends
    while toks and len(toks[0]) == 1: toks.pop(0)
    while toks and len(toks[-1]) == 1: toks.pop()
    return " ".join(toks)

def _is_noise_text(text: str) -> bool:
    t = (text or "").strip()
    if not t: return True
    if PAGE_RX.fullmatch(t): return True
    if END_RX.search(t): return True
    if LEGEND_RX.match(t): return True
    tl = t.lower()
    if tl.startswith("semester :"): return True
    if tl.startswith("cumulative :"): return True
    if tl.startswith("academic standing"): return True
    return False

def _read_text(path_or_buf: Union[str, BytesIO, StringIO, bytes]) -> str:
    """
    Robust text reader: tries utf-8-sig, utf-8, then cp1252. Works with file paths,
    bytes buffers (Streamlit uploads), and string buffers.
    """
    if isinstance(path_or_buf, (StringIO,)):
        return path_or_buf.getvalue()
    if isinstance(path_or_buf, (BytesIO, bytes)):
        data = path_or_buf.getvalue() if isinstance(path_or_buf, BytesIO) else path_or_buf
        for enc in ("utf-8-sig", "utf-8", "cp1252"):
            try:
                return data.decode(enc)
            except Exception:
                continue
        return data.decode("utf-8", errors="ignore")
    for enc in ("utf-8-sig", "utf-8", "cp1252"):
        try:
            with open(path_or_buf, "r", encoding=enc, errors="strict") as f:
                return f.read()
        except Exception:
            continue
    with open(path_or_buf, "r", encoding="utf-8", errors="ignore") as f:
        return f.read()

def _try_read_tabular_with_seps(path_or_buf) -> Optional[pd.DataFrame]:
    """
    Try common separators deterministically (',' ';' '\\t' '|').
    Return a normalized DataFrame or None if it still looks one-column.
    """
    for sep in [",", ";", "\t", "|"]:
        try:
            df = pd.read_csv(path_or_buf, encoding="utf-8", sep=sep, engine="python", quotechar='"', escapechar='\\')
        except (csv.Error, Exception):
            continue
        if df.empty:
            continue
        # If nearly all rows have only 1 non-null cell, it's not tabular enough
        nn = df.notna().sum(axis=1)
        if len(nn) == 0 or (nn <= 1).mean() > 0.7:
            continue
        df = _canonize_columns(df)
        has_any_key = any(c in df.columns for c in ["course_code","course title","course","code"]) or \
                      any(c in df.columns for c in ["credits","quality_points","grade"])
        if not has_any_key:
            continue
        return df
    return None

# ---------- main ----------
def load_transcript_csv(path_or_buf) -> pd.DataFrame:
    # 1) Try tabular (deterministic separators)
    df_tab = _try_read_tabular_with_seps(path_or_buf)

    if df_tab is not None:
        df = df_tab.copy()

        # Remove obvious non-course rows
        def is_noise_row(row: pd.Series) -> bool:
            text = " ".join([str(x) for x in row.astype(str).tolist() if x and x == x]).strip()
            return _is_noise_text(text)
        noise_mask = df.apply(is_noise_row, axis=1).astype(bool)
        df = df[~noise_mask].copy()

        # Ensure required columns exist
        if "course_code" not in df.columns:
            maybe_code = df.columns[0]
            df["course_code"] = df[maybe_code]
        if "course_title" not in df.columns:
            candidates = [c for c in df.columns if c not in ("course_code","term")]
            df["course_title"] = df[candidates[0]] if candidates else ""

        # Clean text
        df["course_code"]  = df["course_code"].fillna("").astype(str).str.replace(r"\s+", " ", regex=True).str.strip()
        df["course_title"] = df["course_title"].fillna("").astype(str).str.replace(r"\s+", " ", regex=True).str.strip()
        df["course_title"] = df["course_title"].apply(_clean_title)

        # Numerics
        df["credits"] = pd.to_numeric(df["credits"], errors="coerce") if "credits" in df.columns else None
        df["quality_points"] = pd.to_numeric(df["quality_points"], errors="coerce") if "quality_points" in df.columns else None

        # Grade / R / Term
        if "grade" not in df.columns: df["grade"] = None
        df["grade"] = df["grade"].fillna("").astype(str).str.strip()

        if "r_flag" not in df.columns:
            df["r_flag"] = False
        else:
            df["r_flag"] = df["r_flag"].astype(str).str.upper().eq("R")

        if "term" not in df.columns: df["term"] = ""

        # Keep only plausible courses
        keep = (df["course_code"].str.len() > 0) | (df["course_title"].str.len() > 0)
        df = df[keep].copy()

        df["status"] = df["grade"].apply(_status_from_grade)

        out_cols = ["course_code","course_title","credits","quality_points","grade","status","term","r_flag"]
        for c in out_cols:
            if c not in df.columns: df[c] = None
        return df[out_cols].reset_index(drop=True)

    # 2) Raw-line mode (no reliable delimiter). Read text → splitlines → normalize delimiters.
    text = _read_text(path_or_buf)
    raw_lines = [ln.rstrip("\r\n") for ln in text.splitlines()]

    norm_lines: List[str] = []
    for ln in raw_lines:
        if not ln or _is_noise_text(ln):
            continue
        # Strip outer quotes and normalize common delimiters to spaces
        ln = ln.strip().strip('"').strip("'")
        ln = re.sub(r'[,;|\t]+', ' ', ln)     # turn CSV/TSV into space-delimited
        ln = re.sub(r'\s+', ' ', ln).strip()  # collapse spaces
        norm_lines.append(ln)

    rows = []
    current_term = ""
    for line in norm_lines:
        # Term anywhere in the line
        tm = TERM_RX.search(line)
        if tm:
            current_term = f"{tm.group(1).title()} {tm.group(2)}"
            # If the line has only the term, continue; else keep parsing (some exports put term + extra text)
            if re.fullmatch(r'\s*' + TERM_RX.pattern + r'\s*', line, flags=re.I):
                continue

        # Full single-line course with numbers + grade
        m = RAW_ROW_RX.match(line)
        if m:
            dept, num, title, cred, qpts, grade = m.groups()
            code = f"{dept.upper()} {num.upper()}"
            title = _clean_title(title)
            credits = float(cred)
            quality_points = float(qpts)
            grade = grade.upper()
            rows.append({
                "course_code": code,
                "course_title": title,
                "credits": credits,
                "quality_points": quality_points,
                "grade": grade,
                "status": _status_from_grade(grade),
                "term": current_term,
                "r_flag": False,
            })
            continue

        # Heading-only style: "CSCI 390 Internship I" (no numbers/grade on line)
        hm = INLINE_CODE_RX.match(line)
        if hm:
            dept, num = hm.groups()
            code = f"{dept.upper()} {num.upper()}"
            title = line[hm.end():].strip()
            title = _clean_title(title)
            rows.append({
                "course_code": code,
                "course_title": title,
                "credits": None,
                "quality_points": None,
                "grade": None,
                "status": "in_progress",
                "term": current_term,
                "r_flag": False,
            })
            continue

        # else ignore

    if not rows:
        # nothing parsed; return empty consistent frame
        return pd.DataFrame(columns=["course_code","course_title","credits","quality_points","grade","status","term","r_flag"])

    df = pd.DataFrame(rows)

    # Coalesce duplicates (if heading-only then later a numeric line appeared for same code+term)
    df = df.sort_values(["course_code","term"]).reset_index(drop=True)
    def _coalesce(group: pd.DataFrame) -> pd.Series:
        base = group.iloc[0].copy()
        for _, r in group.iloc[1:].iterrows():
            if (pd.isna(base["credits"]) or base["credits"] in (None, "")) and not pd.isna(r["credits"]):
                base["credits"] = r["credits"]
            if (pd.isna(base["quality_points"]) or base["quality_points"] in (None, "")) and not pd.isna(r["quality_points"]):
                base["quality_points"] = r["quality_points"]
            if (not base["grade"]) and r["grade"]:
                base["grade"] = r["grade"]
        base["status"] = _status_from_grade(base["grade"])
        return base
    df = df.groupby(["course_code","term"], as_index=False, sort=False).apply(_coalesce)
    df = df.reset_index(drop=True)

    return df[["course_code","course_title","credits","quality_points","grade","status","term","r_flag"]]
