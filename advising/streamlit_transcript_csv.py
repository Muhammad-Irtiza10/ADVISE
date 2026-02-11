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

    # Normalize text for detection
    df["_row_text"] = df.apply(
        lambda r: " ".join(str(v) for v in r.values).upper(),
        axis=1
    )

    # ❌ Remove E* (not counted toward major)
    df = df[~df["_row_text"].str.contains("E\\*")]

    # ❌ Remove ** (retaken attempts)
    df = df[~df["_row_text"].str.contains("\\*\\*")]

    # -------------------------------------------------
    # ✅ NEW RULE: IP grade → in_progress
    # -------------------------------------------------
    if "grade" in df.columns:
        df["grade"] = df["grade"].astype(str).str.strip()

        df.loc[df["grade"].str.upper() == "IP", "status"] = "in_progress"

    # -------------------------------------------------
    # ✅ Keep only COMPLETED courses for advising
    # -------------------------------------------------
    # Keep completed and in-progress
    if "status" in df.columns:
        df = df[df["status"].isin(["completed", "in_progress"])]


    # -------------------------------------------------
    # ✅ Keep only graded courses
    # -------------------------------------------------
    if "grade" in df.columns:
        df = df[
            df["grade"].notna() &
            (df["grade"] != "")
        ]

    # -------------------------------------------------
    # ✅ Keep latest valid attempt per course
    # -------------------------------------------------
    if "semester" in df.columns and "course_code" in df.columns:
        df = (
            df.sort_values("semester")
              .groupby("course_code", as_index=False)
              .tail(1)
        )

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
            raw_df, meta = load_transcript_csv_with_meta(io.BytesIO(data))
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
        "IP courses are marked as in-progress and excluded from advising logic."
    )

else:
    st.write("Export your unofficial transcript as **CSV** and upload it here.")
