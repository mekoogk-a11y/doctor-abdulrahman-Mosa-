from __future__ import annotations

import base64
import re
import uuid
from typing import Any, Dict, List, Literal, Optional

from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, PlainTextResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator

from api.assistant import AssistantServiceError, ask_comparative_assistant
from api.config import Settings, get_settings
from api.rag import normalize_text, retrieve_relevant_chunks
from api.security import (
    create_session_token,
    rate_limiter,
    validate_upload_magic_bytes,
    verify_session_token,
)
from api.storage import StorageRepository, VALID_SECTIONS


ALLOWED_MIME_MAP = {
    "application/pdf": "pdf",
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
}

EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")


def get_repo() -> StorageRepository:
    return StorageRepository(get_settings())


# --- Pydantic Schemas ---
class ChatRequest(BaseModel):
    sessionId: Optional[str] = Field(default=None, max_length=64)
    message: str = Field(min_length=2, max_length=1500)
    language: Literal["ar", "en"] = "ar"


class AuthLoginRequest(BaseModel):
    passcode: str = Field(min_length=4, max_length=128)


class MessageCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=5, max_length=160)
    phone: str = Field(default="", max_length=40)
    organization: str = Field(default="", max_length=160)
    type: Literal["invitation", "general", "admission"] = "invitation"
    subject: str = Field(min_length=2, max_length=200)
    message: str = Field(min_length=5, max_length=4000)

    @field_validator("email")
    @classmethod
    def check_email(cls, val: str) -> str:
        if not EMAIL_RE.match(val.strip()):
            raise ValueError("Invalid email address")
        return val.strip()


class MessageStatusUpdate(BaseModel):
    status: Literal["unread", "read", "replied"]


class CategoryCreateRequest(BaseModel):
    section: Literal["library", "research", "comparative", "dialogue", "lectures", "articles"]
    nameAr: str = Field(min_length=2, max_length=100)
    nameEn: str = Field(default="", max_length=100)


class UploadJsonRequest(BaseModel):
    fileName: str = Field(min_length=1, max_length=200)
    mimeType: str = Field(min_length=3, max_length=100)
    base64Data: str = Field(min_length=10)


class ContentItemCreateRequest(BaseModel):
    section: Literal["library", "research", "comparative", "dialogue", "lectures", "articles"]
    titleAr: str = Field(min_length=2, max_length=260)
    titleEn: str = Field(default="", max_length=260)
    summaryAr: str = Field(default="", max_length=2000)
    summaryEn: str = Field(default="", max_length=2000)
    bodyAr: str = Field(default="", max_length=60000)
    bodyEn: str = Field(default="", max_length=60000)
    categoryAr: str = Field(default="", max_length=120)
    categoryEn: str = Field(default="", max_length=120)
    author: str = Field(default="", max_length=160)
    itemType: str = Field(default="paper", max_length=40)
    language: Literal["ar", "en", "both"] = "both"
    fileUrl: str = Field(default="", max_length=600)
    fileSize: str = Field(default="", max_length=40)
    externalUrl: str = Field(default="", max_length=600)
    duration: str = Field(default="", max_length=40)
    references: List[Dict[str, Any]] = Field(default_factory=list)
    tags: List[str] = Field(default_factory=list)
    status: Literal["published", "review", "draft"] = "published"
    date: str = Field(default="", max_length=30)
    extractedPages: Optional[List[Dict[str, Any]]] = None


def create_app() -> FastAPI:
    settings = get_settings()

    app = FastAPI(
        title=settings.app_name,
        version="1.0.0",
        docs_url=None,
        redoc_url=None,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-Requested-With"],
    )

    @app.middleware("http")
    async def add_security_headers(request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        return response

    if not settings.is_vercel:
        settings.uploads_dir.mkdir(parents=True, exist_ok=True)
        app.mount("/uploads", StaticFiles(directory=str(settings.uploads_dir)), name="uploads")

    def client_ip(request: Request) -> str:
        fwd = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
        return fwd or (request.client.host if request.client else "unknown")

    def enforce_rate_limit(request: Request, scope: str, limit: int) -> None:
        ok, retry_after = rate_limiter.check(f"{scope}:{client_ip(request)}", limit=limit, window_seconds=60)
        if not ok:
            raise HTTPException(
                status_code=429,
                detail="Rate limit exceeded. Please wait briefly before retrying.",
                headers={"Retry-After": str(retry_after)},
            )

    def require_admin(
        authorization: Optional[str] = Header(default=None),
        cfg: Settings = Depends(get_settings),
    ) -> str:
        if not authorization or not authorization.startswith("Bearer "):
            raise HTTPException(status_code=401, detail="Admin authentication required")
        token = authorization.split(" ", 1)[1].strip()
        payload = verify_session_token(token, cfg.session_secret)
        if not payload or payload.get("sub") != "admin":
            raise HTTPException(status_code=401, detail="Invalid or expired admin session")
        return "admin"

    # --- Health & Info ---
    @app.get("/api/health")
    def health(
        cfg: Settings = Depends(get_settings),
        repo: StorageRepository = Depends(get_repo),
    ) -> Dict[str, Any]:
        ai_configured = bool(cfg.gemini_api_key)
        return {
            "status": "ok",
            "backend": "fastapi",
            "database": repo.backend_label,
            "fileStorage": "vercel-blob" if cfg.blob_token else ("ephemeral" if cfg.is_vercel else "local-uploads"),
            "aiConfigured": ai_configured,
            "aiStatus": "ready" if ai_configured else "missing_api_key",
            "aiProvider": "google-genai",
            "model": cfg.gemini_model,
            "requiresDatabaseWarning": bool(cfg.is_vercel and not repo.use_postgres),
        }

    @app.get("/api/ai/status")
    def ai_status(
        cfg: Settings = Depends(get_settings),
        repo: StorageRepository = Depends(get_repo),
    ) -> Dict[str, Any]:
        ai_configured = bool(cfg.gemini_api_key)
        ps = repo.get_profile_and_settings()
        return {
            "aiConfigured": ai_configured,
            "aiStatus": "ready" if ai_configured else "missing_api_key",
            "aiProvider": "google-genai",
            "model": cfg.gemini_model,
            "assistantEnabled": bool(ps["settings"].get("assistantEnabled", True)),
        }

    @app.get("/api/info")
    def info(
        cfg: Settings = Depends(get_settings),
        repo: StorageRepository = Depends(get_repo),
    ) -> Dict[str, Any]:
        items = repo.list_items(include_unpublished=False)
        section_counts = {sec: sum(1 for i in items if i["section"] == sec) for sec in VALID_SECTIONS}
        active_sections = [
            "home",
            "about",
            *[sec for sec in VALID_SECTIONS if section_counts[sec] > 0],
            "assistant",
            "contact",
        ]
        return {
            "platformNameAr": cfg.app_name_ar,
            "platformNameEn": cfg.app_name,
            "assistantNameAr": cfg.assistant_name_ar,
            "assistantNameEn": cfg.assistant_name_en,
            "languages": ["ar", "en"],
            "aiConfigured": bool(cfg.gemini_api_key),
            "model": cfg.gemini_model,
            "activeSections": active_sections,
            "sectionCounts": section_counts,
            "ragIndexedDocuments": len({c["document_id"] for c in repo.list_published_rag_chunks()}),
        }

    # --- Public Platform Data ---
    @app.get("/api/platform")
    def get_platform(repo: StorageRepository = Depends(get_repo)) -> Dict[str, Any]:
        ps = repo.get_profile_and_settings()
        items = repo.list_items(include_unpublished=False)
        categories = repo.list_categories()
        section_counts = {sec: sum(1 for i in items if i["section"] == sec) for sec in VALID_SECTIONS}
        return {
            "profile": ps["profile"],
            "settings": ps["settings"],
            "categories": categories,
            "items": items,
            "sectionCounts": section_counts,
        }

    @app.get("/api/search")
    def search_content(
        q: str = "",
        section: str = "all",
        repo: StorageRepository = Depends(get_repo),
    ) -> Dict[str, Any]:
        query = q.strip()
        items = repo.list_items(include_unpublished=False)
        if section != "all" and section in VALID_SECTIONS:
            items = [i for i in items if i["section"] == section]

        norm_q = normalize_text(query)
        matched_items = []
        for item in items:
            haystack = " ".join(
                [
                    item.get("titleAr", ""),
                    item.get("titleEn", ""),
                    item.get("summaryAr", ""),
                    item.get("summaryEn", ""),
                    item.get("bodyAr", ""),
                    item.get("bodyEn", ""),
                    item.get("categoryAr", ""),
                    item.get("categoryEn", ""),
                    item.get("author", ""),
                    " ".join(item.get("tags") or []),
                ]
            )
            if not norm_q or norm_q in normalize_text(haystack):
                matched_items.append(item)

        rag_matches = []
        if query:
            chunks = repo.list_published_rag_chunks()
            hits = retrieve_relevant_chunks(query, chunks, top_k=5)
            rag_matches = [
                {
                    "documentId": h.document_id,
                    "title": h.title,
                    "page": h.page_number,
                    "excerpt": h.excerpt,
                    "score": h.score,
                }
                for h in hits
            ]

        return {"items": matched_items, "ragMatches": rag_matches}

    @app.post("/api/items/{item_id}/download")
    def track_download(item_id: str, repo: StorageRepository = Depends(get_repo)) -> Dict[str, Any]:
        updated = repo.increment_download(item_id)
        if not updated:
            raise HTTPException(status_code=404, detail="Item not found")
        return updated

    # --- Public Contact ---
    @app.post("/api/messages", status_code=201)
    def submit_message(
        payload: MessageCreateRequest,
        request: Request,
        repo: StorageRepository = Depends(get_repo),
    ) -> Dict[str, Any]:
        enforce_rate_limit(request, "contact", limit=10)
        return repo.create_message(payload.model_dump())

    # --- Islamic Comparative Religion AI Assistant ---
    @app.post("/api/chat")
    def chat_endpoint(
        payload: ChatRequest,
        request: Request,
        cfg: Settings = Depends(get_settings),
        repo: StorageRepository = Depends(get_repo),
    ) -> Dict[str, Any]:
        enforce_rate_limit(request, "chat", limit=cfg.rate_limit_per_minute)

        ps = repo.get_profile_and_settings()
        if not ps["settings"].get("assistantEnabled", True):
            raise HTTPException(status_code=503, detail="Assistant is currently disabled by administrator")

        session_id = (payload.sessionId or "").strip() or f"sess-{uuid.uuid4().hex[:12]}"
        history = repo.get_session_history(session_id, limit=8)
        rag_chunks = repo.list_published_rag_chunks()
        citations = retrieve_relevant_chunks(payload.message, rag_chunks, top_k=4)

        try:
            result = ask_comparative_assistant(
                message=payload.message.strip(),
                language=payload.language,
                history=[{"role": h["role"], "content": h["content"]} for h in history],
                citations=citations,
                settings=cfg,
            )
        except AssistantServiceError as exc:
            repo.log_ai_usage(
                session_id=session_id,
                question_preview=payload.message.strip(),
                language=payload.language,
                used_library_rag=False,
                domain_blocked=False,
                status=exc.code,
                latency_ms=0,
            )
            return JSONResponse(
                status_code=exc.status_code,
                content={
                    "error": exc.code,
                    "messageAr": exc.message_ar,
                    "messageEn": exc.message_en,
                    "detail": exc.detail,
                },
            )

        repo.append_chat_turn(
            session_id=session_id,
            user_message=payload.message.strip(),
            assistant_reply=result.reply,
            citations=result.citations,
            used_library_rag=result.used_library_rag,
        )
        repo.log_ai_usage(
            session_id=session_id,
            question_preview=payload.message.strip(),
            language=payload.language,
            used_library_rag=result.used_library_rag,
            domain_blocked=result.domain_blocked,
            status="blocked_off_topic" if result.domain_blocked else "ok",
            latency_ms=result.latency_ms,
        )

        return {
            "sessionId": session_id,
            "reply": result.reply,
            "language": payload.language,
            "citations": result.citations,
            "usedLibraryRag": result.used_library_rag,
            "domainBlocked": result.domain_blocked,
            "model": result.model,
            "latencyMs": result.latency_ms,
        }

    @app.get("/api/chat/{session_id}")
    def get_chat_session(session_id: str, repo: StorageRepository = Depends(get_repo)) -> Dict[str, Any]:
        return {"sessionId": session_id, "messages": repo.get_session_history(session_id, limit=30)}

    # --- Admin Authentication ---
    @app.get("/api/auth/status")
    def auth_status(
        authorization: Optional[str] = Header(default=None),
        cfg: Settings = Depends(get_settings),
        repo: StorageRepository = Depends(get_repo),
    ) -> Dict[str, Any]:
        authenticated = False
        if authorization and authorization.startswith("Bearer "):
            payload = verify_session_token(authorization.split(" ", 1)[1].strip(), cfg.session_secret)
            authenticated = bool(payload and payload.get("sub") == "admin")

        env_configured = bool(cfg.admin_passcode)
        needs_bootstrap = (not env_configured) and (not repo.has_admin_hash())
        return {
            "authenticated": authenticated,
            "needsBootstrap": needs_bootstrap,
            "envPasscodeConfigured": env_configured,
        }

    @app.post("/api/auth/bootstrap")
    def auth_bootstrap(
        payload: AuthLoginRequest,
        cfg: Settings = Depends(get_settings),
        repo: StorageRepository = Depends(get_repo),
    ) -> Dict[str, Any]:
        if cfg.admin_passcode or repo.has_admin_hash():
            raise HTTPException(status_code=403, detail="Admin credentials already configured")
        repo.set_admin_password(payload.passcode.strip())
        token = create_session_token("admin", cfg.session_secret)
        return {"token": token, "authenticated": True}

    @app.post("/api/auth/login")
    def auth_login(
        payload: AuthLoginRequest,
        request: Request,
        cfg: Settings = Depends(get_settings),
        repo: StorageRepository = Depends(get_repo),
    ) -> Dict[str, Any]:
        enforce_rate_limit(request, "admin_login", limit=10)
        if not cfg.admin_passcode and not repo.has_admin_hash():
            raise HTTPException(status_code=400, detail="Admin setup required first")
        if not repo.verify_admin_login(payload.passcode.strip()):
            raise HTTPException(status_code=401, detail="Invalid admin passcode")
        token = create_session_token("admin", cfg.session_secret)
        return {"token": token, "authenticated": True}

    # --- Protected Admin Routes ---
    @app.get("/api/admin/overview")
    def admin_overview(
        _: str = Depends(require_admin),
        repo: StorageRepository = Depends(get_repo),
    ) -> Dict[str, Any]:
        ps = repo.get_profile_and_settings()
        return {
            "profile": ps["profile"],
            "settings": ps["settings"],
            "categories": repo.list_categories(),
            "items": repo.list_items(include_unpublished=True),
            "messages": repo.list_messages(),
            "aiLogs": repo.list_ai_logs(limit=60),
            "ragChunksCount": len(repo.list_published_rag_chunks()),
        }

    @app.put("/api/admin/profile")
    def admin_update_profile(
        payload: Dict[str, Any],
        _: str = Depends(require_admin),
        repo: StorageRepository = Depends(get_repo),
    ) -> Dict[str, Any]:
        try:
            return repo.update_profile(payload)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @app.put("/api/admin/settings")
    def admin_update_settings(
        payload: Dict[str, Any],
        _: str = Depends(require_admin),
        repo: StorageRepository = Depends(get_repo),
    ) -> Dict[str, Any]:
        return repo.update_settings(payload)

    @app.post("/api/admin/categories", status_code=201)
    def admin_add_category(
        payload: CategoryCreateRequest,
        _: str = Depends(require_admin),
        repo: StorageRepository = Depends(get_repo),
    ) -> Dict[str, str]:
        return repo.add_category(payload.section, payload.nameAr, payload.nameEn)

    @app.delete("/api/admin/categories/{cat_id}")
    def admin_delete_category(
        cat_id: str,
        _: str = Depends(require_admin),
        repo: StorageRepository = Depends(get_repo),
    ) -> Dict[str, bool]:
        repo.delete_category(cat_id)
        return {"ok": True}

    @app.post("/api/admin/upload")
    def admin_upload(
        payload: UploadJsonRequest,
        _: str = Depends(require_admin),
        cfg: Settings = Depends(get_settings),
        repo: StorageRepository = Depends(get_repo),
    ) -> Dict[str, Any]:
        ext = ALLOWED_MIME_MAP.get(payload.mimeType)
        if not ext:
            raise HTTPException(status_code=400, detail="Unsupported file type. Allowed: PDF, JPG, PNG, WEBP.")

        raw_b64 = payload.base64Data.split(",", 1)[1] if "," in payload.base64Data else payload.base64Data
        try:
            binary = base64.b64decode(raw_b64, validate=True)
        except Exception as exc:
            raise HTTPException(status_code=400, detail="Invalid base64 upload payload") from exc

        if len(binary) == 0 or len(binary) > cfg.max_upload_bytes:
            raise HTTPException(status_code=400, detail="File size must be between 1 byte and 10 MB.")

        if not validate_upload_magic_bytes(ext, binary):
            raise HTTPException(status_code=400, detail="File signature does not match declared MIME type.")

        try:
            return repo.save_uploaded_file(ext, payload.mimeType, binary)
        except RuntimeError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @app.post("/api/admin/items", status_code=201)
    def admin_create_item(
        payload: ContentItemCreateRequest,
        _: str = Depends(require_admin),
        repo: StorageRepository = Depends(get_repo),
    ) -> Dict[str, Any]:
        try:
            data = payload.model_dump(exclude={"extractedPages"})
            return repo.create_item(data, extracted_pages=payload.extractedPages)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @app.put("/api/admin/items/{item_id}")
    def admin_update_item(
        item_id: str,
        payload: Dict[str, Any],
        _: str = Depends(require_admin),
        repo: StorageRepository = Depends(get_repo),
    ) -> Dict[str, Any]:
        try:
            extracted = payload.pop("extractedPages", None)
            updated = repo.update_item(item_id, payload, extracted_pages=extracted)
            if not updated:
                raise HTTPException(status_code=404, detail="Item not found")
            return updated
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @app.delete("/api/admin/items/{item_id}")
    def admin_delete_item(
        item_id: str,
        _: str = Depends(require_admin),
        repo: StorageRepository = Depends(get_repo),
    ) -> Dict[str, bool]:
        repo.delete_item(item_id)
        return {"ok": True}

    @app.put("/api/admin/messages/{msg_id}")
    def admin_update_message(
        msg_id: str,
        payload: MessageStatusUpdate,
        _: str = Depends(require_admin),
        repo: StorageRepository = Depends(get_repo),
    ) -> Dict[str, Any]:
        updated = repo.update_message_status(msg_id, payload.status)
        if not updated:
            raise HTTPException(status_code=404, detail="Message not found")
        return updated

    @app.delete("/api/admin/messages/{msg_id}")
    def admin_delete_message(
        msg_id: str,
        _: str = Depends(require_admin),
        repo: StorageRepository = Depends(get_repo),
    ) -> Dict[str, bool]:
        repo.delete_message(msg_id)
        return {"ok": True}

    @app.get("/api/admin/backup")
    def admin_backup(
        _: str = Depends(require_admin),
        repo: StorageRepository = Depends(get_repo),
    ) -> Response:
        ps = repo.get_profile_and_settings()
        backup_payload = {
            "profile": ps["profile"],
            "settings": ps["settings"],
            "categories": repo.list_categories(),
            "items": repo.list_items(include_unpublished=True),
            "messages": repo.list_messages(),
        }
        import json

        return Response(
            content=json.dumps(backup_payload, ensure_ascii=False, indent=2),
            media_type="application/json",
            headers={"Content-Disposition": 'attachment; filename="kudi-platform-backup.json"'},
        )

    # --- SEO: robots.txt & sitemap.xml ---
    @app.get("/robots.txt", response_class=PlainTextResponse)
    def robots_txt(request: Request, cfg: Settings = Depends(get_settings)) -> str:
        base = cfg.app_url or str(request.base_url).rstrip("/")
        return f"User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nSitemap: {base}/sitemap.xml\n"

    @app.get("/sitemap.xml")
    def sitemap_xml(
        request: Request,
        cfg: Settings = Depends(get_settings),
        repo: StorageRepository = Depends(get_repo),
    ) -> Response:
        base = cfg.app_url or str(request.base_url).rstrip("/")
        items = repo.list_items(include_unpublished=False)
        active_dynamic = [sec for sec in VALID_SECTIONS if any(i["section"] == sec for i in items)]
        routes = ["", "/?tab=about", "/?tab=assistant", "/?tab=contact", *[f"/?tab={s}" for s in active_dynamic]]
        xml = (
            '<?xml version="1.0" encoding="UTF-8"?>\n'
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
            + "\n".join(f"  <url><loc>{base}{r}</loc><changefreq>weekly</changefreq></url>" for r in routes)
            + "\n</urlset>"
        )
        return Response(content=xml, media_type="application/xml")

    return app


app = create_app()
