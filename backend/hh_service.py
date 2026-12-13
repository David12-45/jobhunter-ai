import re
import json
import logging
import urllib.parse
from typing import Any, Dict, List, Optional
import httpx
from bs4 import BeautifulSoup

try:
    from backend.config import settings
except ImportError:
    from config import settings

logger = logging.getLogger("hh_service")

KZ_AREAS = [
    {"id": "40", "name": "Весь Казахстан"},
    {"id": "160", "name": "Алматы"},
    {"id": "159", "name": "Астана"},
    {"id": "185", "name": "Шымкент"},
    {"id": "187", "name": "Караганда"},
    {"id": "190", "name": "Актобе"},
    {"id": "189", "name": "Атырау"},
    {"id": "193", "name": "Павлодар"},
    {"id": "197", "name": "Усть-Каменогорск"},
    {"id": "192", "name": "Костанай"},
]


class HeadHunterService:
    def __init__(self):
        self.base_url = "https://hh.kz"
        self.api_url = "https://api.hh.ru"

    def _get_headers(self) -> Dict[str, str]:
        headers = {
            "User-Agent": settings.user_agent,
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
            "Accept-Language": "ru-RU,ru;q=0.9,en-US;q=0.8,en;q=0.7,kk;q=0.6",
            "Cache-Control": "no-cache",
        }
        if settings.hh_access_token:
            headers["Authorization"] = f"Bearer {settings.hh_access_token}"
        return headers

    async def search_vacancies(
        self,
        query: str,
        area: str = "40",
        salary: Optional[int] = None,
        only_with_salary: bool = False,
        remote: bool = False,
        experience: Optional[str] = None,
        page: int = 0,
        per_page: int = 20,
    ) -> Dict[str, Any]:
        """
        Searches vacancies on hh.kz.
        If official OAuth token is available, tries official API.
        Otherwise uses direct hh.kz search parser.
        """
        if settings.hh_access_token:
            try:
                res = await self._search_via_api(
                    query=query,
                    area=area,
                    salary=salary,
                    only_with_salary=only_with_salary,
                    remote=remote,
                    experience=experience,
                    page=page,
                    per_page=per_page,
                )
                if res and res.get("items"):
                    return res
            except Exception as e:
                logger.warning(f"Official API search failed, falling back to web parser: {e}")

        return await self._search_via_web(
            query=query,
            area=area,
            salary=salary,
            only_with_salary=only_with_salary,
            remote=remote,
            experience=experience,
            page=page,
        )

    async def _search_via_api(
        self,
        query: str,
        area: str,
        salary: Optional[int],
        only_with_salary: bool,
        remote: bool,
        experience: Optional[str],
        page: int,
        per_page: int,
    ) -> Dict[str, Any]:
        params: Dict[str, Any] = {
            "text": query,
            "area": area,
            "page": page,
            "per_page": per_page,
        }
        if salary:
            params["salary"] = salary
        if only_with_salary:
            params["only_with_salary"] = "true"
        if remote:
            params["schedule"] = "remote"
        if experience:
            params["experience"] = experience

        headers = self._get_headers()
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.get(f"{self.api_url}/vacancies", params=params, headers=headers)
            resp.raise_for_status()
            data = resp.json()

            items = []
            for item in data.get("items", []):
                sal = item.get("salary")
                sal_str = "З/п не указана"
                if sal:
                    f = sal.get("from")
                    t = sal.get("to")
                    c = sal.get("currency", "KZT")
                    if f and t:
                        sal_str = f"{f:,} – {t:,} {c}".replace(",", " ")
                    elif f:
                        sal_str = f"от {f:,} {c}".replace(",", " ")
                    elif t:
                        sal_str = f"до {t:,} {c}".replace(",", " ")

                items.append({
                    "id": item.get("id"),
                    "title": item.get("name"),
                    "company": item.get("employer", {}).get("name", "Не указана"),
                    "area": item.get("area", {}).get("name", "Казахстан"),
                    "salary": sal_str,
                    "requirement": item.get("snippet", {}).get("requirement", "") or "",
                    "responsibility": item.get("snippet", {}).get("responsibility", "") or "",
                    "url": item.get("alternate_url") or f"https://hh.kz/vacancy/{item.get('id')}",
                    "schedule": item.get("schedule", {}).get("name", ""),
                    "experience": item.get("experience", {}).get("name", ""),
                })

            return {
                "found": data.get("found", len(items)),
                "pages": data.get("pages", 1),
                "page": page,
                "items": items,
            }

    async def _search_via_web(
        self,
        query: str,
        area: str,
        salary: Optional[int],
        only_with_salary: bool,
        remote: bool,
        experience: Optional[str],
        page: int,
    ) -> Dict[str, Any]:
        params = {
            "text": query,
            "area": area,
            "page": page,
        }
        if salary:
            params["salary"] = salary
        if only_with_salary:
            params["only_with_salary"] = "true"
        if remote:
            params["schedule"] = "remote"
        if experience:
            params["experience"] = experience

        headers = self._get_headers()
        url = f"{self.base_url}/search/vacancy"

        async with httpx.AsyncClient(timeout=15.0, follow_redirects=True) as client:
            resp = await client.get(url, params=params, headers=headers)
            resp.raise_for_status()
            html = resp.text

        soup = BeautifulSoup(html, "html.parser")
        items = []

        # Find vacancy link elements
        title_links = soup.find_all("a", href=re.compile(r"/vacancy/(\d+)"))
        seen_ids = set()

        for a in title_links:
            href = a.get("href", "")
            m = re.search(r"/vacancy/(\d+)", href)
            if not m:
                continue
            v_id = m.group(1)
            if v_id in seen_ids:
                continue

            raw_title = a.get_text(strip=True)
            if not raw_title or len(raw_title) < 2:
                continue

            seen_ids.add(v_id)

            # Find enclosing card container
            card = a.find_parent("div", attrs={"data-qa": re.compile(r"vacancy-serp__vacancy")})
            if not card:
                card = a.find_parent("div", class_=lambda c: c and ("serp-item" in c or "vacancy-card" in c))
            if not card:
                # Walk up
                curr = a.parent
                for _ in range(4):
                    if curr and curr.name == "div":
                        card = curr
                        break
                    if curr:
                        curr = curr.parent

            company = "Компания не указана"
            salary_str = "З/п не указана"
            area_str = "Казахстан"
            requirement = ""
            responsibility = ""
            exp_str = ""

            if card:
                # Employer
                emp_elem = card.find(attrs={"data-qa": re.compile(r"vacancy-serp__vacancy-employer")})
                if emp_elem:
                    company = emp_elem.get_text(strip=True)
                else:
                    emp_link = card.find("a", href=re.compile(r"/employer/"))
                    if emp_link:
                        company = emp_link.get_text(strip=True)

                # Salary
                sal_elem = card.find(attrs={"data-qa": re.compile(r"compensation|salary")})
                if not sal_elem:
                    sal_elem = card.find("span", class_=lambda c: c and "compensation" in c)
                if sal_elem:
                    salary_str = sal_elem.get_text(strip=True)

                # Address / Area
                addr_elem = card.find(attrs={"data-qa": re.compile(r"vacancy-address")})
                if addr_elem:
                    area_str = addr_elem.get_text(strip=True)

                # Experience
                exp_elem = card.find(attrs={"data-qa": re.compile(r"vacancy-work-experience")})
                if exp_elem:
                    exp_str = exp_elem.get_text(strip=True)

                # Snippets
                req_elem = card.find(attrs={"data-qa": re.compile(r"snippet_requirement")})
                if req_elem:
                    requirement = req_elem.get_text(strip=True)

                resp_elem = card.find(attrs={"data-qa": re.compile(r"snippet_responsibility")})
                if resp_elem:
                    responsibility = resp_elem.get_text(strip=True)

            items.append({
                "id": v_id,
                "title": raw_title,
                "company": company,
                "area": area_str,
                "salary": salary_str,
                "requirement": requirement,
                "responsibility": responsibility,
                "url": f"https://hh.kz/vacancy/{v_id}",
                "schedule": "Удаленная работа" if remote else "",
                "experience": exp_str,
            })

        # Calculate found count
        found_count = len(items)
        header_title = soup.find("h1")
        if header_title:
            match = re.search(r"(\d[\d\s\xa0]*)\s*ваканс", header_title.get_text())
            if match:
                clean_num = match.group(1).replace(" ", "").replace("\xa0", "")
                if clean_num.isdigit():
                    found_count = int(clean_num)

        return {
            "found": found_count,
            "pages": max(1, (found_count + 19) // 20),
            "page": page,
            "items": items,
        }

    async def get_vacancy_detail(self, vacancy_id: str) -> Dict[str, Any]:
        """
        Fetches detailed information for a single vacancy.
        Parses JSON-LD and HTML elements.
        """
        headers = self._get_headers()
        url = f"{self.base_url}/vacancy/{vacancy_id}"

        async with httpx.AsyncClient(timeout=15.0, follow_redirects=True) as client:
            resp = await client.get(url, headers=headers)
            resp.raise_for_status()
            html = resp.text

        soup = BeautifulSoup(html, "html.parser")

        # Parse JSON-LD if present (contains high fidelity clean description)
        ld_data = None
        for script in soup.find_all("script", type="application/ld+json"):
            try:
                parsed = json.loads(script.string or "")
                if isinstance(parsed, dict) and parsed.get("@type") == "JobPosting":
                    ld_data = parsed
                    break
            except Exception:
                continue

        title = ""
        company = ""
        description_text = ""
        salary_text = "З/п не указана"
        skills = []
        experience = ""
        employment_type = ""

        if ld_data:
            title = ld_data.get("title", "")
            company = ld_data.get("hiringOrganization", {}).get("name", "")
            raw_desc = ld_data.get("description", "")
            desc_soup = BeautifulSoup(raw_desc, "html.parser")
            description_text = desc_soup.get_text(separator="\n", strip=True)

            base_sal = ld_data.get("baseSalary", {})
            if isinstance(base_sal, dict):
                val = base_sal.get("value", {})
                cur = base_sal.get("currency", "KZT")
                if isinstance(val, dict):
                    min_val = val.get("minValue")
                    max_val = val.get("maxValue")
                    if min_val and max_val:
                        salary_text = f"{min_val:,} – {max_val:,} {cur}".replace(",", " ")
                    elif min_val:
                        salary_text = f"от {min_val:,} {cur}".replace(",", " ")
                    elif max_val:
                        salary_text = f"до {max_val:,} {cur}".replace(",", " ")

            if ld_data.get("employmentType"):
                employment_type = str(ld_data.get("employmentType"))

        if not title:
            h1 = soup.find("h1")
            title = h1.get_text(strip=True) if h1 else ""

        if not company:
            comp_elem = soup.find(attrs={"data-qa": re.compile(r"vacancy-company-name")})
            if comp_elem:
                company = comp_elem.get_text(strip=True)

        if not description_text:
            desc_elem = soup.find(attrs={"data-qa": re.compile(r"vacancy-description")})
            if desc_elem:
                description_text = desc_elem.get_text(separator="\n", strip=True)

        # Extract Key Skills tags
        skill_tags = soup.find_all(attrs={"data-qa": re.compile(r"skills-element|bloko-tag__text")})
        for tag in skill_tags:
            text = tag.get_text(strip=True)
            if text and text not in skills:
                skills.append(text)

        # Extract experience requirement
        exp_elem = soup.find(attrs={"data-qa": re.compile(r"vacancy-experience")})
        if exp_elem:
            experience = exp_elem.get_text(strip=True)

        return {
            "id": vacancy_id,
            "title": title,
            "company": company,
            "salary": salary_text,
            "description": description_text,
            "skills": skills,
            "experience": experience,
            "employment_type": employment_type,
            "url": url,
        }

hh_service = HeadHunterService()
