import asyncio
import io
import os
import sys
import logging
from pathlib import Path
from typing import Any, Dict, List, Optional
import pypdf
import docx
from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel

logger = logging.getLogger("main")

try:
    from backend.config import settings
    from backend.hh_service import hh_service, KZ_AREAS
    from backend.ai_engine import ai_engine
except ImportError:
    from config import settings
    from hh_service import hh_service, KZ_AREAS
    from ai_engine import ai_engine

app = FastAPI(title="JobHunter AI (hh.kz)", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ConfigUpdateRequest(BaseModel):
    gemini_api_key: Optional[str] = None
    hh_access_token: Optional[str] = None


class SearchRequest(BaseModel):
    query: str
    area: str = "40"
    salary: Optional[int] = None
    only_with_salary: bool = False
    remote: bool = False
    experience: Optional[str] = None
    page: int = 0
    per_page: int = 20


class SmartSearchRequest(BaseModel):
    user_query: str
    default_area: str = "40"
    resume_profile: Optional[Dict[str, Any]] = None


class CareerPivotRequest(BaseModel):
    current_role: str
    wishes: str = ""
    resume_profile: Optional[Dict[str, Any]] = None


class PivotVacancySearchRequest(BaseModel):
    queries: List[str]
    pivot_context: str
    area: str = "40"
    remote: bool = False
    salary: Optional[int] = None
    resume_profile: Optional[Dict[str, Any]] = None


class ResumeAnalyzeRequest(BaseModel):
    resume_text: str


class BatchScoreRequest(BaseModel):
    resume_profile: Dict[str, Any]
    vacancies: List[Dict[str, Any]]


class SingleScoreRequest(BaseModel):
    resume_profile: Optional[Dict[str, Any]] = None
    vacancy_id: str
    search_context: Optional[str] = None


class CoverLetterRequest(BaseModel):
    resume_profile: Optional[Dict[str, Any]] = None
    vacancy_id: str
    search_context: Optional[str] = None


class TailorResumeRequest(BaseModel):
    resume_profile: Optional[Dict[str, Any]] = None
    resume_text: str = ""
    vacancy_id: str
    search_context: Optional[str] = None


class InterviewPrepRequest(BaseModel):
    resume_profile: Optional[Dict[str, Any]] = None
    vacancy_id: str
    search_context: Optional[str] = None


class InterviewEvalRequest(BaseModel):
    question: str
    user_answer: str
    vacancy_title: str


def _ensure_gemini_key():
    if not settings.gemini_api_key:
        raise HTTPException(
            status_code=400,
            detail="Ключ Gemini API не настроен. Нажмите на значок настроек ⚙️ в правом верхнем углу и введите ключ."
        )


async def _multi_query_hh_search(
    queries: List[str],
    area: str = "40",
    salary: Optional[int] = None,
    only_with_salary: bool = False,
    remote: bool = False,
    experience: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Runs up to 3 hh.kz searches in parallel and deduplicates vacancies by ID.
    """
    clean_queries = [q.strip() for q in queries if q and q.strip()][:3]
    if not clean_queries:
        clean_queries = ["Специалист"]

    tasks = [
        hh_service.search_vacancies(
            query=q,
            area=area,
            salary=salary,
            only_with_salary=only_with_salary,
            remote=remote,
            experience=experience,
            page=0,
            per_page=20,
        )
        for q in clean_queries
    ]
    results = await asyncio.gather(*tasks, return_exceptions=True)

    merged_items: List[Dict[str, Any]] = []
    seen_ids = set()
    total_found = 0

    for idx, res in enumerate(results):
        if isinstance(res, Exception) or not isinstance(res, dict):
            logger.warning(f"Query '{clean_queries[idx]}' failed: {res}")
            continue
        total_found += int(res.get("found", 0))
        for item in res.get("items", []):
            vid = str(item.get("id"))
            if vid and vid not in seen_ids:
                seen_ids.add(vid)
                item["matched_query"] = clean_queries[idx]
                merged_items.append(item)

    return {
        "found": max(total_found, len(merged_items)),
        "items": merged_items[:28],
    }


@app.get("/api/health")
async def health():
    return {"status": "ok", "service": "JobHunter AI v2"}


@app.get("/api/config")
async def get_config():
    g_key = settings.gemini_api_key
    masked_g = f"{g_key[:6]}...{g_key[-4:]}" if len(g_key) > 10 else ("Configured" if g_key else "")
    h_token = settings.hh_access_token
    masked_h = f"{h_token[:4]}...{h_token[-4:]}" if len(h_token) > 8 else ("Configured" if h_token else "")

    return {
        "has_gemini_key": bool(g_key),
        "masked_gemini_key": masked_g,
        "has_hh_token": bool(h_token),
        "masked_hh_token": masked_h,
        "user_agent": settings.user_agent,
    }


@app.post("/api/config")
async def update_config(req: ConfigUpdateRequest):
    settings.update_keys(gemini_key=req.gemini_api_key, hh_token=req.hh_access_token)
    return {"status": "success", "message": "Настройки успешно сохранены"}


@app.get("/api/areas")
async def get_areas():
    return KZ_AREAS


@app.post("/api/search")
async def search_vacancies(req: SearchRequest):
    try:
        data = await hh_service.search_vacancies(
            query=req.query,
            area=req.area,
            salary=req.salary,
            only_with_salary=req.only_with_salary,
            remote=req.remote,
            experience=req.experience,
            page=req.page,
            per_page=req.per_page,
        )
        return data
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ошибка поиска hh.kz: {str(e)}")


@app.post("/api/smart-search")
async def smart_search(req: SmartSearchRequest):
    if not req.user_query.strip():
        raise HTTPException(status_code=400, detail="Опишите, какую работу вы ищете")
    _ensure_gemini_key()

    try:
        intent = await ai_engine.parse_smart_search_intent(
            user_query=req.user_query,
            resume_profile=req.resume_profile,
        )
        area = str(intent.get("area") or req.default_area or "40")
        valid_area_ids = {a["id"] for a in KZ_AREAS}
        if area not in valid_area_ids:
            area = req.default_area or "40"

        salary = intent.get("salary")
        if isinstance(salary, (int, float)) and salary > 0:
            salary = int(salary)
        else:
            salary = None

        remote = bool(intent.get("remote", False))
        only_with_salary = bool(intent.get("only_with_salary", False))
        experience = intent.get("experience")
        if experience not in {"noExperience", "between1And3", "between3And6", "moreThan6"}:
            experience = None

        queries = intent.get("search_queries") or [req.user_query[:50]]
        hh_data = await _multi_query_hh_search(
            queries=queries,
            area=area,
            salary=salary,
            only_with_salary=only_with_salary,
            remote=remote,
            experience=experience,
        )

        items = hh_data.get("items", [])
        # If strict filters returned 0 items, retry broader search without salary/remote lock
        if not items and (salary or remote or experience):
            hh_data = await _multi_query_hh_search(
                queries=queries,
                area=area,
            )
            items = hh_data.get("items", [])

        scored_items = await ai_engine.score_vacancies_by_intent(
            user_query=req.user_query,
            intent_data=intent,
            vacancies=items,
            resume_profile=req.resume_profile,
        )

        return {
            "intent": {
                **intent,
                "applied_area": area,
                "applied_salary": salary,
                "applied_remote": remote,
            },
            "found": hh_data.get("found", len(scored_items)),
            "items": scored_items,
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Smart search error: {e}")
        raise HTTPException(status_code=500, detail=f"Ошибка умного поиска: {str(e)}")


@app.post("/api/career-pivot")
async def career_pivot_advice(req: CareerPivotRequest):
    if not req.current_role.strip() and not req.resume_profile:
        raise HTTPException(status_code=400, detail="Укажите текущую должность или загрузите резюме")
    _ensure_gemini_key()

    try:
        role_str = req.current_role.strip() or (req.resume_profile or {}).get("target_role", "Специалист")
        advice = await ai_engine.suggest_career_pivots(
            current_role=role_str,
            wishes=req.wishes,
            resume_profile=req.resume_profile,
        )
        return advice
    except Exception as e:
        logger.error(f"Career pivot error: {e}")
        raise HTTPException(status_code=500, detail=f"Ошибка подбора карьерных путей: {str(e)}")


@app.post("/api/career-pivot/search")
async def career_pivot_search(req: PivotVacancySearchRequest):
    _ensure_gemini_key()
    try:
        hh_data = await _multi_query_hh_search(
            queries=req.queries,
            area=req.area,
            salary=req.salary,
            remote=req.remote,
        )
        items = hh_data.get("items", [])
        intent_stub = {
            "must_haves": [req.pivot_context],
            "dealbreakers": [],
        }
        scored = await ai_engine.score_vacancies_by_intent(
            user_query=f"Карьерный переход: {req.pivot_context}. Оцени вакансию с точки зрения реальности входа для специалиста, меняющего сферу, с учетом переносимых навыков.",
            intent_data=intent_stub,
            vacancies=items,
            resume_profile=req.resume_profile,
        )
        return {
            "found": hh_data.get("found", len(scored)),
            "items": scored,
        }
    except Exception as e:
        logger.error(f"Pivot search error: {e}")
        raise HTTPException(status_code=500, detail=f"Ошибка поиска вакансий для перехода: {str(e)}")


@app.get("/api/vacancy/{vacancy_id}")
async def get_vacancy(vacancy_id: str):
    try:
        detail = await hh_service.get_vacancy_detail(vacancy_id)
        return detail
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ошибка загрузки вакансии {vacancy_id}: {str(e)}")


@app.post("/api/resume/analyze")
async def analyze_resume(req: ResumeAnalyzeRequest):
    if not req.resume_text.strip():
        raise HTTPException(status_code=400, detail="Текст резюме не может быть пустым")
    _ensure_gemini_key()

    try:
        profile = await ai_engine.analyze_resume(req.resume_text)
        return profile
    except Exception as e:
        logger.warning(f"Gemini resume analyze failed: {e}, falling back to heuristic profile")
        return ai_engine._fallback_resume_profile(req.resume_text)


def extract_text_from_file(content_bytes: bytes, filename: str) -> str:
    ext = filename.lower().split('.')[-1] if '.' in filename else ''
    text = ""

    if ext == "pdf":
        try:
            reader = pypdf.PdfReader(io.BytesIO(content_bytes))
            pages_text = []
            for page in reader.pages:
                extracted = page.extract_text() or ""
                if extracted.strip():
                    pages_text.append(extracted.strip())
            text = "\n\n".join(pages_text)
        except Exception as e:
            logger.error(f"Error parsing PDF with pypdf: {e}")

    elif ext in ["docx", "doc"]:
        try:
            doc = docx.Document(io.BytesIO(content_bytes))
            paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
            text = "\n".join(paragraphs)
        except Exception as e:
            logger.error(f"Error parsing DOCX: {e}")

    if not text.strip():
        for encoding in ["utf-8", "cp1251", "latin-1"]:
            try:
                decoded = content_bytes.decode(encoding)
                if decoded.strip():
                    text = decoded
                    break
            except Exception:
                continue

    return text.strip()


@app.post("/api/resume/upload")
async def upload_resume(file: UploadFile = File(...)):
    try:
        content_bytes = await file.read()
        filename = file.filename or "resume.pdf"
        text = extract_text_from_file(content_bytes, filename)

        if not text:
            raise HTTPException(
                status_code=400,
                detail="Не удалось извлечь текст из PDF/файла. Возможно, файл защищен паролем или содержит только отсканированные изображения."
            )

        _ensure_gemini_key()
        try:
            profile = await ai_engine.analyze_resume(text)
        except Exception as ai_err:
            logger.warning(f"AI resume analysis failed: {ai_err}, using heuristic fallback")
            profile = ai_engine._fallback_resume_profile(text)

        return {
            "profile": profile,
            "extracted_text": text,
            "filename": filename,
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in upload_resume: {e}")
        raise HTTPException(status_code=500, detail=f"Ошибка обработки резюме: {str(e)}")


@app.post("/api/score/batch")
async def score_batch(req: BatchScoreRequest):
    _ensure_gemini_key()
    try:
        scored = await ai_engine.score_vacancies_batch(req.resume_profile, req.vacancies)
        return {"items": scored}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ошибка скоринга вакансий: {str(e)}")


@app.post("/api/score/single")
async def score_single(req: SingleScoreRequest):
    _ensure_gemini_key()
    try:
        detail = await hh_service.get_vacancy_detail(req.vacancy_id)
        audit = await ai_engine.score_single_detailed(
            req.resume_profile,
            detail,
            search_context=req.search_context,
        )
        return {
            "vacancy": detail,
            "audit": audit,
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ошибка детального скоринга: {str(e)}")


@app.post("/api/vacancy/tailor-resume")
async def tailor_resume(req: TailorResumeRequest):
    _ensure_gemini_key()
    try:
        detail = await hh_service.get_vacancy_detail(req.vacancy_id)
        tailored = await ai_engine.tailor_resume_for_vacancy(
            resume_profile=req.resume_profile,
            resume_text=req.resume_text,
            vacancy_detail=detail,
            search_context=req.search_context,
        )
        return tailored
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ошибка адаптации резюме: {str(e)}")


@app.post("/api/vacancy/interview-prep")
async def interview_prep(req: InterviewPrepRequest):
    _ensure_gemini_key()
    try:
        detail = await hh_service.get_vacancy_detail(req.vacancy_id)
        prep = await ai_engine.generate_interview_prep(
            resume_profile=req.resume_profile,
            vacancy_detail=detail,
            search_context=req.search_context,
        )
        return prep
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ошибка генерации вопросов к интервью: {str(e)}")


@app.post("/api/vacancy/interview-evaluate")
async def interview_evaluate(req: InterviewEvalRequest):
    _ensure_gemini_key()
    if not req.user_answer.strip():
        raise HTTPException(status_code=400, detail="Введите ваш ответ для проверки")
    try:
        evaluation = await ai_engine.evaluate_interview_answer(
            question=req.question,
            user_answer=req.user_answer,
            vacancy_title=req.vacancy_title,
        )
        return evaluation
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ошибка проверки ответа: {str(e)}")


@app.post("/api/cover-letter")
async def generate_cover_letter(req: CoverLetterRequest):
    _ensure_gemini_key()
    try:
        detail = await hh_service.get_vacancy_detail(req.vacancy_id)
        letter = await ai_engine.generate_cover_letter(
            req.resume_profile,
            detail,
            search_context=req.search_context,
        )
        return {
            "vacancy_id": req.vacancy_id,
            "title": detail.get("title"),
            "company": detail.get("company"),
            "cover_letter": letter,
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ошибка генерации письма: {str(e)}")


frontend_dist = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "frontend", "dist"))
if os.path.exists(frontend_dist):
    assets_dir = os.path.join(frontend_dist, "assets")
    if os.path.exists(assets_dir):
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API endpoint not found")
        file_path = os.path.join(frontend_dist, full_path)
        if full_path and os.path.isfile(file_path):
            return FileResponse(file_path)
        return FileResponse(os.path.join(frontend_dist, "index.html"))


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
