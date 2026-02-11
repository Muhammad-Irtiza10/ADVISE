# advising/services/parsing_v4.py
import re
from typing import List, Dict, Any, Optional, Tuple
import pdfplumber

# ---------- Regex & constants ----------
TERM_RX  = re.compile(r'^(Fall|Spring|Summer)\s20\d{2}(?:\sSession)?$', re.I)

# CHANGE: accept integers OR decimals (e.g., "0" as well as "0.00")
# This fixes Internship rows like "3.00 0 S" where qpts is a plain 0.
NUM_RX   = re.compile(r'^\d+(?:\.\d{1,2})?$')

GRD_RX   = re.compile(r'^(?:[ABCDF][+-]?|S|W|IP)$', re.I)    # A, B+, C-, S, W, IP
SEM_LINE = re.compile(r'^Semester\s*:', re.I)
CUM_LINE = re.compile(r'^Cumulative\s*:', re.I)

# CHANGE: explicit end-marker to ignore
END_MARK_RX = re.compile(r'\*{3}\s*END OF TRANSCRIPT\s*\*{3}', re.I)

# Tokens that must never leak into titles/rows
TAIL_TOKENS = {
    "Acrs","Ecrs","Qpts","GPA","CGPA","Acrs:","Ecrs:","Qpts:","GPA:","CGPA:"
}

# Legend / footnote starters to skip (entire line)
LEGEND_STARTERS = {"**", "R*", "♦", "E*", "#"}

# Header labels
LABELS = [
    "Student ID", "Name", "Student Level", "Level", "Program", "Major",
    "Academic Standing", "High School Country", "Nationality"
]
TRAILING_KEYS = {"High School Country", "Nationality"}

# Admin phrases / tail words cleaner
REGONLINE_RX  = re.compile(r'(Registered\s+Online|Transfer\s+Section\s+Online)', re.I)
TAIL_WORDS_RE = re.compile(r'^(Acrs|Ecrs|Qpts|GPA|CGPA|Semester|Cumulative)(:)?$', re.I)

# Course code patterns
DEPT_RX = re.compile(r'^[A-Z]{2,5}$')
NUMC_RX = re.compile(r'^\d{3}[A-Z]?$')  # 101, 462, 113A


# ---------- Small helpers ----------
def _clean(s: str) -> str:
    return " ".join(s.split())

def _dedupe_echoes(s: str) -> str:
    parts = s.split()
    out = []
    for i, t in enumerate(parts):
        if i > 0 and t == parts[i-1]:
            continue
        out.append(t)
    return " ".join(out)

# CHANGE: default y_tol looser so numbers/grade stick to the right line
def words_to_lines(words, y_tol: float = 1.0):  # was 0.6
    """Group words into visual lines, sorted left-to-right. Looser y_tol reduces accidental splits."""
    lines: List[List[dict]] = []
    for w in sorted(words, key=lambda x: (round(x["top"], 1), x["x0"])):
        if not lines or abs(lines[-1][0]["top"] - w["top"]) > y_tol:
            lines.append([w])
        else:
            lines[-1].append(w)
    for L in lines:
        L.sort(key=lambda x: x["x0"])
    return lines

def _status_from_grade(g: Optional[str]) -> str:
    if not g:
        return "in_progress"
    g = g.upper()
    if g == "S": return "completed"    # internship / pass
    if g == "W": return "withdrawn"
    if g == "F": return "failed"
    if re.match(r'^[ABCDF][+-]?$', g): return "completed" if g != "F" else "failed"
    return "in_progress"

def _strip_admin_phrases(s: str) -> str:
    s = REGONLINE_RX.sub('', s)
    return _clean(s)

def _trim_title_tokens(tokens: List[str]) -> str:
    if not tokens:
        return ""
    cut = None
    for i, tok in enumerate(tokens):
        if TAIL_WORDS_RE.match(tok):
            cut = i
            break
    if cut is not None:
        tokens = tokens[:cut]

    def is_junk_tail(t: str) -> bool:
        if NUM_RX.match(t): return True        # numbers like 3.00, 12.00, or 0
        if re.match(r'^\d+$', t): return True  # plain integers (redundant but safe)
        if t.endswith(':'): return True
        if t.lower() in {"registered","online","transfer","section","admitted","session"}:
            return True
        return False

    while tokens and is_junk_tail(tokens[-1]):
        tokens.pop()

    return _clean(" ".join(tokens))

# CHANGE: drop dangling single-letter crumbs (e.g., "i", "f", "o", "n", "U") from ends of titles.
def _drop_dangling_letters(title: str) -> str:
    toks = title.split()
    while toks and len(toks[0]) == 1:
        toks.pop(0)
    while toks and len(toks[-1]) == 1:
        toks.pop()
    return _clean(" ".join(toks))


# ---------- Meta extraction ----------
def _extract_meta(pages) -> Dict[str, str]:
    meta: Dict[str, str] = {}
    for page in pages:
        W, H = float(page.width), float(page.height)
        bbox = (0, 0, W * 0.65, H * 0.40)  # taller box to include "Level Senior Standing"
        try:
            view = page.within_bbox(bbox)
            words = view.extract_words(
                x_tolerance=1.0, y_tolerance=1.0,
                keep_blank_chars=False, use_text_flow=False
            )
        except Exception:
            words = page.extract_words(
                x_tolerance=1.0, y_tolerance=1.0,
                keep_blank_chars=False, use_text_flow=False
            )
            words = [w for w in words
                     if w.get("x0", 0) >= bbox[0] and w.get("x1", 0) <= bbox[2]
                     and w.get("top", 0) >= bbox[1] and w.get("bottom", 0) <= bbox[3]]

        if not words:
            continue

        lines = words_to_lines(words, y_tol=1.0)  # CHANGE
        for line in lines:
            texts = [w["text"] for w in line]
            joined = " ".join(texts)
            if not any(lbl in joined for lbl in LABELS):
                continue

            spans: List[Tuple[int, int, str]] = []
            i = 0
            while i < len(texts):
                hit = None
                for lbl in sorted(LABELS, key=len, reverse=True):
                    parts = lbl.split()
                    if texts[i:i + len(parts)] == parts:
                        hit = (i, i + len(parts), lbl)
                        break
                if hit:
                    spans.append(hit)
                    i = hit[1]
                else:
                    i += 1

            for si, (s, e, lbl) in enumerate(spans):
                next_s = spans[si + 1][0] if si + 1 < len(spans) else len(texts)
                val = _clean(" ".join(texts[e:next_s]))
                for tk in TRAILING_KEYS:
                    if val.endswith(tk):
                        val = val[:-len(tk)].strip()
                val = _dedupe_echoes(val)

                if lbl == "Student ID":
                    m = re.search(r"\b(\d{6,})\b", val)
                    if m: meta["student_id"] = m.group(1)
                elif lbl == "Program":
                    meta["program"] = val
                elif lbl == "Major":
                    meta["major_raw"] = val
                elif lbl == "Name":
                    toks = val.split()
                    cut = len(toks)
                    for j, tok in enumerate(toks):
                        if tok in {"Student", "Level"}:
                            cut = j; break
                    meta["name"] = _dedupe_echoes(" ".join(toks[:cut]).strip())
                elif lbl == "Academic Standing":
                    meta["level_standing"] = val
                elif lbl == "Student Level" and "level_standing" not in meta:
                    meta["level_standing"] = val
                elif lbl == "Level" and "level_standing" not in meta:
                    parts = val.split()
                    if len(parts) >= 2 and parts[0].lower().startswith("senior") and parts[1].lower().startswith("standing"):
                        meta["level_standing"] = "Senior Standing"
                    else:
                        meta["level_standing"] = _clean(val)

        if {"student_id","name"}.issubset(meta.keys()):
            break

    if meta.get("level_standing","").startswith("Senio"):
        meta["level_standing"] = "Senior Standing"
    for k in list(meta.keys()):
        meta[k] = _clean(meta[k])
    return meta


# ---------- Column splitter (gap-aware) ----------
def _extract_words_by_columns(page):
    W, H = float(page.width), float(page.height)
    try:
        words_all = page.extract_words(
            x_tolerance=1.0, y_tolerance=1.0,
            keep_blank_chars=False, use_text_flow=False
        )
    except Exception:
        words_all = []
    if not words_all:
        return ([], [])

    xs = sorted(w["x0"] for w in words_all if "x0" in w)
    if len(xs) < 8:
        return (words_all, [])  # single column fallback

    best_gap = (W * 0.5, 0.0)
    for i in range(1, len(xs)):
        gap = xs[i] - xs[i - 1]
        mid = 0.5 * (xs[i] + xs[i - 1])
        if (W * 0.35) < mid < (W * 0.65) and gap > best_gap[1]:
            best_gap = (mid, gap)

    split_x, gap_sz = best_gap
    gutter = max(10.0, gap_sz * 0.25)

    left_box  = (0.0, 0.0, max(0.0, split_x - gutter), H)
    right_box = (min(W, split_x + gutter), 0.0, W, H)

    def grab(box):
        x0, y0, x1, y1 = box
        try:
            view = page.within_bbox(box)
            ws = view.extract_words(
                x_tolerance=1.0, y_tolerance=1.0,
                keep_blank_chars=False, use_text_flow=False
            )
        except Exception:
            ws = page.extract_words(
                x_tolerance=1.0, y_tolerance=1.0,
                keep_blank_chars=False, use_text_flow=False
            )
            ws = [w for w in ws
                  if w.get("x0", 0) >= x0 and w.get("x1", 0) <= x1
                  and w.get("top", 0) >= y0 and w.get("bottom", 0) <= y1]
        return ws

    return (grab(left_box), grab(right_box))


# ---------- Multi-course line splitters ----------
def _count_course_starts(texts: List[str]) -> List[int]:
    idxs = []
    i = 0
    while i < len(texts) - 1:
        if DEPT_RX.match(texts[i]) and NUMC_RX.match(texts[i+1]):
            idxs.append(i)
            i += 2
        else:
            i += 1
    return idxs

# CHANGE: numeric-aware multi-course split (kept, safer gating by numeric count)
def _split_multi_course_line(words_line: List[dict]) -> List[List[dict]]:
    """
    Split only if we detect TWO distinct course codes *and*
    at least 4 numeric tokens on the line (rough proxy: 2 per course).
    """
    texts = [w["text"] for w in words_line]
    starts = _count_course_starts(texts)
    if len(starts) <= 1:
        return [words_line]
    if sum(1 for t in texts if NUM_RX.match(t)) < 4:
        return [words_line]
    cut = starts[1]
    return [words_line[:cut], words_line[cut:]]

# CHANGE: NEW — heading-only multi-course split.
# If a line has multiple course headings but fewer than 2 numbers, split into pure headings.
def _split_multi_heading_line(words_line: List[dict]) -> List[List[dict]]:
    texts = [w["text"] for w in words_line]
    starts = _count_course_starts(texts)
    if len(starts) <= 1:
        return [words_line]
    # only apply when it's *heading-like* (no sufficient numbers on the line)
    if sum(1 for t in texts if NUM_RX.match(t)) >= 2:
        return [words_line]

    # split at all starts
    chunks: List[List[dict]] = []
    starts = starts + [len(texts)]
    for a, b in zip(starts[:-1], starts[1:]):
        # map token slice back to word dicts by position
        sl = words_line[a:b]
        if sl:
            chunks.append(sl)
    return chunks


# ---------- Continuation & heading detectors ----------
def _is_continuation_line(words_line) -> bool:
    texts = [w["text"] for w in words_line]
    joined = " ".join(texts)

    if END_MARK_RX.search(joined):  # CHANGE: drop "*** END OF TRANSCRIPT ***"
        return False
    if SEM_LINE.match(joined) or CUM_LINE.match(joined) or joined.startswith("**  Indicates"):
        return False
    if texts and (texts[0] in LEGEND_STARTERS):
        return False
    if sum(1 for t in texts if NUM_RX.match(t)) >= 2:
        return False
    if any(t in {"Semester", "Cumulative", "Academic"} for t in texts):
        return False
    if any(t.rstrip(":") in TAIL_TOKENS for t in texts):
        return False
    return any(any(c.isalpha() for c in t) for t in texts)

def _looks_like_course_heading(words_line) -> Optional[Dict[str, str]]:
    texts = [w["text"] for w in words_line]
    if len(texts) < 2:
        return None
    if END_MARK_RX.search(" ".join(texts)):  # CHANGE: ignore end marker lines
        return None
    if DEPT_RX.match(texts[0]) and NUMC_RX.match(texts[1]):
        code = f"{texts[0]} {texts[1]}"
        raw_title = _clean(" ".join(texts[2:]))
        raw_title = _strip_admin_phrases(raw_title)
        title = _trim_title_tokens(raw_title.split())
        title = _drop_dangling_letters(title)  # CHANGE
        if any(c.isalpha() for c in title):
            return {"code": code, "title": title}
    return None


# ---------- Course line parser ----------
def _segment_course_line(words_line):
    """
    Parse one visual line into a course row dict or return None.
    Handles numeric columns, grade, trailing 'R', and trims summary tails.
    """
    texts_x = [(w["text"], w["x0"]) for w in words_line]
    texts   = [t for t, _ in texts_x]

    joined = " ".join(texts)
    if END_MARK_RX.search(joined):  # CHANGE: ignore "*** END OF TRANSCRIPT ***"
        return None
    if texts and (texts[0] in LEGEND_STARTERS or joined.startswith("**  Indicates")):
        return None

    # Trim trailing summary/tail parts that share the same line
    cut = None
    for i, t in enumerate(texts):
        if t in {"Semester", "Cumulative", "Academic"} or t.rstrip(":") in TAIL_TOKENS:
            cut = i; break
    if cut is not None:
        texts, texts_x = texts[:cut], texts_x[:cut]
    if not texts:
        return None

    # Need at least two numeric tokens for a full data row
    nums = [(i, float(texts[i]), x) for i, (t, x) in enumerate(texts_x) if NUM_RX.match(t)]
    if len(nums) < 2:
        return None

    nums.sort(key=lambda t: t[2])
    last_two = nums[-2:]
    x_left_num  = min(last_two[0][2], last_two[1][2])
    x_right_num = max(last_two[0][2], last_two[1][2])

    # Grade to the right of the rightmost number
    grade_tok = None
    max_dx = 200.0  # CHANGE: widen window for far-right grade cells
    for i in range(len(texts) - 1, -1, -1):
        t, x = texts[i], texts_x[i][1]
        if x > x_right_num and (x - x_right_num) <= max_dx and GRD_RX.match(t):
            grade_tok = t
            break
    # Fallback: if none found but exactly one grade token exists anywhere to the right half, use it
    if grade_tok is None:
        candidates = [(t, x) for (t, x) in texts_x if GRD_RX.match(t) and x >= x_left_num]
        if len(candidates) == 1:
            grade_tok = candidates[0][0]

    # Left chunk (course code + title)
    left_tokens = [t for t, x in texts_x if x < x_left_num - 4]
    code = ""
    title = _clean(" ".join(left_tokens))
    if len(left_tokens) >= 2 and DEPT_RX.match(left_tokens[0]) and NUMC_RX.match(left_tokens[1]):
        code = f"{left_tokens[0]} {left_tokens[1]}"
        title = _clean(" ".join(left_tokens[2:]))

    # Credits vs Quality Points (credits usually smaller)
    cred_val, qpts_val = sorted([last_two[0][1], last_two[1][1]])

    # Relaxed sanity so valid rows aren't dropped
    if not (0.0 <= cred_val <= 8.0) or not (0.0 <= qpts_val <= 30.0):
        return None

    # Detect trailing R column (retake flag)
    r_flag = False
    if grade_tok is not None:
        try:
            gi = [i for i, (t, _) in enumerate(texts_x) if t == grade_tok][-1]
        except IndexError:
            gi = None
        if gi is not None:
            for t, x in texts_x[gi + 1:]:
                if t == "R" and (x - x_right_num) <= 120.0:
                    r_flag = True
                    break

    # Final title cleaning
    title = _strip_admin_phrases(title)
    title = _trim_title_tokens(title.split())
    title = _drop_dangling_letters(title)  # CHANGE

    status = _status_from_grade(grade_tok) if grade_tok else "in_progress"
    return {
        "code":  code,
        "title": title,
        "cred":  cred_val,
        "qpts":  qpts_val,
        "grade": grade_tok,
        "status": status,
        "r_flag": r_flag,
    }


# ---------- Public API ----------
def run_transcript_parse_v4(path: str) -> Dict[str, Any]:
    with pdfplumber.open(path) as pdf:
        meta = _extract_meta(pdf.pages)

        rows: List[Dict[str, Any]] = []
        current_term = ""

        for page in pdf.pages:
            left_words, right_words = _extract_words_by_columns(page)

            for col_words in (left_words, right_words):
                if not col_words:
                    continue

                # CHANGE: use y_tol=1.0 to keep numeric columns together with their titles.
                col_lines = words_to_lines(col_words, y_tol=1.0)
                pending_row: Optional[Dict[str, Any]] = None

                for raw_line in col_lines:
                    # CHANGE: drop explicit "*** END OF TRANSCRIPT ***" lines early
                    if END_MARK_RX.search(" ".join(w["text"] for w in raw_line)):
                        continue

                    # CHANGE: first split on numeric-aware multi-course
                    numeric_chunks = _split_multi_course_line(raw_line)

                    # CHANGE: then for each numeric chunk, further split pure heading lines
                    for chunk in numeric_chunks:
                        for line in _split_multi_heading_line(chunk):
                            text = _clean(" ".join(w["text"] for w in line))
                            if END_MARK_RX.search(text):  # safety
                                continue

                            # Term headings
                            m_term = re.match(r'^(Fall|Spring|Summer)\s(20\d{2})', text, re.I)
                            if m_term:
                                if pending_row:
                                    rows.append(pending_row); pending_row = None
                                current_term = f"{m_term.group(1)} {m_term.group(2)}"
                                continue

                            # Try full data row
                            seg = _segment_course_line(line)
                            if seg:
                                # merge into an open heading-only row for the SAME course
                                if pending_row and pending_row.get("credits") is None:
                                    same_code = (pending_row.get("course_code") and pending_row["course_code"] == seg.get("code"))
                                    code_missing_but_similar_title = (
                                        not seg.get("code") and pending_row.get("course_title","")[:10] in _clean(seg.get("title",""))[:30]
                                    )
                                    if same_code or code_missing_but_similar_title:
                                        pending_row["credits"]        = seg["cred"]
                                        pending_row["quality_points"] = seg["qpts"]
                                        pending_row["grade"]          = seg["grade"]
                                        pending_row["status"]         = seg["status"]
                                        pending_row["r_flag"]         = seg.get("r_flag", False)
                                        continue

                                # Otherwise flush the old pending row and start a new one
                                if pending_row:
                                    rows.append(pending_row)
                                pending_row = {
                                    "course_code":    seg["code"],
                                    "course_title":   _clean(seg["title"]),
                                    "credits":        seg["cred"],
                                    "quality_points": seg["qpts"],
                                    "grade":          seg["grade"],
                                    "status":         seg["status"],
                                    "term":           current_term,
                                    "r_flag":         seg.get("r_flag", False),
                                }
                                continue

                            # Heading-only (no numbers) → create/update pending row
                            head = _looks_like_course_heading(line)
                            if head:
                                # if the pending row is for a different course, flush it
                                if pending_row and pending_row.get("course_code") != head["code"]:
                                    rows.append(pending_row)
                                    pending_row = None
                                pending_row = {
                                    "course_code":    head["code"],
                                    "course_title":   _drop_dangling_letters(
                                        _trim_title_tokens(_strip_admin_phrases(head["title"]).split())
                                    ),
                                    "credits":        None,
                                    "quality_points": None,
                                    "grade":          None,
                                    "status":         "in_progress",
                                    "term":           current_term,
                                    "r_flag":         False,
                                }
                                continue

                            # Continuation line (wrapped title) → append ONLY if row is heading-only
                            if pending_row and pending_row.get("credits") is None and _is_continuation_line(line):
                                cont_text = _clean(" ".join(w["text"] for w in line))
                                cont_text = _strip_admin_phrases(cont_text)
                                # hard cut at any tail/summary word
                                for key in list(TAIL_TOKENS) + ["Semester", "Cumulative", "Academic"]:
                                    if key in cont_text:
                                        cont_text = cont_text.split(key, 1)[0].strip()
                                cont_text = _trim_title_tokens(cont_text.split())
                                cont_text = _drop_dangling_letters(cont_text)
                                if cont_text:
                                    pending_row["course_title"] = _clean(
                                        f'{pending_row["course_title"]} {cont_text}'
                                    )
                                continue
                            # else: ignore noise

                if pending_row:
                    rows.append(pending_row)
                    pending_row = None

    # Final tidy
    for r in rows:
        if r.get("grade", "") == "":
            r["grade"] = None
        r["course_title"] = _clean(r.get("course_title", ""))

    return {"meta": meta, "rows": rows, "ocr_used": False}
