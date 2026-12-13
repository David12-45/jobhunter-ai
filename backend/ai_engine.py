import json
import logging
import re
from typing import Any, Dict, List, Optional
import httpx

try:
    from backend.config import settings
except ImportError:
    from config import settings

logger = logging.getLogger("ai_engine")


class AIEngine:
    def __init__(self):
        # High-availability priority cascade
        self.candidate_models = [
            "gemini-2.5-flash",
            "gemini-2.5-flash-lite",
            "gemini-2.0-flash",
            "gemini-3-flash-preview",
            "gemini-3.1-flash-lite",
        ]

    def _get_api_key(self) -> str:
        return settings.gemini_api_key

    @staticmethod
    def _clean_and_parse_json(content: str) -> Any:
        content = content.strip()
        # Remove markdown code fences ```json ... ``` or ``` ... ```
        if content.startswith("```"):
            content = re.sub(r"^```(?:json)?\s*", "", content, flags=re.MULTILINE)
            content = re.sub(r"\s*```$", "", content, flags=re.MULTILINE).strip()
        try:
            return json.loads(content)
        except json.JSONDecodeError:
            # Try to match the outermost {...} or [...]
            m = re.search(r"(\{[\s\S]*\}|\[[\s\S]*\])", content)
            if m:
                try:
                    return json.loads(m.group(1))
                except Exception:
                    pass
            # Strip trailing commas before closing braces/brackets
            cleaned = re.sub(r",\s*([\]}])", r"\1", content)
            return json.loads(cleaned)

    async def _call_gemini_json(self, prompt: str, system_instruction: str = "") -> Dict[str, Any]:
        """
        Calls Gemini API with JSON output mode with multi-model fallback.
        """
        api_key = self._get_api_key()
        if not api_key:
            raise ValueError("GEMINI_API_KEY не установлен. Укажите ключ в настройках или в файле .env")

        # Keep prompt size within safe limits
        if len(prompt) > 25000:
            prompt = prompt[:25000] + "\n...[содержимое сокращено для соблюдения лимитов API]..."

        payload = {
            "contents": [
                {
                    "parts": [{"text": prompt}]
                }
            ],
            "generationConfig": {
                "temperature": 0.25,
                "responseMimeType": "application/json",
            }
        }

        if system_instruction:
            payload["systemInstruction"] = {
                "parts": [{"text": system_instruction}]
            }

        last_error = None
        timeout = httpx.Timeout(16.0, connect=5.0)
        async with httpx.AsyncClient(timeout=timeout) as client:
            for model_name in self.candidate_models:
                url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={api_key}"
                try:
                    resp = await client.post(url, json=payload)
                    if resp.status_code == 200:
                        data = resp.json()
                        candidates = data.get("candidates", [])
                        if not candidates:
                            logger.warning(f"Gemini {model_name} returned empty candidates, trying next model...")
                            continue
                        content = candidates[0].get("content", {}).get("parts", [{}])[0].get("text", "")
                        if not content:
                            logger.warning(f"Gemini {model_name} returned empty text, trying next model...")
                            continue
                        return self._clean_and_parse_json(content)
                    else:
                        last_error = f"{model_name} (HTTP {resp.status_code}): {resp.text[:180]}"
                        logger.warning(f"Gemini {model_name} failed ({resp.status_code}), trying next model...")
                except Exception as e:
                    last_error = f"{model_name} exception: {e}"
                    logger.warning(f"Gemini {model_name} exception: {e}, trying next model...")

        raise RuntimeError(f"Все модели Gemini временно недоступны: {last_error}")

    async def _call_gemini_text(self, prompt: str, system_instruction: str = "") -> str:
        """
        Calls Gemini API for text response (e.g. Cover letter) with multi-model fallback.
        """
        api_key = self._get_api_key()
        if not api_key:
            raise ValueError("GEMINI_API_KEY не установлен. Укажите ключ в настройках или в файле .env")

        if len(prompt) > 25000:
            prompt = prompt[:25000] + "\n...[сокращено]..."

        payload = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {
                "temperature": 0.7,
            }
        }
        if system_instruction:
            payload["systemInstruction"] = {"parts": [{"text": system_instruction}]}

        last_error = None
        timeout = httpx.Timeout(16.0, connect=5.0)
        async with httpx.AsyncClient(timeout=timeout) as client:
            for model_name in self.candidate_models:
                url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={api_key}"
                try:
                    resp = await client.post(url, json=payload)
                    if resp.status_code == 200:
                        data = resp.json()
                        candidates = data.get("candidates", [])
                        if candidates:
                            text = candidates[0].get("content", {}).get("parts", [{}])[0].get("text", "").strip()
                            if text:
                                return text
                    else:
                        last_error = f"{model_name} (HTTP {resp.status_code}): {resp.text[:180]}"
                except Exception as e:
                    last_error = f"{model_name} exception: {e}"

        raise RuntimeError(f"Все модели Gemini вернули ошибку: {last_error}")

    @staticmethod
    def _fallback_resume_profile(resume_text: str) -> Dict[str, Any]:
        """Heuristic fallback profile if AI API is temporarily unavailable."""
        lines = [line.strip() for line in resume_text.splitlines() if line.strip()]
        first_line = lines[0] if lines else "Соискатель"

        known_skills = [
            "Python", "JavaScript", "TypeScript", "React", "Vue", "Angular", "Node.js",
            "FastAPI", "Django", "Flask", "SQL", "PostgreSQL", "MySQL", "MongoDB",
            "Docker", "Kubernetes", "Git", "CI/CD", "Linux", "AWS", "Figma", "UI/UX",
            "1C", "1С", "Excel", "Data Analysis", "Pandas", "Scrum", "Agile", "QA",
            "Manual Testing", "Automation", "Java", "Kotlin", "Swift", "Flutter",
            "C#", ".NET", "PHP", "Laravel", "Sales", "B2B", "Маркетинг", "SMM"
        ]
        found_skills = []
        for s in known_skills:
            if re.search(rf"\b{re.escape(s)}\b", resume_text, re.IGNORECASE):
                found_skills.append(s)

        role = "Специалист"
        for line in lines[:8]:
            if any(k in line.lower() for k in ["склад", "кладовщик", "логист", "developer", "разработчик", "инженер", "engineer", "дизайнер", "designer", "менеджер", "manager", "аналитик", "analyst", "бухгалтер", "юрист", "маркетолог", "администратор", "продавец", "кассир", "водитель"]):
                role = line[:50].strip()
                break

        primary_query = f"{role} {found_skills[0]}" if found_skills else role
        return {
            "candidate_name": first_line[:40],
            "target_role": role,
            "primary_search_query": primary_query,
            "detected_city": "Алматы" if "алмат" in resume_text.lower() else ("Астана" if "астан" in resume_text.lower() else None),
            "level": "Middle" if ("middle" in resume_text.lower() or "3 год" in resume_text.lower()) else ("Senior" if "senior" in resume_text.lower() else "Junior"),
            "years_of_experience": "1-3 года",
            "skills": found_skills or ["Коммуникация", "Командная работа", "Самостоятельность"],
            "soft_skills": ["Ответственность", "Внимательность к деталям", "Быстрая обучаемость"],
            "summary": f"Кандидат на позицию {role} с опытом работы и подтвержденными навыками.",
            "recommended_search_queries": [primary_query, role, f"{role} удаленно"]
        }

    async def analyze_resume(self, resume_text: str) -> Dict[str, Any]:
        """
        Analyzes resume text and extracts structured profile.
        """
        clean_text = resume_text[:14000].strip()
        prompt = f"""
Проанализируй текст резюме кандидата и верни JSON объект следующей структуры:
{{
  "candidate_name": "Имя кандидата или 'Соискатель'",
  "target_role": "Точная реальная должность из резюме (например: Заведующий складом, Бухгалтер, Менеджер по продажам, Python developer)",
  "primary_search_query": "Самый емкий поисковый запрос для hh.kz (1-3 слова реальной профессии)",
  "detected_city": "Город в Казахстане (Алматы, Астана, Шымкент, Караганда и др.), если упоминается в резюме, иначе null",
  "level": "Junior | Middle | Senior | Руководитель",
  "years_of_experience": "Примерное количество лет (число или строка)",
  "skills": ["список", "ключевых", "hard skills", "и навыков строго из резюме"],
  "soft_skills": ["список", "soft skills"],
  "summary": "Краткое профессиональное резюме в 2-3 предложениях",
  "recommended_search_queries": ["3-5 наиболее подходящих поисковых запросов для hh.kz"]
}}

ТЕКСТ РЕЗЮМЕ:
{clean_text}
"""
        system = "Ты — опытный профессиональный HR-эксперт платформы hh.kz. Ты анализируешь соискателей любых специальностей (склад, логистика, продажи, производство, бухгалтерия, IT, медицина и др.). Никогда не выдумывай IT-профессии, если человек работает в другой сфере."
        try:
            return await self._call_gemini_json(prompt, system)
        except Exception as e:
            logger.error(f"Error in Gemini analyze_resume: {e}. Using fallback heuristic profile.")
            return self._fallback_resume_profile(clean_text)

    async def parse_smart_search_intent(
        self,
        user_query: str,
        resume_profile: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """
        Translates natural language job wishes into structured hh.kz search queries and filters.
        """
        resume_ctx = ""
        if resume_profile:
            resume_ctx = f"""
ДОПОЛНИТЕЛЬНЫЙ КОНТЕКСТ ИЗ РЕЗЮМЕ ПОЛЬЗОВАТЕЛЯ (используй только если запрос пользователя не противоречит ему):
- Текущая роль: {resume_profile.get('target_role', '')} ({resume_profile.get('level', '')})
- Навыки: {', '.join(resume_profile.get('skills', [])[:15])}
"""

        prompt = f"""
Пользователь описывает свободным языком, какую работу он хочет найти на hh.kz.
Преобразуй его пожелания в оптимальные поисковые параметры для HeadHunter Казахстан.

ЗАПРОС ПОЛЬЗОВАТЕЛЯ:
"{user_query}"
{resume_ctx}

СПРАВОЧНИК КОДОВ РЕГИОНОВ КАЗАХСТАНА (area):
- "40" — Весь Казахстан (по умолчанию, если город явно не назван)
- "160" — Алматы
- "159" — Астана
- "185" — Шымкент
- "187" — Караганда
- "190" — Актобе
- "189" — Атырау
- "193" — Павлодар
- "197" — Усть-Каменогорск
- "192" — Костанай

СПРАВОЧНИК ОПЫТА (experience):
- null — не указан / любой
- "noExperience" — без опыта / стажер / начинающий
- "between1And3" — от 1 до 3 лет (Junior+/Middle)
- "between3And6" — от 3 до 6 лет (Middle+/Senior)
- "moreThan6" — более 6 лет

Верни строго JSON объект:
{{
  "search_queries": [
    "1-3 коротких и точных поисковых запроса для строки поиска hh.kz (только названия должностей или ключевых навыков, БЕЗ слов 'удаленно', 'высокая зп', 'без звонков' — чтобы поиск hh.kz нашел максимум релевантных вакансий)"
  ],
  "area": "код региона из справочника (например '40', '160', '159') или null, если не указан",
  "salary": null, // число в тенге (KZT), если пользователь указал желаемую зарплату (если указал в тыс., например '700к' -> 700000; если в USD, умножь на 480), иначе null
  "only_with_salary": false, // true только если пользователь строго требует вакансии с указанной зарплатой
  "remote": false, // true если пользователь явно просит удаленку / remote / из дома
  "experience": null, // код опыта из справочника или null
  "intent_summary": "Краткое резюме в 1 предложении: как ИИ понял цель поиска",
  "must_haves": ["ключевые пожелания пользователя"],
  "dealbreakers": ["чего пользователь хочет избежать (например: холодные звонки, переработки, офис)"]
}}
"""
        system = "Ты — интеллектуальный поисковый агент hh.kz. Формируй емкие запросы (2-3 слова), которые реально находят вакансии в поиске HeadHunter, а все дополнительные условия выноси в фильтры и критерии оценки."
        try:
            return await self._call_gemini_json(prompt, system)
        except Exception as e:
            logger.error(f"Error in parse_smart_search_intent: {e}. Using fallback.")
            return {
                "search_queries": [user_query.strip()[:40]],
                "area": "40",
                "salary": None,
                "only_with_salary": False,
                "remote": any(w in user_query.lower() for w in ["удал", "remote", "дома"]),
                "experience": None,
                "intent_summary": f"Поиск вакансий по запросу: {user_query}",
                "must_haves": [user_query],
                "dealbreakers": []
            }

    async def score_vacancies_by_intent(
        self,
        user_query: str,
        intent_data: Dict[str, Any],
        vacancies: List[Dict[str, Any]],
        resume_profile: Optional[Dict[str, Any]] = None,
    ) -> List[Dict[str, Any]]:
        """
        Scores vacancies primarily against the user's natural language request / career transition goal,
        optionally enriched with resume skills.
        """
        if not vacancies:
            return []

        vac_payload = []
        for v in vacancies[:24]:
            vac_payload.append({
                "id": str(v.get("id")),
                "title": v.get("title", ""),
                "company": v.get("company", ""),
                "area": v.get("area", ""),
                "salary": v.get("salary", ""),
                "schedule": v.get("schedule", ""),
                "experience": v.get("experience", ""),
                "requirement": (v.get("requirement") or "")[:220],
                "responsibility": (v.get("responsibility") or "")[:220],
            })

        resume_info = ""
        if resume_profile:
            resume_info = f"""
БЭКГРАУНД СОИСКАТЕЛЯ (из резюме):
- Текущая роль: {resume_profile.get('target_role', '')} ({resume_profile.get('level', '')})
- Навыки: {', '.join(resume_profile.get('skills', [])[:15])}
"""

        prompt = f"""
Оцени каждую вакансию с hh.kz на соответствие пожеланиям соискателя.

ЧЕГО ХОЧЕТ СОИСКАТЕЛЬ:
"{user_query}"
- Главные критерии: {', '.join(intent_data.get('must_haves', []))}
- Стоп-факторы (чего избегать): {', '.join(intent_data.get('dealbreakers', []))}
{resume_info}

ВАКАНСИИ ДЛЯ ОЦЕНКИ:
{json.dumps(vac_payload, ensure_ascii=False, indent=2)}

Правила оценки:
1. Если в вакансии явно присутствуют стоп-факторы пользователя (dealbreakers), снижай score ниже 35%.
2. Учитывай не только прямое совпадение должности, но и переносимые навыки (transferable skills) и смысловую близость к запросу пользователя.

Верни строго JSON объект:
{{
  "results": [
    {{
      "id": "id вакансии",
      "score": 88,
      "fit_level": "Идеально (90-100%) | Высокое (75-89%) | Среднее (50-74%) | Низкое (<50%)",
      "matched_skills": ["что совпадает с желаниями или навыками (2-4 тега)"],
      "missing_skills": ["возможные минусы, риски или недостающие навыки (0-3 тега)"],
      "verdict": "Живое объяснение на 1-2 предложения: почему эта вакансия подходит (или не подходит) под запрос пользователя",
      "interview_tip": "Короткий совет как подать себя на эту роль"
    }}
  ]
}}
"""
        system = "Ты — персональный ИИ-карьерный консультант. Оценивай вакансии глазами интересов кандидата."
        try:
            data = await self._call_gemini_json(prompt, system)
            results = data.get("results", [])
            res_by_id = {str(r.get("id")): r for r in results if r.get("id")}

            scored = []
            for v in vacancies:
                v_copy = dict(v)
                info = res_by_id.get(str(v.get("id")))
                if info:
                    v_copy["ai_score"] = info.get("score", 55)
                    v_copy["fit_level"] = info.get("fit_level", "Среднее")
                    v_copy["matched_skills"] = info.get("matched_skills", [])
                    v_copy["missing_skills"] = info.get("missing_skills", [])
                    v_copy["verdict"] = info.get("verdict", "")
                    v_copy["interview_tip"] = info.get("interview_tip", "")
                else:
                    v_copy["ai_score"] = 50
                    v_copy["fit_level"] = "Базовое совпадение"
                    v_copy["matched_skills"] = []
                    v_copy["missing_skills"] = []
                    v_copy["verdict"] = ""
                    v_copy["interview_tip"] = ""
                scored.append(v_copy)

            scored.sort(key=lambda x: x.get("ai_score", 0), reverse=True)
            return scored
        except Exception as e:
            logger.error(f"Intent scoring error: {e}")
            return vacancies

    async def suggest_career_pivots(
        self,
        current_role: str,
        wishes: str = "",
        resume_profile: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """
        Analyzes current experience/role and suggests realistic, high-potential career transition paths
        with transferable skills and direct hh.kz search queries.
        """
        resume_ctx = ""
        if resume_profile:
            resume_ctx = f"""
ДАННЫЕ ИЗ РЕЗЮМЕ:
- Текущая роль: {resume_profile.get('target_role', '')} ({resume_profile.get('level', '')})
- Опыт: {resume_profile.get('years_of_experience', '')}
- Навыки: {', '.join(resume_profile.get('skills', []))}
- Soft skills: {', '.join(resume_profile.get('soft_skills', []))}
- О себе: {resume_profile.get('summary', '')}
"""

        prompt = f"""
Кандидат хочет сменить сферу деятельности / профессию на рынке труда Казахстана (hh.kz).
Проанализируй его текущую должность и пожелания, выяви сильные переносимые навыки (transferable skills) и предложи 4 реалистичных, востребованных направления для карьерного перехода (от самого быстрого/смежного до более амбициозного).

ТЕКУЩАЯ ДОЛЖНОСТЬ / ОПЫТ КАНДИДАТА:
"{current_role}"

ПОЖЕЛАНИЯ К НОВОЙ СФЕРЕ:
"{wishes or 'Хочу интересную перспективную работу с хорошим доходом, где пригодится мой прошлый опыт'}"
{resume_ctx}

Верни строго JSON объект следующей структуры:
{{
  "analysis_summary": "Поддерживающий и конкретный разбор (2-3 предложения): в чем главная суперсила кандидата и какой опыт он может выгодно 'продать' в новой сфере",
  "core_transferable_skills": ["4-6 главных переносимых навыков кандидата"],
  "tracks": [
    {{
      "id": "track_1",
      "role_title": "Название новой должности (например: Бизнес-аналитик / Customer Success Manager / Product Operations)",
      "hh_query": "Точный поисковый запрос для hh.kz (2-3 слова, чтобы гарантированно находились вакансии)",
      "alternative_queries": ["еще 2 синонимичных запроса для hh.kz"],
      "match_potential": 88, // процент близости и реалистичности перехода (50-95)
      "difficulty": "Быстрый вход (1-2 мес) | Плавный переход (2-4 мес) | С дообучением (4-6 мес)",
      "salary_range_kz": "Реалистичная вилка на hh.kz в тенге (например: 450 000 – 850 000 ₸)",
      "why_it_fits": "Почему эта роль отлично подходит с учетом прошлого опыта (2 предложения)",
      "transferable_skills": ["какие текущие навыки пригодятся сразу"],
      "skills_to_learn": ["2-4 конкретных навыка/инструмента, которые стоит быстро подтянуть"],
      "first_step_tip": "Конкретный первый шаг: как переупаковать резюме под эту роль уже сегодня"
    }}
  ]
}}
"""
        system = "Ты — топовый карьерный стратег и эксперт по профориентации взрослых специалистов в Казахстане и СНГ. Предлагай практичные, востребованные на hh.kz профессии."
        try:
            return await self._call_gemini_json(prompt, system)
        except Exception as e:
            logger.error(f"Error in suggest_career_pivots: {e}. Using fallback.")
            return {
                "analysis_summary": f"На основе вашего опыта '{current_role}' можно выгодно перейти в смежные востребованные роли на рынке Казахстана.",
                "core_transferable_skills": ["Управление задачами", "Коммуникация с клиентами/командой", "Решение проблем", "Аналитическое мышление"],
                "tracks": [
                    {
                        "id": "track_1",
                        "role_title": f"Менеджер проектов / Coordinator ({current_role})",
                        "hh_query": "Project Manager",
                        "alternative_queries": ["Координатор проектов", "Account Manager"],
                        "match_potential": 85,
                        "difficulty": "Быстрый вход (1-2 мес)",
                        "salary_range_kz": "400 000 – 750 000 ₸",
                        "why_it_fits": "Ваш практический опыт позволит быстро организовать рабочие процессы и координировать команду.",
                        "transferable_skills": ["Организация работы", "Коммуникация", "Ответственность"],
                        "skills_to_learn": ["Agile / Scrum", "Jira / Notion"],
                        "first_step_tip": "Сделайте упор в резюме на успешно доведенные до конца проекты и результаты."
                    },
                    {
                        "id": "track_2",
                        "role_title": "Бизнес-аналитик / Аналитик данных",
                        "hh_query": "Бизнес-аналитик",
                        "alternative_queries": ["Business Analyst", "Data Analyst"],
                        "match_potential": 78,
                        "difficulty": "Плавный переход (2-4 мес)",
                        "salary_range_kz": "450 000 – 900 000 ₸",
                        "why_it_fits": "Глубокое понимание предметной области ускоряет сбор требований и анализ бизнес-процессов.",
                        "transferable_skills": ["Анализ данных", "Понимание процессов"],
                        "skills_to_learn": ["SQL", "BPMN / Visio", "Excel продвинутый"],
                        "first_step_tip": "Опишите в опыте, как вы анализировали показатели и улучшали процессы."
                    }
                ]
            }

    async def score_vacancies_batch(self, resume_summary: Dict[str, Any], vacancies: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """
        Scores a list of vacancies against the candidate resume.
        """
        if not vacancies:
            return []

        vac_payload = []
        for v in vacancies[:24]:
            vac_payload.append({
                "id": str(v.get("id")),
                "title": v.get("title", ""),
                "company": v.get("company", ""),
                "salary": v.get("salary", ""),
                "requirement": (v.get("requirement") or "")[:200],
                "responsibility": (v.get("responsibility") or "")[:200],
            })

        prompt = f"""
Оцени степень соответствия соискателя каждой из предложенных вакансий с hh.kz.

ПРОФИЛЬ СОИСКАТЕЛЯ:
- Должность: {resume_summary.get('target_role', '')} ({resume_summary.get('level', '')})
- Опыт: {resume_summary.get('years_of_experience', '')}
- Ключевые навыки: {', '.join(resume_summary.get('skills', []))}
- Кратко: {resume_summary.get('summary', '')}

СПИСОК ВАКАНСИЙ ДЛЯ ОЦЕНКИ:
{json.dumps(vac_payload, ensure_ascii=False, indent=2)}

Верни строго JSON объект с полем "results" — массивом оценок для КАЖДОЙ вакансии (строго по id):
{{
  "results": [
    {{
      "id": "id вакансии",
      "score": 85,
      "fit_level": "Идеально (90-100%) | Высокое (75-89%) | Среднее (50-74%) | Низкое (<50%)",
      "matched_skills": ["навыки из резюме, которые требуются в вакансии"],
      "missing_skills": ["требования вакансии, которых нет в резюме"],
      "verdict": "Краткое заключение на 1-2 предложения, почему подходит или не подходит",
      "interview_tip": "Один ценный совет кандидату перед откликом/собеседованием"
    }}
  ]
}}
"""
        system = "Ты — честный и объективный AI-рекрутер. Тщательно сопоставляй требования вакансии и навыки кандидата. Оценки должны быть реалистичными."
        try:
            data = await self._call_gemini_json(prompt, system)
            results = data.get("results", [])
            res_by_id = {str(r.get("id")): r for r in results if r.get("id")}

            scored_vacancies = []
            for v in vacancies:
                v_copy = dict(v)
                score_info = res_by_id.get(str(v.get("id")))
                if score_info:
                    v_copy["ai_score"] = score_info.get("score", 50)
                    v_copy["fit_level"] = score_info.get("fit_level", "Среднее")
                    v_copy["matched_skills"] = score_info.get("matched_skills", [])
                    v_copy["missing_skills"] = score_info.get("missing_skills", [])
                    v_copy["verdict"] = score_info.get("verdict", "")
                    v_copy["interview_tip"] = score_info.get("interview_tip", "")
                else:
                    v_copy["ai_score"] = 50
                    v_copy["fit_level"] = "Не оценено"
                    v_copy["matched_skills"] = []
                    v_copy["missing_skills"] = []
                    v_copy["verdict"] = ""
                    v_copy["interview_tip"] = ""
                scored_vacancies.append(v_copy)

            scored_vacancies.sort(key=lambda x: x.get("ai_score", 0), reverse=True)
            return scored_vacancies
        except Exception as e:
            logger.error(f"Batch scoring error: {e}")
            for v in vacancies:
                v["ai_score"] = 50
                v["fit_level"] = "Ошибка оценки"
                v["matched_skills"] = []
                v["missing_skills"] = []
                v["verdict"] = f"Не удалось выполнить скоринг: {e}"
                v["interview_tip"] = ""
            return vacancies

    async def score_single_detailed(
        self,
        resume_profile: Optional[Dict[str, Any]],
        vacancy_detail: Dict[str, Any],
        search_context: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Performs in-depth analysis of a single vacancy, including Green/Red flags and Salary negotiation tips.
        Works both with a full resume or with a Smart Search / Career Pivot context.
        """
        candidate_block = ""
        if resume_profile:
            candidate_block = f"""
ПРОФИЛЬ КАНДИДАТА:
- Должность: {resume_profile.get('target_role', '')} ({resume_profile.get('level', '')})
- Опыт: {resume_profile.get('years_of_experience', '')}
- Ключевые навыки: {', '.join(resume_profile.get('skills', []))}
- Резюме / О себе: {resume_profile.get('summary', '')}
"""
        if search_context:
            candidate_block += f"\nКОНТЕКСТ ПОИСКА / ПОЖЕЛАНИЯ КАНДИДАТА:\n{search_context}\n"
        if not candidate_block:
            candidate_block = "Кандидат рассматривает данную вакансию без загруженного резюме. Проанализируй саму вакансию, её адекватность, плюсы и подводные камни."

        prompt = f"""
Проведи глубокий экспертный аудит вакансии с hh.kz (включая радар зеленых и красных флагов работодателя, как в топовых AI-сервисах Otta и Jobright).

{candidate_block}

ДЕТАЛИ ВАКАНСИИ:
- Название: {vacancy_detail.get('title', '')}
- Компания: {vacancy_detail.get('company', '')}
- Зарплата: {vacancy_detail.get('salary', '')}
- Опыт: {vacancy_detail.get('experience', '')}
- Требуемые навыки (HH теги): {', '.join(vacancy_detail.get('skills', []))}
- Полное описание:
{vacancy_detail.get('description', '')[:3200]}

Верни строго JSON объект:
{{
  "score": 85, // 0-100% соответствия (или оценка привлекательности вакансии, если резюме нет)
  "fit_level": "Идеально (90-100%) | Высокое (75-89%) | Среднее (50-74%) | Низкое (<50%)",
  "matched_skills": ["совпадающие или переносимые навыки / плюсы"],
  "missing_skills": ["недостающие требования, которые стоит подтянуть"],
  "green_flags": ["2-4 зеленых флага в тексте вакансии (прозрачные задачи, адекватный стек, ДМС/бонусы, понятный рост)"],
  "red_flags": ["0-3 красных флага или скрытых риска (размытые обязанности, 'человек-оркестр', токсичные формулировки, переработки); пустой массив если всё отлично"],
  "verdict": "Подробный аргументированный вердикт (3-4 предложения)",
  "interview_prep_advice": "Конкретная рекомендация: на чем сделать акцент в разговоре с HR",
  "salary_negotiation_tip": "Совет по зарплатным ожиданиям и торгу для этой позиции в Казахстане"
}}
"""
        system = "Ты — старший технический рекрутер и защитник интересов кандидата. Внимательно читай между строк описания вакансий."
        return await self._call_gemini_json(prompt, system)

    async def tailor_resume_for_vacancy(
        self,
        resume_profile: Optional[Dict[str, Any]],
        resume_text: str,
        vacancy_detail: Dict[str, Any],
        search_context: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Rewrites candidate's headline, summary, and achievement bullets tailored specifically to this job (Teal / Careerflow style).
        """
        candidate_info = ""
        if resume_text:
            candidate_info += f"ИСХОДНЫЙ ТЕКСТ РЕЗЮМЕ:\n{resume_text[:2500]}\n"
        elif resume_profile:
            candidate_info += f"ПРОФИЛЬ:\nРоль: {resume_profile.get('target_role')}, Навыки: {', '.join(resume_profile.get('skills', []))}, О себе: {resume_profile.get('summary')}\n"
        if search_context:
            candidate_info += f"КОНТЕКСТ / ЦЕЛЬ ПЕРЕХОДА:\n{search_context}\n"

        prompt = f"""
Адаптируй резюме кандидата специально под целевую вакансию на hh.kz, чтобы пройти ATS-фильтры и зацепить рекрутера за 6 секунд.
Если кандидат меняет профессию — грамотно переформулируй его прошлый опыт через переносимые навыки (transferable skills), не выдумывая несуществующих мест работы.

{candidate_info or 'Соискатель без загруженного резюме — создай идеальный шаблон формулировок под эту вакансию.'}

ЦЕЛЕВАЯ ВАКАНСИЯ:
- Должность: {vacancy_detail.get('title', '')} в {vacancy_detail.get('company', '')}
- Ключевые теги: {', '.join(vacancy_detail.get('skills', []))}
- Описание:
{vacancy_detail.get('description', '')[:2200]}

Верни строго JSON объект:
{{
  "tailored_headline": "Идеальный заголовок резюме для hh.kz под эту вакансию",
  "tailored_summary": "Продающий блок 'О себе' (3-4 предложения), заточенный под задачи этой компании",
  "rewritten_bullets": [
    "4-5 сильных пунктов опыта (буллитов) по формуле 'Действие + Инструмент + Измеримый результат', адаптированных под язык вакансии"
  ],
  "ats_keywords_to_add": ["6-10 точных ключевых слов из вакансии, которые нужно добавить в блок 'Ключевые навыки' на hh.kz"],
  "pivot_framing_tip": "Совет: как объяснить свой опыт в резюме именно для этой роли"
}}
"""
        system = "Ты — эксперт по составлению резюме (CV Writer) и ATS-оптимизации на hh.kz."
        return await self._call_gemini_json(prompt, system)

    async def generate_interview_prep(
        self,
        resume_profile: Optional[Dict[str, Any]],
        vacancy_detail: Dict[str, Any],
        search_context: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Generates 5 targeted interview questions with winning strategies and sample answers.
        """
        candidate_ctx = ""
        if resume_profile:
            candidate_ctx = f"Кандидат: {resume_profile.get('target_role')} ({resume_profile.get('level')}), навыки: {', '.join(resume_profile.get('skills', [])[:12])}."
        if search_context:
            candidate_ctx += f" Контекст/цель: {search_context}"

        prompt = f"""
Подготовь кандидата к собеседованию на конкретную вакансию с hh.kz.
Сгенерируй 5 самых вероятных и каверзных вопросов (технических, кейсовых и поведенческих; если кандидат меняет сферу — обязательно включи вопрос про мотивацию перехода и нехватку прямого опыта).

{candidate_ctx}

ВАКАНСИЯ:
- Должность: {vacancy_detail.get('title', '')} ({vacancy_detail.get('company', '')})
- Требования: {', '.join(vacancy_detail.get('skills', []))}
- Описание:
{vacancy_detail.get('description', '')[:2000]}

Верни строго JSON объект:
{{
  "questions": [
    {{
      "id": 1,
      "category": "Опыт и мотивация | Кейс по задачам | Проверка навыков | Каверзный вопрос",
      "question": "Точная формулировка вопроса интервьюера",
      "why_asked": "Что на самом деле проверяет рекрутер этим вопросом",
      "winning_strategy": "Как правильно построить ответ (2 предложения)",
      "sample_answer": "Пример сильного, живого ответа от первого лица"
    }}
  ]
}}
"""
        system = "Ты — нанимающий менеджер и карьерный коуч. Готовь кандидата к реальным собеседованиям."
        return await self._call_gemini_json(prompt, system)

    async def evaluate_interview_answer(
        self,
        question: str,
        user_answer: str,
        vacancy_title: str,
    ) -> Dict[str, Any]:
        """
        Evaluates candidate's practice answer in the interactive mock interview simulator.
        """
        prompt = f"""
Оцени ответ кандидата на тренировочном собеседовании на позицию "{vacancy_title}".

ВОПРОС ИНТЕРВЬЮЕРА:
"{question}"

ОТВЕТ КАНДИДАТА:
"{user_answer}"

Верни строго JSON объект:
{{
  "score": 8, // оценка от 1 до 10
  "verdict": "Краткая обратная связь (1-2 предложения)",
  "strengths": ["что прозвучало убедительно"],
  "improvements": ["что стоит усилить или убрать"],
  "polished_answer": "Улучшенная версия ответа кандидата с сохранением его мысли, но более структурно (по методу STAR)"
}}
"""
        system = "Ты — доброжелательный, но требовательный AI-тренер по собеседованиям."
        return await self._call_gemini_json(prompt, system)

    async def generate_cover_letter(
        self,
        resume_profile: Optional[Dict[str, Any]],
        vacancy_detail: Dict[str, Any],
        search_context: Optional[str] = None,
    ) -> str:
        """
        Generates a tailored, professional cover letter ready to submit on hh.kz.
        Supports both resume-based and smart-search / career-pivot candidates.
        """
        profile_block = ""
        if resume_profile:
            profile_block = f"""
ДАННЫЕ СОИСКАТЕЛЯ:
- Имя: {resume_profile.get('candidate_name', 'Соискатель')}
- Должность и грейд: {resume_profile.get('target_role', '')} ({resume_profile.get('level', '')})
- Стек и навыки: {', '.join(resume_profile.get('skills', []))}
- Опыт: {resume_profile.get('years_of_experience', '')}
- О себе: {resume_profile.get('summary', '')}
"""
        else:
            profile_block = "ДАННЫЕ СОИСКАТЕЛЯ: Мотивированный специалист (резюме прикреплено в профиле hh.kz)."

        if search_context:
            profile_block += f"\nДОПОЛНИТЕЛЬНЫЙ КОНТЕКСТ / ЦЕЛЬ СОИСКАТЕЛЯ:\n{search_context}\n"

        prompt = f"""
Напиши убедительное, персонализированное и профессиональное сопроводительное письмо для отклика на вакансию на hh.kz.

ДАННЫЕ ВАКАНСИИ:
- Должность: {vacancy_detail.get('title', '')}
- Компания: {vacancy_detail.get('company', '')}
- Требования и стек: {', '.join(vacancy_detail.get('skills', []))}
- Описание вакансии (фрагмент):
{vacancy_detail.get('description', '')[:1500]}

{profile_block}

ТРЕБОВАНИЯ К ПИСЬМУ:
1. Тон: уверенный, уважительный, живой, без банальных штампов ("Доброго времени суток", "Меня заинтересовала ваша вакансия...").
2. Объем: компактный (3-4 небольших абзаца), который рекрутер прочитает за 25 секунд.
3. Если соискатель меняет сферу деятельности — убедительно покажи, как его прошлый бэкграунд и переносимые навыки помогут быстрее принести пользу компании.
4. Закончи конкретным призывом к диалогу на интервью.
5. Пиши на русском языке.
"""
        system = "Ты — профессиональный карьерный коуч. Пиши живые, убедительные сопроводительные письма с высокой конверсией в приглашения."
        return await self._call_gemini_text(prompt, system)


ai_engine = AIEngine()
