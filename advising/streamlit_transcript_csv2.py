import io
import json
import hashlib
import pandas as pd
import streamlit as st
from advising.services.parse_csv_transcript import load_transcript_csv_with_meta

# -------------------------------------------------
# Page setup
# -------------------------------------------------
st.set_page_config(page_title="Transcript CSV Parser", layout="wide")
st.title("Unofficial Transcript – CSV Parser")

# -------------------------------------------------
# Helpers
# -------------------------------------------------
def _digest_bytes(b: bytes) -> str:
    return hashlib.sha256(b).hexdigest()

def _reset_per_upload_state():
    for k in ("df", "meta", "json_obj"):
        if k in st.session_state:
            del st.session_state[k]

# -------------------------------------------------
# ✅ Transcript Cleaning Logic (UPDATED)
# -------------------------------------------------
def clean_transcript_df(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    df.reset_index(drop=True, inplace=True)

    # Normalize text for detection
    df["_row_text"] = df.apply(
        lambda r: " ".join(str(v) for v in r.values).upper(),
        axis=1
    )

    # ❌ Remove E* (not counted toward major)
    df = df[~df["_row_text"].str.contains("E\\*", na=False)]

    # ❌ Remove ** (retaken attempts)
    df = df[~df["_row_text"].str.contains("\\*\\*", na=False)]

    # -------------------------------------------------
    # ✅ Normalize grade column and remove invalid grades
    # -------------------------------------------------
    if "grade" in df.columns:
        # Normalize grades to uppercase and clean
        df["grade"] = df["grade"].astype(str).str.strip().str.upper()
        
        # Replace NAN and NONE strings with empty string
        df.loc[df["grade"] == "NAN", "grade"] = ""
        df.loc[df["grade"] == "NONE", "grade"] = ""
        
        # ❌ Remove NP (No Pass) and W (Withdrawn) grades
        invalid_grades = ["NP", "W"]
        df = df[~df["grade"].isin(invalid_grades)]
        
        # Reset index after filtering
        df.reset_index(drop=True, inplace=True)

    # -------------------------------------------------
    # ✅ Mark IP grade courses as in_progress
    # -------------------------------------------------
    if "grade" in df.columns:
        mask = df["grade"].str.upper() == "IP"
        df.loc[mask, "status"] = "in_progress"
        
        # Also mark S (Satisfactory) grades as completed
        mask_s = df["grade"].str.upper() == "S"
        df.loc[mask_s, "status"] = "completed"

    # -------------------------------------------------
    # ✅ Keep only valid courses
    # -------------------------------------------------
    if "grade" in df.columns and "status" in df.columns:
        # Valid courses are:
        # 1. Completed courses with valid grades (A, B, C, D, F, S, P, etc.)
        # 2. In-progress courses with IP grade or empty grade (Registered Online)
        # BUT never NP or W grades
        
        mask_valid = (
            # Has a valid grade and completed status (not NP, not W)
            ((df["status"] == "completed") & 
             (df["grade"].str.strip() != "") & 
             (~df["grade"].isin(["NP", "W"]))) |
            # OR is in_progress with IP or empty grade (not NP, not W)
            ((df["status"] == "in_progress") & 
             (~df["grade"].isin(["NP", "W"])))
        )
        df = df[mask_valid]

    # -------------------------------------------------
    # ✅ Keep latest valid attempt per course
    # -------------------------------------------------
    if "semester" in df.columns and "course_code" in df.columns:
        df = (
            df.sort_values("semester")
              .groupby("course_code", as_index=False)
              .tail(1)
        )

    # -------------------------------------------------
    # ✅ ABSOLUTE FINAL CLEANUP: Remove NP/W grades (bulletproof)
    # -------------------------------------------------
    if "grade" in df.columns:
        # Normalize and clean thoroughly
        df["grade"] = df["grade"].astype(str).str.strip().str.upper()
        
        # Remove any row where grade is exactly NP or W (bulletproof approach)
        # Using multiple methods to catch all cases
        df = df[~((df["grade"] == "NP") | (df["grade"] == "W"))]
        df = df[~df["grade"].str.match("^NP$", na=False)]
        df = df[~df["grade"].str.match("^W$", na=False)]
        
        df.reset_index(drop=True, inplace=True)

    df.drop(columns=["_row_text"], inplace=True)
    df.reset_index(drop=True, inplace=True)

    return df

# -------------------------------------------------
# Sidebar: clear upload
# -------------------------------------------------
with st.sidebar:
    if st.button("Clear previous upload"):
        _reset_per_upload_state()
        st.session_state.pop("last_upload_digest", None)
        st.rerun()

# -------------------------------------------------
# File uploader
# -------------------------------------------------
uploaded = st.file_uploader(
    "Upload transcript CSV (one at a time)",
    type=["csv"],
    accept_multiple_files=False,
    key="csv_uploader",
)

# -------------------------------------------------
# Main logic
# -------------------------------------------------
if uploaded:
    data = uploaded.getvalue()
    digest = _digest_bytes(data)

    if st.session_state.get("last_upload_digest") != digest:
        _reset_per_upload_state()
        st.session_state["last_upload_digest"] = digest

    if "df" not in st.session_state or "meta" not in st.session_state:
        with st.spinner("Parsing & applying academic rules…"):
            # PRE-PROCESS: Handle Dropped and Registered Online BEFORE the parser
            raw_csv = pd.read_csv(io.BytesIO(data), header=None, dtype=str)
            
            # Find and mark rows to drop
            rows_to_drop = []
            for i in range(len(raw_csv)):
                # Check all columns for "Dropped" or "Registered Online"
                row_text = " ".join(str(v) for v in raw_csv.iloc[i].values if pd.notna(v)).strip()
                
                if row_text.upper() == "DROPPED":
                    # Mark this annotation row and the previous course row for deletion
                    rows_to_drop.append(i)
                    if i > 0:
                        rows_to_drop.append(i - 1)
                elif row_text.upper() in ["REGISTERED ONLINE", "REGISTERED"]:
                    # Only mark the annotation row for deletion (keep the course)
                    rows_to_drop.append(i)
            
            # Remove the marked rows
            if rows_to_drop:
                raw_csv = raw_csv.drop(rows_to_drop).reset_index(drop=True)
            
            # Convert back to CSV bytes
            csv_buffer = io.BytesIO()
            raw_csv.to_csv(csv_buffer, index=False, header=False)
            csv_buffer.seek(0)
            
            # Now parse with the cleaned CSV
            raw_df, meta = load_transcript_csv_with_meta(csv_buffer)
            clean_df = clean_transcript_df(raw_df)

        st.session_state["df"] = clean_df
        st.session_state["meta"] = meta
        st.session_state["json_obj"] = {
            "meta": meta or {},
            "rows": clean_df.to_dict(orient="records"),
            "source": "csv",
            "rules_applied": [
                "Removed E* courses",
                "Removed ** retaken attempts",
                "Removed Dropped courses",
                "Removed NP (No Pass) grades",
                "Removed W (Withdrawn) grades",
                "Registered Online courses marked as in_progress",
                "IP grades marked as in_progress",
                "Only completed & graded courses retained",
                "Latest valid attempt per course"
            ],
        }

    df = st.session_state["df"]
    meta = st.session_state["meta"]
    json_obj = st.session_state["json_obj"]

    if df.empty:
        st.error("No valid courses remain after applying academic rules.")
        st.stop()

    # -------------------------------------------------
    # Sidebar: Student Meta
    # -------------------------------------------------
    st.sidebar.header("Student Meta")
    order = [
        ("name", "Name"),
        ("school", "School"),
        ("program", "Program"),
        ("admitted", "Admitted"),
        ("level_standing", "Student Level"),
        ("nationality", "Nationality"),
        ("student_id", "Student ID"),
    ]

    shown = False
    for key, label in order:
        if meta.get(key):
            st.sidebar.write(f"**{label}**\n\n{meta[key]}")
            shown = True

    if not shown:
        st.sidebar.info("No meta detected in this CSV export.")

    # -------------------------------------------------
    # Output
    # -------------------------------------------------
    st.subheader("✅ Cleaned Transcript (Academic Rules Applied)")
    st.dataframe(df, use_container_width=True)

    col1, col2 = st.columns(2)
    with col1:
        st.download_button(
            "Download Clean JSON",
            data=json.dumps(json_obj, ensure_ascii=False, indent=2),
            file_name="transcript_cleaned.json",
            mime="application/json",
        )
    with col2:
        st.download_button(
            "Download Clean CSV",
            data=df.to_csv(index=False).encode("utf-8"),
            file_name="transcript_cleaned.csv",
            mime="text/csv",
        )

    st.caption(
        "Dropped courses and NP/W grades are automatically excluded. Registered Online and IP courses are marked as in-progress."
    )

else:
    st.write("Export your unofficial transcript as **CSV** and upload it here.")
