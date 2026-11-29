from __future__ import annotations

import json
import sqlite3
import ssl
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Iterator, List, Optional, Sequence

try:
    import pg8000.dbapi as pg8000_dbapi
except ImportError:  # pragma: no cover - optional when using SQLite locally
    pg8000_dbapi = None

try:
    import psycopg
    from psycopg.rows import dict_row
except ImportError:  # pragma: no cover - optional alternative PostgreSQL driver
    psycopg = None
    dict_row = None

from api.config import Settings
from api.rag import RagChunk, chunk_pages, chunk_plain_text, extract_pdf_pages
from api.security import hash_password, validate_safe_url, verify_password


VERIFIED_INITIAL_PROFILE: Dict[str, Any] = {
    "nameAr": "الدكتور عبدالرحمن موسى كودي",
    "nameEn": "Dr. Abdulrahman Musa Kudi",
    "mottoAr": "المعرفة طريق الفهم والحوار",
    "mottoEn": "Knowledge is the Path to Understanding and Dialogue",
    "specializationAr": "مقارنة الأديان وحوار الحضارات من المنظور الإسلامي",
    "specializationEn": "Comparative Religion and Dialogue of Civilizations from an Islamic Perspective",
    "shortBioAr": (
        "متخصص في مقارنة الأديان وحوار الحضارات من المنظور الإسلامي، إمام مسجد في نيوزيلندا، "
        "يدرّس في بعض الجامعات السودانية، ويقدم محاضرات ودورات علمية وبحوثاً في مقارنة الأديان، "
        "ومدير منظمة الهداية في السودان."
    ),
    "shortBioEn": (
        "Specialist in Comparative Religion and Dialogue of Civilizations from an Islamic Perspective, "
        "Mosque Imam in New Zealand, university lecturer in Sudanese universities, presenter of scientific "
        "lectures and courses, researcher in comparative religion, and Director of Al-Hidayah Organization in Sudan."
    ),
    "photoUrl": "",
    "verifiedRolesAr": [
        "متخصص في مقارنة الأديان وحوار الحضارات من المنظور الإسلامي",
        "إمام مسجد في نيوزيلندا",
        "يدرّس في بعض الجامعات السودانية",
        "يقدم محاضرات ودورات علمية في مقارنة الأديان",
        "لديه بحوث ودراسات علمية",
        "مدير منظمة الهداية في السودان",
    ],
    "verifiedRolesEn": [
        "Specialist in Comparative Religion and Dialogue of Civilizations from an Islamic Perspective",
        "Mosque Imam in New Zealand",
        "Lecturer in Sudanese Universities",
        "Scientific Lecturer & Course Instructor in Comparative Religion",
        "Researcher with Scientific Studies & Papers",
        "Director of Al-Hidayah Organization in Sudan",
    ],
    "academicDegreesAr": "",
    "academicDegreesEn": "",
    "universitiesHistoryAr": "",
    "universitiesHistoryEn": "",
    "scientificParticipationsAr": "",
    "scientificParticipationsEn": "",
    "sudanPhone": "+249918079504",
    "nzPhone": "+64 22 341 9153",
}

DEFAULT_SETTINGS: Dict[str, Any] = {
    "siteTitleAr": "منصة الدكتور عبدالرحمن موسى كودي المعرفية العالمية",
    "siteTitleEn": "Dr. Abdulrahman Musa Kudi – Global Knowledge Platform",
    "assistantEnabled": True,
    "allowPublicContact": True,
    "defaultLanguage": "ar",
}

DEFAULT_CATEGORIES: List[Dict[str, str]] = [
    {"id": "cat-creed", "section": "comparative", "nameAr": "العقيدة الإسلامية", "nameEn": "Islamic Creed"},
    {"id": "cat-christianity", "section": "comparative", "nameAr": "دراسة المسيحية", "nameEn": "Christian Studies"},
    {"id": "cat-judaism", "section": "comparative", "nameAr": "دراسة اليهودية", "nameEn": "Jewish Studies"},
    {"id": "cat-texts", "section": "comparative", "nameAr": "النصوص الدينية", "nameEn": "Religious Scriptures"},
    {"id": "cat-dialogue", "section": "dialogue", "nameAr": "حوار الحضارات", "nameEn": "Dialogue of Civilizations"},
    {"id": "cat-library", "section": "library", "nameAr": "الكتب والبحوث", "nameEn": "Books & Research"},
    {"id": "cat-lectures", "section": "lectures", "nameAr": "المحاضرات المرئية", "nameEn": "Video Lectures"},
    {"id": "cat-articles", "section": "articles", "nameAr": "المقالات العلمية", "nameEn": "Scientific Articles"},
]

VALID_SECTIONS = ("library", "research", "comparative", "dialogue", "lectures", "articles")


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")


class _PgDictCursor:
    """Wrap pg8000 DB-API cursor so fetchone/fetchall return dict objects like sqlite3.Row / psycopg dict_row."""

    def __init__(self, cursor: Any) -> None:
        self._cursor = cursor

    def execute(self, sql: str, params: Sequence[Any] = ()) -> "_PgDictCursor":
        self._cursor.execute(sql, tuple(params))
        return self

    def fetchone(self) -> Optional[Dict[str, Any]]:
        row = self._cursor.fetchone()
        if row is None or not self._cursor.description:
            return None
        cols = [col[0] for col in self._cursor.description]
        return dict(zip(cols, row))

    def fetchall(self) -> List[Dict[str, Any]]:
        rows = self._cursor.fetchall()
        if not rows or not self._cursor.description:
            return []
        cols = [col[0] for col in self._cursor.description]
        return [dict(zip(cols, r)) for r in rows]


def _connect_pg8000(database_url: str) -> Any:
    assert pg8000_dbapi is not None
    normalized = database_url.replace("postgres://", "postgresql://", 1)
    parsed = urllib.parse.urlparse(normalized)
    qs = urllib.parse.parse_qs(parsed.query)
    sslmode = (qs.get("sslmode", [""])[0] or "").lower()
    host = parsed.hostname or "localhost"
    use_ssl = sslmode in {"require", "verify-ca", "verify-full"} or host not in {"localhost", "127.0.0.1", "::1"}
    ssl_ctx = ssl.create_default_context() if (use_ssl and sslmode != "disable") else None
    return pg8000_dbapi.connect(
        user=urllib.parse.unquote(parsed.username or "postgres"),
        password=urllib.parse.unquote(parsed.password or ""),
        host=host,
        port=parsed.port or 5432,
        database=parsed.path.lstrip("/") or "postgres",
        ssl_context=ssl_ctx,
        timeout=15,
    )


class StorageRepository:
    """Unified persistence repository supporting PostgreSQL (production/Vercel) and SQLite (local)."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self._pg_driver: Optional[str] = None
        if settings.database_url:
            if pg8000_dbapi is not None:
                self._pg_driver = "pg8000"
            elif psycopg is not None:
                self._pg_driver = "psycopg"
        self.use_postgres = bool(self._pg_driver)
        if not self.use_postgres:
            settings.data_dir.mkdir(parents=True, exist_ok=True)
            if not settings.is_vercel:
                settings.uploads_dir.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    @property
    def backend_label(self) -> str:
        if self.use_postgres:
            return "postgresql"
        return "sqlite-ephemeral-tmp" if self.settings.is_vercel else "sqlite"

    @contextmanager
    def _conn(self) -> Iterator[Any]:
        if self.use_postgres:
            if self._pg_driver == "pg8000":
                conn = _connect_pg8000(self.settings.database_url)
            else:
                assert psycopg is not None
                conn = psycopg.connect(self.settings.database_url, row_factory=dict_row)
            try:
                yield conn
                conn.commit()
            except Exception:
                conn.rollback()
                raise
            finally:
                conn.close()
        else:
            conn = sqlite3.connect(str(self.settings.sqlite_path), check_same_thread=False)
            conn.row_factory = sqlite3.Row
            try:
                yield conn
                conn.commit()
            except Exception:
                conn.rollback()
                raise
            finally:
                conn.close()

    def _ph(self) -> str:
        return "%s" if self.use_postgres else "?"

    def _execute(self, conn: Any, sql: str, params: Sequence[Any] = ()) -> Any:
        raw_cur = conn.cursor()
        if self.use_postgres and self._pg_driver == "pg8000":
            return _PgDictCursor(raw_cur).execute(sql, params)
        raw_cur.execute(sql, params)
        return raw_cur

    def _init_schema(self) -> None:
        p = self._ph()
        with self._conn() as conn:
            self._execute(
                conn,
                """
                CREATE TABLE IF NOT EXISTS site_profile (
                    id INTEGER PRIMARY KEY,
                    profile_json TEXT NOT NULL,
                    settings_json TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                )
                """,
            )
            self._execute(
                conn,
                """
                CREATE TABLE IF NOT EXISTS admin_credentials (
                    id INTEGER PRIMARY KEY,
                    password_hash TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                )
                """,
            )
            self._execute(
                conn,
                """
                CREATE TABLE IF NOT EXISTS categories (
                    id TEXT PRIMARY KEY,
                    section TEXT NOT NULL,
                    name_ar TEXT NOT NULL,
                    name_en TEXT NOT NULL,
                    created_at TEXT NOT NULL
                )
                """,
            )
            self._execute(
                conn,
                """
                CREATE TABLE IF NOT EXISTS content_items (
                    id TEXT PRIMARY KEY,
                    section TEXT NOT NULL,
                    title_ar TEXT NOT NULL,
                    title_en TEXT NOT NULL,
                    summary_ar TEXT NOT NULL,
                    summary_en TEXT NOT NULL,
                    body_ar TEXT NOT NULL,
                    body_en TEXT NOT NULL,
                    category_ar TEXT NOT NULL,
                    category_en TEXT NOT NULL,
                    author TEXT NOT NULL,
                    item_type TEXT NOT NULL,
                    language TEXT NOT NULL,
                    file_url TEXT NOT NULL,
                    file_size TEXT NOT NULL,
                    external_url TEXT NOT NULL,
                    duration TEXT NOT NULL,
                    references_json TEXT NOT NULL,
                    tags_json TEXT NOT NULL,
                    status TEXT NOT NULL,
                    downloads INTEGER NOT NULL DEFAULT 0,
                    views INTEGER NOT NULL DEFAULT 0,
                    date_str TEXT NOT NULL,
                    created_at TEXT NOT NULL
                )
                """,
            )
            self._execute(
                conn,
                """
                CREATE TABLE IF NOT EXISTS rag_chunks (
                    id TEXT PRIMARY KEY,
                    document_id TEXT NOT NULL,
                    document_title TEXT NOT NULL,
                    page_number INTEGER NOT NULL,
                    chunk_index INTEGER NOT NULL,
                    content TEXT NOT NULL,
                    normalized_content TEXT NOT NULL
                )
                """,
            )
            self._execute(
                conn,
                """
                CREATE TABLE IF NOT EXISTS messages (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    email TEXT NOT NULL,
                    phone TEXT NOT NULL,
                    organization TEXT NOT NULL,
                    msg_type TEXT NOT NULL,
                    subject TEXT NOT NULL,
                    message TEXT NOT NULL,
                    status TEXT NOT NULL,
                    created_at TEXT NOT NULL
                )
                """,
            )
            self._execute(
                conn,
                """
                CREATE TABLE IF NOT EXISTS chat_sessions (
                    session_id TEXT PRIMARY KEY,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                )
                """,
            )
            self._execute(
                conn,
                """
                CREATE TABLE IF NOT EXISTS chat_messages (
                    id TEXT PRIMARY KEY,
                    session_id TEXT NOT NULL,
                    role TEXT NOT NULL,
                    content TEXT NOT NULL,
                    citations_json TEXT NOT NULL,
                    used_library_rag INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL
                )
                """,
            )
            self._execute(
                conn,
                """
                CREATE TABLE IF NOT EXISTS ai_usage_logs (
                    id TEXT PRIMARY KEY,
                    session_id TEXT NOT NULL,
                    question_preview TEXT NOT NULL,
                    language TEXT NOT NULL,
                    used_library_rag INTEGER NOT NULL DEFAULT 0,
                    domain_blocked INTEGER NOT NULL DEFAULT 0,
                    status TEXT NOT NULL,
                    latency_ms INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL
                )
                """,
            )

            row = self._execute(conn, f"SELECT id FROM site_profile WHERE id = {p}", (1,)).fetchone()
            if not row:
                self._execute(
                    conn,
                    f"INSERT INTO site_profile (id, profile_json, settings_json, updated_at) VALUES ({p}, {p}, {p}, {p})",
                    (1, json.dumps(VERIFIED_INITIAL_PROFILE, ensure_ascii=False), json.dumps(DEFAULT_SETTINGS, ensure_ascii=False), utc_now_iso()),
                )

            cat_count_row = self._execute(conn, "SELECT COUNT(*) AS cnt FROM categories").fetchone()
            cnt = int(cat_count_row["cnt"] if isinstance(cat_count_row, dict) else cat_count_row[0])
            if cnt == 0:
                now = utc_now_iso()
                for c in DEFAULT_CATEGORIES:
                    self._execute(
                        conn,
                        f"INSERT INTO categories (id, section, name_ar, name_en, created_at) VALUES ({p}, {p}, {p}, {p}, {p})",
                        (c["id"], c["section"], c["nameAr"], c["nameEn"], now),
                    )

    # --- Auth Credentials ---
    def has_admin_hash(self) -> bool:
        with self._conn() as conn:
            row = self._execute(conn, "SELECT password_hash FROM admin_credentials WHERE id = 1").fetchone()
            return bool(row)

    def set_admin_password(self, raw_password: str) -> None:
        hashed = hash_password(raw_password)
        p = self._ph()
        now = utc_now_iso()
        with self._conn() as conn:
            existing = self._execute(conn, "SELECT id FROM admin_credentials WHERE id = 1").fetchone()
            if existing:
                self._execute(
                    conn,
                    f"UPDATE admin_credentials SET password_hash = {p}, updated_at = {p} WHERE id = 1",
                    (hashed, now),
                )
            else:
                self._execute(
                    conn,
                    f"INSERT INTO admin_credentials (id, password_hash, updated_at) VALUES (1, {p}, {p})",
                    (hashed, now),
                )

    def verify_admin_login(self, passcode: str) -> bool:
        import hmac

        if self.settings.admin_passcode:
            return hmac.compare_digest(passcode, self.settings.admin_passcode)
        with self._conn() as conn:
            row = self._execute(conn, "SELECT password_hash FROM admin_credentials WHERE id = 1").fetchone()
            if not row:
                return False
            stored = row["password_hash"] if isinstance(row, dict) else row[0]
            return verify_password(passcode, str(stored))

    # --- Profile & Settings ---
    def get_profile_and_settings(self) -> Dict[str, Any]:
        with self._conn() as conn:
            row = self._execute(conn, "SELECT profile_json, settings_json FROM site_profile WHERE id = 1").fetchone()
            if not row:
                return {"profile": dict(VERIFIED_INITIAL_PROFILE), "settings": dict(DEFAULT_SETTINGS)}
            p_raw = row["profile_json"] if isinstance(row, dict) else row[0]
            s_raw = row["settings_json"] if isinstance(row, dict) else row[1]
            return {"profile": json.loads(p_raw), "settings": json.loads(s_raw)}

    def update_profile(self, partial: Dict[str, Any]) -> Dict[str, Any]:
        current = self.get_profile_and_settings()
        profile = current["profile"]
        for k, v in partial.items():
            if k in VERIFIED_INITIAL_PROFILE:
                if k == "photoUrl" and isinstance(v, str):
                    profile[k] = validate_safe_url(v)
                else:
                    profile[k] = v
        p = self._ph()
        with self._conn() as conn:
            self._execute(
                conn,
                f"UPDATE site_profile SET profile_json = {p}, updated_at = {p} WHERE id = 1",
                (json.dumps(profile, ensure_ascii=False), utc_now_iso()),
            )
        return profile

    def update_settings(self, partial: Dict[str, Any]) -> Dict[str, Any]:
        current = self.get_profile_and_settings()
        settings_data = current["settings"]
        for k, v in partial.items():
            if k in DEFAULT_SETTINGS:
                settings_data[k] = v
        p = self._ph()
        with self._conn() as conn:
            self._execute(
                conn,
                f"UPDATE site_profile SET settings_json = {p}, updated_at = {p} WHERE id = 1",
                (json.dumps(settings_data, ensure_ascii=False), utc_now_iso()),
            )
        return settings_data

    # --- Categories ---
    def list_categories(self) -> List[Dict[str, str]]:
        with self._conn() as conn:
            rows = self._execute(conn, "SELECT id, section, name_ar, name_en FROM categories ORDER BY created_at ASC").fetchall()
            return [
                {
                    "id": r["id"] if isinstance(r, dict) else r[0],
                    "section": r["section"] if isinstance(r, dict) else r[1],
                    "nameAr": r["name_ar"] if isinstance(r, dict) else r[2],
                    "nameEn": r["name_en"] if isinstance(r, dict) else r[3],
                }
                for r in rows
            ]

    def add_category(self, section: str, name_ar: str, name_en: str) -> Dict[str, str]:
        cat_id = f"cat-{uuid.uuid4().hex[:8]}"
        p = self._ph()
        with self._conn() as conn:
            self._execute(
                conn,
                f"INSERT INTO categories (id, section, name_ar, name_en, created_at) VALUES ({p}, {p}, {p}, {p}, {p})",
                (cat_id, section, name_ar.strip(), name_en.strip() or name_ar.strip(), utc_now_iso()),
            )
        return {"id": cat_id, "section": section, "nameAr": name_ar.strip(), "nameEn": name_en.strip() or name_ar.strip()}

    def delete_category(self, cat_id: str) -> None:
        p = self._ph()
        with self._conn() as conn:
            self._execute(conn, f"DELETE FROM categories WHERE id = {p}", (cat_id,))

    # --- Content Items ---
    def _row_to_item(self, row: Any) -> Dict[str, Any]:
        d = dict(row)
        return {
            "id": d["id"],
            "section": d["section"],
            "titleAr": d["title_ar"],
            "titleEn": d["title_en"],
            "summaryAr": d["summary_ar"],
            "summaryEn": d["summary_en"],
            "bodyAr": d["body_ar"],
            "bodyEn": d["body_en"],
            "categoryAr": d["category_ar"],
            "categoryEn": d["category_en"],
            "author": d["author"],
            "itemType": d["item_type"],
            "language": d["language"],
            "fileUrl": d["file_url"],
            "fileSize": d["file_size"],
            "externalUrl": d["external_url"],
            "duration": d["duration"],
            "references": json.loads(d["references_json"] or "[]"),
            "tags": json.loads(d["tags_json"] or "[]"),
            "status": d["status"],
            "downloads": int(d["downloads"]),
            "views": int(d["views"]),
            "date": d["date_str"],
        }

    def list_items(self, include_unpublished: bool = False) -> List[Dict[str, Any]]:
        sql = "SELECT * FROM content_items"
        if not include_unpublished:
            sql += " WHERE status = 'published'"
        sql += " ORDER BY created_at DESC"
        with self._conn() as conn:
            rows = self._execute(conn, sql).fetchall()
            return [self._row_to_item(r) for r in rows]

    def create_item(self, payload: Dict[str, Any], extracted_pages: Optional[List[Dict[str, Any]]] = None) -> Dict[str, Any]:
        section = str(payload.get("section", "")).strip()
        if section not in VALID_SECTIONS:
            raise ValueError("Invalid content section")

        item_id = payload.get("id") or f"{section[:3]}-{uuid.uuid4().hex[:8]}"
        file_url = validate_safe_url(str(payload.get("fileUrl") or ""))
        external_url = validate_safe_url(str(payload.get("externalUrl") or ""))
        date_str = str(payload.get("date") or datetime.now(timezone.utc).strftime("%Y-%m-%d"))
        now = utc_now_iso()

        record = {
            "id": item_id,
            "section": section,
            "titleAr": str(payload.get("titleAr", "")).strip(),
            "titleEn": str(payload.get("titleEn") or payload.get("titleAr") or "").strip(),
            "summaryAr": str(payload.get("summaryAr", "")).strip(),
            "summaryEn": str(payload.get("summaryEn") or payload.get("summaryAr") or "").strip(),
            "bodyAr": str(payload.get("bodyAr", "")).strip(),
            "bodyEn": str(payload.get("bodyEn") or payload.get("bodyAr") or "").strip(),
            "categoryAr": str(payload.get("categoryAr", "")).strip(),
            "categoryEn": str(payload.get("categoryEn") or payload.get("categoryAr") or "").strip(),
            "author": str(payload.get("author") or VERIFIED_INITIAL_PROFILE["nameAr"]).strip(),
            "itemType": str(payload.get("itemType", "paper")).strip(),
            "language": str(payload.get("language", "both")).strip(),
            "fileUrl": file_url,
            "fileSize": str(payload.get("fileSize", "")).strip(),
            "externalUrl": external_url,
            "duration": str(payload.get("duration", "")).strip(),
            "references": payload.get("references") or [],
            "tags": payload.get("tags") or [],
            "status": str(payload.get("status", "published")).strip(),
            "downloads": 0,
            "views": 0,
            "date": date_str,
        }

        p = self._ph()
        with self._conn() as conn:
            self._execute(
                conn,
                f"""
                INSERT INTO content_items (
                    id, section, title_ar, title_en, summary_ar, summary_en,
                    body_ar, body_en, category_ar, category_en, author,
                    item_type, language, file_url, file_size, external_url,
                    duration, references_json, tags_json, status,
                    downloads, views, date_str, created_at
                ) VALUES ({", ".join([p]*24)})
                """,
                (
                    record["id"], record["section"], record["titleAr"], record["titleEn"],
                    record["summaryAr"], record["summaryEn"], record["bodyAr"], record["bodyEn"],
                    record["categoryAr"], record["categoryEn"], record["author"],
                    record["itemType"], record["language"], record["fileUrl"], record["fileSize"],
                    record["externalUrl"], record["duration"],
                    json.dumps(record["references"], ensure_ascii=False),
                    json.dumps(record["tags"], ensure_ascii=False),
                    record["status"], 0, 0, record["date"], now,
                ),
            )
            self._reindex_item_chunks(conn, record, extracted_pages)
        return record

    def update_item(self, item_id: str, payload: Dict[str, Any], extracted_pages: Optional[List[Dict[str, Any]]] = None) -> Optional[Dict[str, Any]]:
        p = self._ph()
        with self._conn() as conn:
            row = self._execute(conn, f"SELECT * FROM content_items WHERE id = {p}", (item_id,)).fetchone()
            if not row:
                return None
            current = self._row_to_item(row)
            merged = {**current, **payload}
            if "fileUrl" in payload:
                merged["fileUrl"] = validate_safe_url(str(payload["fileUrl"] or ""))
            if "externalUrl" in payload:
                merged["externalUrl"] = validate_safe_url(str(payload["externalUrl"] or ""))

            self._execute(
                conn,
                f"""
                UPDATE content_items SET
                    section = {p}, title_ar = {p}, title_en = {p},
                    summary_ar = {p}, summary_en = {p}, body_ar = {p}, body_en = {p},
                    category_ar = {p}, category_en = {p}, author = {p},
                    item_type = {p}, language = {p}, file_url = {p}, file_size = {p},
                    external_url = {p}, duration = {p}, references_json = {p},
                    tags_json = {p}, status = {p}, date_str = {p}
                WHERE id = {p}
                """,
                (
                    merged["section"], merged["titleAr"], merged["titleEn"],
                    merged["summaryAr"], merged["summaryEn"], merged["bodyAr"], merged["bodyEn"],
                    merged["categoryAr"], merged["categoryEn"], merged["author"],
                    merged["itemType"], merged["language"], merged["fileUrl"], merged["fileSize"],
                    merged["externalUrl"], merged["duration"],
                    json.dumps(merged["references"], ensure_ascii=False),
                    json.dumps(merged["tags"], ensure_ascii=False),
                    merged["status"], merged["date"], item_id,
                ),
            )
            self._reindex_item_chunks(conn, merged, extracted_pages)
            return merged

    def delete_item(self, item_id: str) -> None:
        p = self._ph()
        with self._conn() as conn:
            self._execute(conn, f"DELETE FROM rag_chunks WHERE document_id = {p}", (item_id,))
            self._execute(conn, f"DELETE FROM content_items WHERE id = {p}", (item_id,))

    def increment_download(self, item_id: str) -> Optional[Dict[str, Any]]:
        p = self._ph()
        with self._conn() as conn:
            self._execute(conn, f"UPDATE content_items SET downloads = downloads + 1 WHERE id = {p}", (item_id,))
            row = self._execute(conn, f"SELECT * FROM content_items WHERE id = {p}", (item_id,)).fetchone()
            return self._row_to_item(row) if row else None

    def _reindex_item_chunks(self, conn: Any, item: Dict[str, Any], extracted_pages: Optional[List[Dict[str, Any]]] = None) -> None:
        p = self._ph()
        if item.get("status") != "published":
            self._execute(conn, f"DELETE FROM rag_chunks WHERE document_id = {p}", (item["id"],))
            return

        from api.rag import ExtractedPage

        chunks: List[RagChunk] = []
        if extracted_pages:
            page_objs = [ExtractedPage(page_number=int(pg["page"]), text=str(pg["text"])) for pg in extracted_pages if pg.get("text")]
            chunks.extend(chunk_pages(item["id"], item["titleAr"] or item["titleEn"], page_objs))
        else:
            existing = self._execute(
                conn,
                f"SELECT COUNT(*) AS cnt FROM rag_chunks WHERE document_id = {p} AND page_number > 1",
                (item["id"],),
            ).fetchone()
            has_pdf_pages = int(existing["cnt"] if isinstance(existing, dict) else existing[0]) > 0
            if has_pdf_pages:
                return

        if not chunks:
            combined_text = "\n".join(
                part for part in (item.get("titleAr"), item.get("summaryAr"), item.get("bodyAr"), item.get("titleEn"), item.get("summaryEn"), item.get("bodyEn")) if part
            )
            chunks = chunk_plain_text(item["id"], item["titleAr"] or item["titleEn"], combined_text)

        self._execute(conn, f"DELETE FROM rag_chunks WHERE document_id = {p}", (item["id"],))
        for ch in chunks:
            chunk_id = f"{ch.document_id}-c{ch.chunk_index}"
            self._execute(
                conn,
                f"""
                INSERT INTO rag_chunks (id, document_id, document_title, page_number, chunk_index, content, normalized_content)
                VALUES ({p}, {p}, {p}, {p}, {p}, {p}, {p})
                """,
                (chunk_id, ch.document_id, ch.document_title, ch.page_number, ch.chunk_index, ch.content, ch.normalized_content),
            )

    def list_published_rag_chunks(self) -> List[Dict[str, Any]]:
        with self._conn() as conn:
            rows = self._execute(
                conn,
                """
                SELECT rc.document_id, rc.document_title, rc.page_number, rc.content, rc.normalized_content
                FROM rag_chunks rc
                INNER JOIN content_items ci ON ci.id = rc.document_id
                WHERE ci.status = 'published'
                """,
            ).fetchall()
            return [dict(r) for r in rows]

    # --- Messages ---
    def create_message(self, payload: Dict[str, str]) -> Dict[str, Any]:
        msg_id = f"msg-{uuid.uuid4().hex[:8]}"
        now = utc_now_iso()
        record = {
            "id": msg_id,
            "name": payload["name"].strip(),
            "email": payload["email"].strip(),
            "phone": payload.get("phone", "").strip(),
            "organization": payload.get("organization", "").strip(),
            "type": payload.get("type", "general").strip(),
            "subject": payload["subject"].strip(),
            "message": payload["message"].strip(),
            "status": "unread",
            "date": now[:10],
        }
        p = self._ph()
        with self._conn() as conn:
            self._execute(
                conn,
                f"""
                INSERT INTO messages (id, name, email, phone, organization, msg_type, subject, message, status, created_at)
                VALUES ({", ".join([p]*10)})
                """,
                (
                    record["id"], record["name"], record["email"], record["phone"],
                    record["organization"], record["type"], record["subject"],
                    record["message"], record["status"], now,
                ),
            )
        return record

    def list_messages(self) -> List[Dict[str, Any]]:
        with self._conn() as conn:
            rows = self._execute(conn, "SELECT * FROM messages ORDER BY created_at DESC").fetchall()
            return [
                {
                    "id": dict(r)["id"],
                    "name": dict(r)["name"],
                    "email": dict(r)["email"],
                    "phone": dict(r)["phone"],
                    "organization": dict(r)["organization"],
                    "type": dict(r)["msg_type"],
                    "subject": dict(r)["subject"],
                    "message": dict(r)["message"],
                    "status": dict(r)["status"],
                    "date": str(dict(r)["created_at"])[:10],
                }
                for r in rows
            ]

    def update_message_status(self, msg_id: str, status: str) -> Optional[Dict[str, Any]]:
        p = self._ph()
        with self._conn() as conn:
            self._execute(conn, f"UPDATE messages SET status = {p} WHERE id = {p}", (status, msg_id))
            row = self._execute(conn, f"SELECT * FROM messages WHERE id = {p}", (msg_id,)).fetchone()
            if not row:
                return None
            d = dict(row)
            return {
                "id": d["id"], "name": d["name"], "email": d["email"], "phone": d["phone"],
                "organization": d["organization"], "type": d["msg_type"], "subject": d["subject"],
                "message": d["message"], "status": d["status"], "date": str(d["created_at"])[:10],
            }

    def delete_message(self, msg_id: str) -> None:
        p = self._ph()
        with self._conn() as conn:
            self._execute(conn, f"DELETE FROM messages WHERE id = {p}", (msg_id,))

    # --- Chat Sessions & AI Usage Logs ---
    def get_session_history(self, session_id: str, limit: int = 12) -> List[Dict[str, Any]]:
        p = self._ph()
        with self._conn() as conn:
            rows = self._execute(
                conn,
                f"SELECT id, role, content, citations_json, used_library_rag, created_at FROM chat_messages WHERE session_id = {p} ORDER BY created_at ASC LIMIT {limit}",
                (session_id,),
            ).fetchall()
            return [
                {
                    "id": dict(r)["id"],
                    "role": dict(r)["role"],
                    "content": dict(r)["content"],
                    "citations": json.loads(dict(r)["citations_json"] or "[]"),
                    "usedLibraryRag": bool(dict(r)["used_library_rag"]),
                    "createdAt": dict(r)["created_at"],
                }
                for r in rows
            ]

    def append_chat_turn(
        self,
        *,
        session_id: str,
        user_message: str,
        assistant_reply: str,
        citations: List[Dict[str, Any]],
        used_library_rag: bool,
    ) -> None:
        now = utc_now_iso()
        p = self._ph()
        with self._conn() as conn:
            existing = self._execute(conn, f"SELECT session_id FROM chat_sessions WHERE session_id = {p}", (session_id,)).fetchone()
            if existing:
                self._execute(conn, f"UPDATE chat_sessions SET updated_at = {p} WHERE session_id = {p}", (now, session_id))
            else:
                self._execute(conn, f"INSERT INTO chat_sessions (session_id, created_at, updated_at) VALUES ({p}, {p}, {p})", (session_id, now, now))

            u_id = f"cm-{uuid.uuid4().hex[:10]}"
            a_id = f"cm-{uuid.uuid4().hex[:10]}"
            self._execute(
                conn,
                f"INSERT INTO chat_messages (id, session_id, role, content, citations_json, used_library_rag, created_at) VALUES ({p}, {p}, {p}, {p}, {p}, {p}, {p})",
                (u_id, session_id, "user", user_message, "[]", 0, now),
            )
            self._execute(
                conn,
                f"INSERT INTO chat_messages (id, session_id, role, content, citations_json, used_library_rag, created_at) VALUES ({p}, {p}, {p}, {p}, {p}, {p}, {p})",
                (a_id, session_id, "assistant", assistant_reply, json.dumps(citations, ensure_ascii=False), 1 if used_library_rag else 0, now),
            )

    def log_ai_usage(
        self,
        *,
        session_id: str,
        question_preview: str,
        language: str,
        used_library_rag: bool,
        domain_blocked: bool,
        status: str,
        latency_ms: int,
    ) -> None:
        log_id = f"log-{uuid.uuid4().hex[:10]}"
        p = self._ph()
        with self._conn() as conn:
            self._execute(
                conn,
                f"""
                INSERT INTO ai_usage_logs (id, session_id, question_preview, language, used_library_rag, domain_blocked, status, latency_ms, created_at)
                VALUES ({", ".join([p]*9)})
                """,
                (
                    log_id,
                    session_id[:36],
                    question_preview[:160],
                    language,
                    1 if used_library_rag else 0,
                    1 if domain_blocked else 0,
                    status,
                    latency_ms,
                    utc_now_iso(),
                ),
            )

    def list_ai_logs(self, limit: int = 50) -> List[Dict[str, Any]]:
        with self._conn() as conn:
            rows = self._execute(conn, f"SELECT * FROM ai_usage_logs ORDER BY created_at DESC LIMIT {int(limit)}").fetchall()
            return [
                {
                    "id": dict(r)["id"],
                    "sessionId": dict(r)["session_id"],
                    "questionPreview": dict(r)["question_preview"],
                    "language": dict(r)["language"],
                    "usedLibraryRag": bool(dict(r)["used_library_rag"]),
                    "domainBlocked": bool(dict(r)["domain_blocked"]),
                    "status": dict(r)["status"],
                    "latencyMs": int(dict(r)["latency_ms"]),
                    "createdAt": dict(r)["created_at"],
                }
                for r in rows
            ]

    # --- File Storage (Vercel Blob or local safe uploads) ---
    def save_uploaded_file(self, ext: str, mime_type: str, content: bytes) -> Dict[str, Any]:
        safe_name = f"{int(time.time())}-{uuid.uuid4().hex[:8]}.{ext}"
        size_in_mb = len(content) / (1024 * 1024)
        size_label = f"{size_in_mb:.2f} MB" if len(content) >= 1024 * 1024 else f"{max(1, round(len(content) / 1024))} KB"

        extracted_pages: List[Dict[str, Any]] = []
        if ext == "pdf":
            pages = extract_pdf_pages(content)
            extracted_pages = [{"page": pg.page_number, "text": pg.text} for pg in pages]

        if self.settings.blob_token:
            blob_url = self._upload_to_vercel_blob(safe_name, mime_type, content)
            return {
                "url": blob_url,
                "fileName": safe_name,
                "sizeLabel": size_label,
                "storage": "vercel-blob",
                "extractedPages": extracted_pages,
            }

        if self.settings.is_vercel:
            raise RuntimeError(
                "Permanent file upload on Vercel requires BLOB_READ_WRITE_TOKEN to be configured. "
                "Local filesystem storage on Vercel is ephemeral."
            )

        self.settings.uploads_dir.mkdir(parents=True, exist_ok=True)
        dest = (self.settings.uploads_dir / safe_name).resolve()
        if not str(dest).startswith(str(self.settings.uploads_dir.resolve())):
            raise ValueError("Invalid upload destination path")
        dest.write_bytes(content)

        return {
            "url": f"/uploads/{safe_name}",
            "fileName": safe_name,
            "sizeLabel": size_label,
            "storage": "local",
            "extractedPages": extracted_pages,
        }

    def _upload_to_vercel_blob(self, safe_name: str, mime_type: str, content: bytes) -> str:
        req = urllib.request.Request(
            url=f"https://blob.vercel-storage.com/kudi-platform/{safe_name}",
            data=content,
            method="PUT",
            headers={
                "authorization": f"Bearer {self.settings.blob_token}",
                "content-type": mime_type,
                "x-api-version": "7",
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=20) as resp:
                body = json.loads(resp.read().decode("utf-8"))
                return str(body["url"])
        except urllib.error.HTTPError as exc:
            raise RuntimeError(f"External Blob upload failed with HTTP {exc.code}") from exc
