# advising/services/parse_csv_transcript.py

import re
from typing import List, Tuple, Optional, Union, Dict, Any
import pandas as pd
from io import BytesIO, StringIO
import csv

# ---------- Patterns ----------
TERM_RX   = re.compile(r'(Fall|Spring|Summer)\s+(20\d{2})(?:\s+Session)?', re.I)
END_RX    = re.compile(r'\*{3}\s*END OF TRANSCRIPT\s*\*{3}', re.I)
PAGE_RX   = re.compile(r'^\s*Page\s+\d+\s*$', re.I)
LEGEND_RX = re.compile(r'^\s*(\*\*|R\*|♦|E\*|#)\b')
GRD_RX    = re.compile(r'^(?:[ABCDF][+-]?|S|W|IP|T|TR|NP|P)$', re.I)  # include T/TR (transfer) and legacy P/NP

# Course code like "CSCI 211", "EEEN 332A"
INLINE_CODE_RX  = re.compile(r'^([A-Z]{2,5})\s*(\d{3}[A-Z]?)\b')

# Full single-line course row (dept num title credits qpts grade)
RAW_ROW_RX = re.compile(
    r'^\s*([A-Z]{2,5})\s*(\d{3}[A-Z]?)\s+(.+?)\s+(\d+(?:\.\d{1,2})?)\s+(\d+(?:\.\d{1,2})?)\s+([ABCDF][+-]?|S|W|IP|T|TR|NP|P)\s*$',
    re.I
)

# Transfer section detection & line mapping (SRC -> DST 3.00 T)
TRANSFER_SECTION_RX = re.compile(r'^\s*(Transfer (Credit|Coursework|Equivalen\w*)|External Transfer)\b', re.I)
TRANSFER_GRADE_RX   = re.compile(r'^(T|TR|TRANSFER|ACC|ACCEPTED)$', re.I)
TRANSFER_ARROW_RX   = re.compile(
    r'(?P<src>^[A-Z]{2,5}\s*\d{3}[A-Z]?\b.*?)\s*(?:->|→)\s*(?P<dst>[A-Z]{2,5}\s*\d{3}[A-Z]?\b.*?)\s+(?P<cr>\d+(?:\.\d{1,2})?)\s*(?P<g>T|TR|)$',
    re.I
)

# >>> NEW: plain transfer line like "EEEN 280 Electric Circuit Analysis I 3.00 T"
XFER_ROW_RX = re.compile(
    r'^\s*([A-Z]{2,5})\s*(\d{3}[A-Z]?)\s+(.+?)\s+(\d+(?:\.\d{1,2})?)\s*(?:\d+(?:\.\d{1,2})?)?\s*(T|TR)\s*$',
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

    # Common transfer-columns in registrar CSVs
    "transfer course": "xfer_src",
    "transfer title": "xfer_src_title",
    "equivalent course": "xfer_dst",
    "equivalent aurak course": "xfer_dst",
    "equivalent title": "xfer_dst_title",
    "credits accepted": "xfer_credits",
    "accepted credits": "xfer_credits",
    "transfer credits": "xfer_credits",
    "transfer grade": "xfer_grade",
    "institution": "xfer_institution",
}

# Roman numerals to preserve in titles (e.g., Calculus I)
ROMAN_TOKENS = {"I","II","III","IV","V","VI","VII","VIII","IX","X"}


# ---------- helpers ----------
def _status_from_grade(g: Optional[str]) -> str:
    if not g or pd.isna(g):
        return "in_progress"
    g = str(g).upper()
    if g in {"T", "TR"}:
        return "completed"             # transfer credit counts as completed
    if g == "S":
        return "completed"
    if g == "P":
        return "completed"             # Pass (legacy P/F grading) - course was passed
    if g == "NP":
        return "failed"               # No Pass (legacy P/F grading) - course was not passed
    if g == "W":
        return "withdrawn"
    if g == "F":
        return "failed"
    if re.match(r'^[ABCDF][+-]?$', g):
        return "completed" if g != "F" else "failed"
    return "in_progress"

def _canonize_columns(df: pd.DataFrame) -> pd.DataFrame:
    cols = {}
    for c in df.columns:
        key = re.sub(r'\s+', ' ', str(c)).strip().lower()
        cols[c] = HEADER_ALIASES.get(key, key)
    return df.rename(columns=cols)

def _clean_title(s: str) -> str:
    """Clean a course title but PRESERVE trailing Roman numerals (I, II, ...)."""
    if s is None:
        return ""
    s = s.strip().strip('"').strip("'")
    toks = str(s).split()

    # drop trailing numeric / grade / 'R'
    while toks and (re.match(r'^\d+(?:\.\d{1,2})?$', toks[-1]) or GRD_RX.match(toks[-1]) or toks[-1] == "R"):
        toks.pop()

    # drop single-letter crumbs at ends, but KEEP roman numerals
    while toks and len(toks[0]) == 1 and toks[0].upper() not in ROMAN_TOKENS:
        toks.pop(0)
    while toks and len(toks[-1]) == 1 and toks[-1].upper() not in ROMAN_TOKENS:
        toks.pop()

    return " ".join(toks)

def _is_noise_text(text: str) -> bool:
    t = (text or "").strip()
    if not t:
        return True
    if PAGE_RX.fullmatch(t):
        return True
    if END_RX.search(t):
        return True
    if LEGEND_RX.match(t):
        return True
    tl = t.lower()
    if tl.startswith("semester :") or tl.startswith("cumulative :"):
        # Don't filter these out - we need them for GPA parsing
        return False
    if tl.startswith("academic standing"):
        return True
    return False

def _read_text(path_or_buf: Union[str, BytesIO, StringIO, bytes]) -> str:
    """Robust reader for file path, BytesIO, StringIO, or bytes."""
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
        nn = df.notna().sum(axis=1)
        if len(nn) == 0 or (nn <= 1).mean() > 0.7:
            continue
        df = _canonize_columns(df)
        has_any_key = (
            any(c in df.columns for c in ["course_code","course title","course","code","xfer_src","xfer_dst"])
            or any(c in df.columns for c in ["credits","quality_points","grade","xfer_credits","xfer_grade"])
        )
        if not has_any_key:
            continue
        return df
    return None


# ---------- meta helpers ----------
def _collapse_commas(s: str) -> str:
    return re.sub(r'[,\s]+', ' ', s or '').strip()

def _dedupe_name(full: str) -> str:
    toks = [t for t in (full or '').split() if t]
    if len(toks) >= 2 and toks[-1] == toks[-2]:
        toks.pop()
    return ' '.join(toks)

def _grab_after_label(text: str, label: str) -> Optional[str]:
    """
    Matches lines like:
      'Label : value'
      'Label ,,, value'
      'Label    value'
    """
    rx = re.compile(rf'^\s*{re.escape(label)}\s*[:,\t-]*\s*(.+)$', re.I | re.M)
    m = rx.search(text)
    if not m:
        return None
    val = m.group(1).strip()
    for other in ["Name", "School", "Program", "Admitted", "Student Level", "Level", "Nationality", "Student ID", "ID"]:
        if other.lower() == label.lower():
            continue
        val = re.split(rf'\b{re.escape(other)}\b', val, 1, flags=re.I)[0].strip()
    return _collapse_commas(val)

def _split_csv_line_to_cells(line: str) -> List[str]:
    """Split a comma line but keep empties; then trim inside each cell."""
    cells = [c for c in line.split(",")]
    out = []
    for c in cells:
        c = c.strip().strip('"').strip("'")
        c = re.sub(r'\s+', ' ', c)
        out.append(c)
    return out

def _extract_meta_from_comma_grid(lines: List[str]) -> Dict[str, str]:
    """
    Scan first ~40 non-empty lines as a comma-grid.
    If a cell equals a label, take the first non-empty to its right,
    else same column in next row.
    """
    labels = {
        "name": ["name"],
        "school": ["school", "college", "faculty"],
        "program": ["program", "programme"],
        "admitted": ["admitted", "admission term"],
        "level_standing": ["student level", "level"],
        "nationality": ["nationality"],
        "student_id": ["student id", "id"],
    }
    meta: Dict[str, str] = {}
    grid: List[List[str]] = []
    for ln in lines[:40]:
        if not ln.strip():
            continue
        grid.append(_split_csv_line_to_cells(ln))
    if not grid:
        return meta
    R = len(grid)
    for r in range(R):
        row = grid[r]
        C = len(row)
        for c in range(C):
            cell = row[c].strip()
            if not cell:
                continue
            cl = cell.lower()
            for key, aliases in labels.items():
                if cl in aliases:
                    value = None
                    # rightward search
                    for c2 in range(c + 1, C):
                        if row[c2].strip():
                            value = row[c2].strip(); break
                    # same column next row
                    if not value and (r + 1) < R and c < len(grid[r + 1]):
                        nxt = grid[r + 1][c].strip()
                        if nxt:
                            value = nxt
                    if value:
                        if key == "level_standing":
                            v = re.sub(r'\bSenio\b', 'Senior', value, flags=re.I)
                            if "standing" not in v.lower() and v.strip().lower() == "senior":
                                value = "Senior Standing"
                            else:
                                value = v
                        if key == "name":
                            value = _dedupe_name(value)
                        value = _collapse_commas(value)
                        if not meta.get(key):
                            meta[key] = value
    return meta

def _extract_meta_from_text(text: str) -> Dict[str, str]:
    """Meta from regex-like lines + comma-grid. (No Major; removed by request.)"""
    meta: Dict[str, str] = {}
    non_empty = [ln for ln in text.splitlines() if ln.strip()]
    head = "\n".join(non_empty[:200])

    first_pass = {}
    for label, key in [
        ("Name", "name"),
        ("School", "school"),
        ("Program", "program"),
        ("Admitted", "admitted"),
        ("Student Level", "level_standing"),
        ("Level", "level_standing"),
        ("Nationality", "nationality"),
    ]:
        val = _grab_after_label(head, label)
        if val:
            if key == "admitted":
                m = re.search(r'(Fall|Spring|Summer)\s+(\d{4})', val, re.I)
                if m:
                    val = f"{m.group(1).title()} {m.group(2)}"
            if key == "level_standing":
                val = re.sub(r'\bSenio\b', 'Senior', val, flags=re.I)
                if "standing" not in val.lower() and val.strip().lower() == "senior":
                    val = "Senior Standing"
            if key == "name":
                val = _dedupe_name(val)
            first_pass[key] = val

    m = re.search(r'\b(?:Student\s*ID|ID)\s*[:,\t-]*\s*(\d{6,})\b', head, re.I)
    if m:
        first_pass["student_id"] = m.group(1)

    grid_pass = _extract_meta_from_comma_grid(non_empty)
    meta.update(first_pass)
    for k, v in grid_pass.items():
        if not meta.get(k):
            meta[k] = v

    for k in list(meta.keys()):
        meta[k] = re.sub(r'\s+', ' ', meta[k]).strip()
    return meta


def _extract_semester_gpas_from_text(text: str) -> Dict[str, Any]:
    """
    Extract semester GPA/CGPA from lines like:
    Semester :,,,,Acrs : ,14.00,,Ecrs : ,,7.00,,Qpts : ,,16.50,,,GPA : ,,,,2.36,,,,,,,,,
    Cumulative : ,,,,Acrs : ,14.00,,Ecrs : ,,7.00,,Qpts : ,,16.50,,,CGPA : ,,,,2.36,,,,,,,,,
    
    Returns dict mapping term to GPA data:
    {"Fall 2022": {"gpa": 2.36, "cgpa": 2.36, "credits_attempted": 14.0, "credits_earned": 7.0}}
    """
    try:
        semester_gpas = {}
        lines = text.splitlines() if text else []
        
        print(f"\n[PARSER DEBUG - START] _extract_semester_gpas_from_text called")
        print(f"[PARSER DEBUG] Text length: {len(text) if text else 0} chars")
        print(f"[PARSER DEBUG] Number of lines: {len(lines)}")
        
        current_term = None
        semester_data = {}
        
        for i, line in enumerate(lines):
            line_clean = line.strip()
            
            # Detect term headers (e.g., "Fall 2022", "Spring 2023")
            term_match = TERM_RX.search(line_clean)
            if term_match:
                # Save previous term data if exists
                if current_term and semester_data:
                    semester_gpas[current_term] = semester_data.copy()
                    print(f"[PARSER DEBUG] Saved term '{current_term}': {semester_data}")
                    semester_data = {}
                
                # Set new current term
                season = term_match.group(1).title()
                year = term_match.group(2)
                current_term = f"{season} {year}"
                print(f"[PARSER DEBUG] Found new term at line {i}: '{current_term}'")
                continue
            
            # Parse Semester GPA line
            if line_clean.lower().startswith('semester :'):
                print(f"[PARSER DEBUG] Found 'Semester :' line at {i}: {line[:100]}")
                # Extract GPA value
                # Pattern: ...GPA : ,,,,2.36,...
                gpa_match = re.search(r'GPA\s*:\s*,*\s*(\d+\.\d+)', line, re.I)
                if gpa_match:
                    semester_data['gpa'] = float(gpa_match.group(1))
                    print(f"[PARSER DEBUG]   Extracted GPA: {gpa_match.group(1)}")
                else:
                    print(f"[PARSER DEBUG]   WARNING: GPA not found in line")
                
                # Extract attempted credits (Acrs)
                acrs_match = re.search(r'Acrs\s*:\s*,*\s*(\d+\.\d+)', line, re.I)
                if acrs_match:
                    semester_data['credits_attempted'] = float(acrs_match.group(1))
                
                # Extract earned credits (Ecrs)
                ecrs_match = re.search(r'Ecrs\s*:\s*,*\s*(\d+\.\d+)', line, re.I)
                if ecrs_match:
                    semester_data['credits_earned'] = float(ecrs_match.group(1))
            
            # Parse Cumulative CGPA line
            elif line_clean.lower().startswith('cumulative :'):
                # Extract CGPA value
                cgpa_match = re.search(r'CGPA\s*:\s*,*\s*(\d+\.\d+)', line, re.I)
                if cgpa_match:
                    semester_data['cgpa'] = float(cgpa_match.group(1))
                    print(f"[PARSER DEBUG] Found 'Cumulative :' - CGPA: {cgpa_match.group(1)}")
        
        # Save last term data
        if current_term and semester_data:
            semester_gpas[current_term] = semester_data
            print(f"[PARSER DEBUG] Saved final term '{current_term}': {semester_data}")
        
        print(f"\n{'='*60}")
        print(f"[PARSER DEBUG] Extracting semester GPAs from CSV text")
        print(f"[PARSER DEBUG] Total lines in text: {len(lines)}")
        print(f"[PARSER DEBUG] Extracted {len(semester_gpas)} semester entries:")
        for term, data in semester_gpas.items():
            print(f"[PARSER DEBUG]   '{term}': GPA={data.get('gpa', 'N/A')}, CGPA={data.get('cgpa', 'N/A')}")
        
        if not semester_gpas:
            print(f"[PARSER DEBUG] WARNING: NO semester GPAs extracted! Check CSV format.")
            print(f"[PARSER DEBUG] First 10 lines of text:")
            for i, line in enumerate(lines[:10]):
                print(f"[PARSER DEBUG]   {i}: {line[:100]}")
        print(f"{'='*60}\n")
        
        return semester_gpas
    
    except Exception as e:
        print(f"[PARSER ERROR] Exception in _extract_semester_gpas_from_text: {e}")
        import traceback
        traceback.print_exc()
        return {}


# ---------- transfer helpers ----------
def _rows_from_transfer_tabular(df: pd.DataFrame) -> Optional[pd.DataFrame]:
    """Build rows from a tabular transfer section if present."""
    cols = df.columns.str.lower().tolist()
    has_transfer = any("xfer_" in c for c in df.columns) or any("transfer" in c for c in cols) or any("equivalent" in c for c in cols)
    if not has_transfer:
        return None

    # find possible columns
    src_code = df.filter(regex=r'^(xfer_src|transfer course|source course|from course)$', axis=1, case=False).pipe(lambda d: d.columns[0] if len(d.columns) else None)
    src_title= df.filter(regex=r'^(xfer_src_title|transfer title|source title)$', axis=1, case=False).pipe(lambda d: d.columns[0] if len(d.columns) else None)
    dst_code = df.filter(regex=r'^(xfer_dst|equivalent (aurak )?course|to course)$', axis=1, case=False).pipe(lambda d: d.columns[0] if len(d.columns) else None)
    dst_title= df.filter(regex=r'^(xfer_dst_title|equivalent title|aurak title)$', axis=1, case=False).pipe(lambda d: d.columns[0] if len(d.columns) else None)
    credits  = df.filter(regex=r'^(xfer_credits|credits accepted|accepted credits|transfer credits)$', axis=1, case=False).pipe(lambda d: d.columns[0] if len(d.columns) else None)
    gradecol = df.filter(regex=r'^(xfer_grade|transfer grade|grade)$', axis=1, case=False).pipe(lambda d: d.columns[0] if len(d.columns) else None)

    if not (dst_code or src_code):
        return None

    recs = []
    for _, row in df.iterrows():
        dst = str(row.get(dst_code, "") or "").strip()
        src = str(row.get(src_code, "") or "").strip()
        code = dst or src
        if not code:
            continue
        title = str(row.get(dst_title, "") or row.get(src_title, "") or "").strip()
        title = _clean_title(title)
        cr = row.get(credits, None)
        try:
            cr = float(cr) if cr not in (None, "") else None
        except Exception:
            cr = None
        g = str(row.get(gradecol, "") or "").strip().upper()
        if TRANSFER_GRADE_RX.match(g) or g == "":
            g = "T"  # normalize to T

        recs.append({
            "course_code": _clean_title(code),
            "course_title": title,
            "credits": cr,
            "quality_points": None,
            "grade": g,
            "status": _status_from_grade(g),     # completed
            "term": "Transfer Term",             # requested name
            "r_flag": False,
        })
    out = pd.DataFrame.from_records(recs) if recs else None
    return out

def _apply_transfer_overrides(df: pd.DataFrame, xfer_map: Dict[str, Dict[str, Any]]) -> pd.DataFrame:
    """
    If a row has a course_code present in xfer_map but lacks credits/grade,
    convert it into a transfer-completed row for 'Transfer Term'.
    """
    if df is None or df.empty or not xfer_map:
        return df

    df = df.copy()
    for i, r in df.iterrows():
        code = str(r.get("course_code") or "").strip()
        if not code or code not in xfer_map:
            continue

        has_grade = bool(str(r.get("grade") or "").strip())
        has_cred  = pd.notna(r.get("credits")) and str(r.get("credits")) != ""

        # only override if the parsed row is empty-ish (heading only / no numbers)
        if not has_grade or not has_cred:
            df.at[i, "credits"]        = xfer_map[code]["credits"]
            df.at[i, "quality_points"] = None
            df.at[i, "grade"]          = xfer_map[code]["grade"]  # 'T'
            df.at[i, "status"]         = _status_from_grade("T")  # completed
            df.at[i, "term"]           = "Transfer Term"
    return df


# ---------- public: rows only ----------
def load_transcript_csv(path_or_buf) -> pd.DataFrame:
    rows_df, _meta = load_transcript_csv_with_meta(path_or_buf)
    return rows_df


# ---------- public: rows + meta ----------
def load_transcript_csv_with_meta(path_or_buf) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    # 1) Try tabular
    df_tab = _try_read_tabular_with_seps(path_or_buf)
    text = _read_text(path_or_buf)
    meta = _extract_meta_from_text(text)
    
    # Extract semester GPAs
    semester_gpas = _extract_semester_gpas_from_text(text)
    meta['semester_gpas'] = semester_gpas

    # --- Collect transfer entries from free text anywhere in the file ---
    xfer_map: Dict[str, Dict[str, Any]] = {}
    for raw in (text.splitlines() if text else []):
        ln = raw.strip().strip('"').strip("'")
        if not ln or _is_noise_text(ln):
            continue
        ln = re.sub(r'[,;|\t]+', ' ', ln)  # normalize separators
        ln = re.sub(r'\s+', ' ', ln).strip()

        # arrow style (SRC -> DST 3.00 T)
        m_arrow = TRANSFER_ARROW_RX.search(ln)
        if m_arrow:
            dst_chunk = m_arrow.group('dst')
            cr = float(m_arrow.group('cr'))
            g  = (m_arrow.group('g') or 'T').upper()
            dm = INLINE_CODE_RX.match(dst_chunk)
            if dm:
                ddept, dnum = dm.groups()
                code = f"{ddept.upper()} {dnum.upper()}"
            else:
                code = _clean_title(dst_chunk)
            xfer_map[code] = {"credits": cr, "grade": "T"}
            continue

        # plain transfer row like: "EEEN 280 Electric Circuit Analysis I 3.00 T"
        m_plain = XFER_ROW_RX.match(ln)
        if m_plain:
            dept, num, _title, cred, grade = m_plain.groups()
            code = f"{dept.upper()} {num.upper()}"
            if grade.upper() in ("T", "TR"):
                xfer_map[code] = {"credits": float(cred), "grade": "T"}

    if df_tab is not None:
        df = df_tab.copy()

        # Remove obvious non-course rows; keep transfer headers for separate handling
        def is_noise_row(row: pd.Series) -> bool:
            tx = " ".join([str(x) for x in row.astype(str).tolist() if x and x == x]).strip()
            if TRANSFER_SECTION_RX.search(tx):
                return False
            return _is_noise_text(tx)
        noise_mask = df.apply(is_noise_row, axis=1).astype(bool)
        df = df[~noise_mask].copy()

        # Regular courses
        reg = _canonize_columns(df)

        # Extract transfer rows if there is a transfer-like table
        xfer_rows = _rows_from_transfer_tabular(reg)
        if xfer_rows is not None:
            # Drop columns used only for transfer interpretation from reg view
            is_xferish = reg.columns.str.contains(r'xfer_|transfer|equivalent', case=False, regex=True)
            if is_xferish.any():
                reg = reg.loc[:, ~is_xferish].copy()

        # Ensure core columns
        if "course_code" not in reg.columns:
            maybe_code = reg.columns[0]
            reg["course_code"] = reg[maybe_code]
        if "course_title" not in reg.columns:
            candidates = [c for c in reg.columns if c not in ("course_code","term")]
            reg["course_title"] = reg[candidates[0]] if candidates else ""

        # Clean text fields
        reg["course_code"]  = reg["course_code"].fillna("").astype(str).str.replace(r"\s+", " ", regex=True).str.strip()
        reg["course_title"] = reg["course_title"].fillna("").astype(str).str.replace(r"\s+", " ", regex=True).str.strip()
        reg["course_title"] = reg["course_title"].apply(_clean_title)

        # Numerics/grade
        reg["credits"] = pd.to_numeric(reg["credits"], errors="coerce") if "credits" in reg.columns else None
        reg["quality_points"] = pd.to_numeric(reg["quality_points"], errors="coerce") if "quality_points" in reg.columns else None
        if "grade" not in reg.columns:
            reg["grade"] = None
        reg["grade"] = reg["grade"].fillna("").astype(str).str.strip()
        if "r_flag" not in reg.columns:
            reg["r_flag"] = False
        else:
            reg["r_flag"] = reg["r_flag"].astype(str).str.upper().eq("R")
        if "term" not in reg.columns:
            reg["term"] = ""

        keep = (reg["course_code"].str.len() > 0) | (reg["course_title"].str.len() > 0)
        reg = reg[keep].copy()
        reg["status"] = reg["grade"].apply(_status_from_grade)

        out_cols = ["course_code","course_title","credits","quality_points","grade","status","term","r_flag"]
        for c in out_cols:
            if c not in reg.columns:
                reg[c] = None
        reg = reg[out_cols].reset_index(drop=True)

        # Union with transfer rows (kept separate, no merging)
        if xfer_rows is not None and not xfer_rows.empty:
            all_rows = pd.concat([reg, xfer_rows[out_cols]], ignore_index=True)
        else:
            all_rows = reg

        # >>> APPLY transfer overrides discovered in free text (fixes EEEN 280/281 headings)
        all_rows = _apply_transfer_overrides(all_rows, xfer_map)

        return all_rows.reset_index(drop=True), meta

    # 2) Raw-line mode (no reliable delimiter): space-normalized text scan
    raw_lines = [ln.rstrip("\r\n") for ln in text.splitlines()]
    norm_lines: List[str] = []
    for ln in raw_lines:
        if not ln or _is_noise_text(ln):
            continue
        ln = ln.strip().strip('"').strip("'")
        ln = re.sub(r'[,;|\t]+', ' ', ln)     # turn CSV/TSV into space-delimited
        ln = re.sub(r'\s+', ' ', ln).strip()
        norm_lines.append(ln)

    rows = []
    current_term = ""
    in_transfer = False

    for line in norm_lines:
        if TRANSFER_SECTION_RX.match(line):
            in_transfer = True
            current_term = "Transfer Term"     # requested name
            continue

        tm = TERM_RX.search(line)
        if tm:
            in_transfer = False
            current_term = f"{tm.group(1).title()} {tm.group(2)}"
            only_term = re.fullmatch(r'\s*' + TERM_RX.pattern + r'\s*', line, flags=re.I)
            if only_term:
                continue

        if in_transfer:
            m = TRANSFER_ARROW_RX.search(line)
            if m:
                dst_chunk = m.group('dst')
                cr = float(m.group('cr'))
                g  = m.group('g').upper() if m.group('g') else "T"
                dm = INLINE_CODE_RX.match(dst_chunk)
                if dm:
                    ddept, dnum = dm.groups()
                    dcode = f"{ddept.upper()} {dnum.upper()}"
                    dtitle = _clean_title(dst_chunk[dm.end():].strip())
                else:
                    dcode = _clean_title(dst_chunk)
                    dtitle = ""
                rows.append({
                    "course_code": dcode,
                    "course_title": dtitle,
                    "credits": cr,
                    "quality_points": None,
                    "grade": g,
                    "status": _status_from_grade(g),  # completed
                    "term": "Transfer Term",
                    "r_flag": False,
                })
                continue
            # If not matched, ignore; free-text collector already built xfer_map
        else:
            # regular full line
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

            # heading-only (no numbers)
            hm = INLINE_CODE_RX.match(line)
            if hm:
                dept, num = hm.groups()
                code = f"{dept.upper()} {num.upper()}"
                title = _clean_title(line[hm.end():].strip())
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

    if not rows:
        empty = pd.DataFrame(columns=["course_code","course_title","credits","quality_points","grade","status","term","r_flag"])
        return empty, meta

    df = pd.DataFrame(rows)

    # Coalesce duplicates within same (code, term) only. Transfer rows remain separate by term.
    df = df.sort_values(["course_code","term"]).reset_index(drop=True)

    def _coalesce(group: pd.DataFrame) -> pd.Series:
        base = group.iloc[0].copy()
        for _, r in group.iloc[1:].iterrows():
            if base["term"] != r["term"]:
                continue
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

    # >>> APPLY transfer overrides discovered in free text (fixes EEEN 280/281 headings)
    df = _apply_transfer_overrides(df, xfer_map)

    out_cols = ["course_code","course_title","credits","quality_points","grade","status","term","r_flag"]
    for c in out_cols:
        if c not in df.columns:
            df[c] = None
    return df[out_cols], meta
