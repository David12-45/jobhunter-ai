// Cloudflare Pages Functions: Standalone Serverless API for JobHunter
// 100% cloud-native, parsing hh.kz directly without requiring hh.ru applicant OAuth.
// Configure GEMINI_API_KEY in Cloudflare Pages -> Settings -> Variables and Secrets.

const GEMINI_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
  "gemini-3-flash-preview",
  "gemini-3.1-flash-lite",
];

const KZ_AREAS = [
  { id: "40", name: "Весь Казахстан" },
  { id: "160", name: "Алматы" },
  { id: "159", name: "Астана" },
  { id: "185", name: "Шымкент" },
  { id: "187", name: "Караганда" },
  { id: "190", name: "Актобе" },
  { id: "189", name: "Атырау" },
  { id: "193", name: "Павлодар" },
  { id: "197", name: "Усть-Каменогорск" },
  { id: "192", name: "Костанай" },
];

// Mass-hiring / low-barrier roles filtered out when "Скрыть курьеров, официантов и т.п." is active
const MASS_ROLE_KEYWORDS = [
  "курьер",
  "доставщик",
  "велокурьер",
  "пеший курьер",
  "автокурьер",
  "официант",
  "посудомой",
  "уборщиц",
  "уборщик",
  "клинер",
  "горничн",
  "грузчик",
  "разнорабоч",
  "дворник",
  "промоутер",
  "расклейщик",
  "таксист",
  "водитель такси",
  "яндекс еда",
  "яндекс доставка",
  "wolt",
  "glovo",
  "автомойщик",
  "мойщик авто",
  "сборщик заказов",
  "бармен",
  "хостес",
  "раннер",
  "кальянщик",
];

function getApiKey(context, request) {
  if (context.env && context.env.GEMINI_API_KEY && context.env.GEMINI_API_KEY.trim().length > 10) {
    return context.env.GEMINI_API_KEY.trim();
  }
  const headerKey = request.headers.get("X-Gemini-Key");
  if (headerKey && headerKey.trim().length > 10) return headerKey.trim();
  return "";
}

function cleanAndParseJson(rawText) {
  let text = (rawText || "").trim();
  if (text.startsWith("```")) {
    text = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  }
  try {
    return JSON.parse(text);
  } catch (e) {
    const match = text.match(/(\{[\s\S]*\}|\[[\s\S]*\])/);
    if (match) {
      try {
        return JSON.parse(match[1]);
      } catch (_) {
        const cleaned = match[1].replace(/,\s*([\]}])/g, "$1");
        return JSON.parse(cleaned);
      }
    }
    throw e;
  }
}

function decodeHtmlEntities(str) {
  if (!str) return "";
  return str
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&laquo;/gi, "«")
    .replace(/&raquo;/gi, "»")
    .replace(/&ndash;/gi, "–")
    .replace(/&mdash;/gi, "—")
    .replace(/\s+/g, " ")
    .trim();
}

function getMimeType(filename, fileType) {
  if (fileType && fileType !== "application/octet-stream" && fileType.length > 3) {
    return fileType;
  }
  const ext = (filename || "").toLowerCase().split(".").pop();
  switch (ext) {
    case "pdf":
      return "application/pdf";
    case "docx":
      return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    case "doc":
      return "application/msword";
    case "rtf":
      return "application/rtf";
    case "png":
      return "image/png";
    case "jpg":
    case "jpeg":
      return "image/jpeg";
    case "webp":
      return "image/webp";
    case "txt":
      return "text/plain";
    default:
      return "application/octet-stream";
  }
}

function uint8ArrayToBase64(bytes) {
  let binary = "";
  const len = bytes.byteLength;
  const chunkSize = 8192;
  for (let i = 0; i < len; i += chunkSize) {
    const chunk = bytes.subarray(i, Math.min(i + chunkSize, len));
    binary += String.fromCharCode.apply(null, chunk);
  }
  return btoa(binary);
}

function formatResumeContext(profile) {
  if (!profile || typeof profile !== "object") return "";
  const lines = [];
  if (profile.target_role) lines.push(`Специальность: ${profile.target_role}`);
  if (profile.level) lines.push(`Уровень: ${profile.level}`);
  if (profile.years_of_experience) lines.push(`Опыт работы: ${profile.years_of_experience}`);
  if (profile.detected_city) lines.push(`Город: ${profile.detected_city}`);
  if (Array.isArray(profile.skills) && profile.skills.length > 0) {
    lines.push(`Ключевые навыки: ${profile.skills.slice(0, 20).join(", ")}`);
  }
  if (profile.summary) lines.push(`Краткое описание опыта: ${profile.summary}`);
  return lines.length > 0 ? `ПРОФИЛЬ КАНДИДАТА ИЗ РЕЗЮМЕ:\n${lines.join("\n")}` : "";
}

function isMassRoleVacancy(title, customExcludedTerms = []) {
  const lower = (title || "").toLowerCase();
  if (!lower) return false;
  for (const kw of MASS_ROLE_KEYWORDS) {
    if (lower.includes(kw)) return true;
  }
  for (const custom of customExcludedTerms) {
    const c = (custom || "").trim().toLowerCase();
    if (c.length >= 3 && lower.includes(c)) return true;
  }
  return false;
}

function queryExplicitlyTargetsMassRole(query) {
  const lower = (query || "").toLowerCase();
  return MASS_ROLE_KEYWORDS.some((kw) => lower.includes(kw));
}

// Fast heuristic bad-vacancy detector (runs even before/alongside AI scoring)
function detectHeuristicRisk(vacancy) {
  const text = `${vacancy.title || ""} ${vacancy.company || ""} ${vacancy.salary || ""} ${vacancy.requirement || ""}`.toLowerCase();
  const warnings = [];

  if (/(без опыта.*от\s*[5-9]\d{2}|доход\s+от\s*1\s*000\s*000.*без опыта|ежедневные выплаты.*без опыта)/i.test(text)) {
    warnings.push("Подозрительно высокая оплата без опыта");
  }
  if (/(сетевой|млм|mlm|tiens|тяньши|nl international|oriflame|faberlic|гринвей|greenway)/i.test(text)) {
    warnings.push("Признаки сетевого маркетинга");
  }
  if (/(прием входящих звонков.*чай.*кофе|работа с документами в офисе.*без опыта|руководитель филиала.*без опыта)/i.test(text)) {
    warnings.push("Размытые обязанности (возможен сетевой/продажи)");
  }
  if (/(холодные звонки|обзвон базы|телемаркетинг|впариван)/i.test(text)) {
    warnings.push("Холодные звонки");
  }
  if (/(только проценты|оплата за результат без оклада|без оклада.*процент|неоплачиваемая стажировка)/i.test(text)) {
    warnings.push("Только % или неоплачиваемая стажировка");
  }
  if ((vacancy.company || "").toLowerCase().includes("не указана")) {
    warnings.push("Не указан работодатель");
  }

  if (warnings.length >= 2) {
    return { risk_level: "suspicious", warning_reason: warnings[0], warning_details: warnings };
  }
  if (warnings.length === 1) {
    return { risk_level: "caution", warning_reason: warnings[0], warning_details: warnings };
  }
  return { risk_level: "safe", warning_reason: "", warning_details: [] };
}

function filterVacancies(items, { query = "", excludeMass = true, customExcluded = [] } = {}) {
  const shouldSkipMass = excludeMass && !queryExplicitlyTargetsMassRole(query);
  let filteredOutCount = 0;
  const kept = [];

  for (const item of items) {
    if (shouldSkipMass && isMassRoleVacancy(item.title, customExcluded)) {
      filteredOutCount++;
      continue;
    }
    const risk = detectHeuristicRisk(item);
    kept.push({
      ...item,
      risk_level: item.risk_level || risk.risk_level,
      warning_reason: item.warning_reason || risk.warning_reason,
      warning_details: risk.warning_details,
    });
  }

  return { kept, filteredOutCount };
}

// Call AI cascade (supports text and multimodal inlineData)
async function callGemini(apiKey, promptOrParts, systemInstruction = "", isJson = true) {
  if (!apiKey) throw new Error("Сервис временно недоступен, пожалуйста, попробуйте позже");

  const parts = Array.isArray(promptOrParts)
    ? promptOrParts
    : [{ text: String(promptOrParts).slice(0, 35000) }];

  const payload = {
    contents: [{ parts }],
    generationConfig: {
      temperature: isJson ? 0.2 : 0.7,
      ...(isJson ? { responseMimeType: "application/json" } : {}),
    },
  };

  if (systemInstruction) {
    payload.systemInstruction = { parts: [{ text: systemInstruction }] };
  }

  let authFailed = false;
  for (const model of GEMINI_MODELS) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    try {
      const resp = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (resp.ok) {
        const data = await resp.json();
        const candidate = data.candidates?.[0];
        const text = candidate?.content?.parts?.[0]?.text;
        if (text) {
          return isJson ? cleanAndParseJson(text) : text.trim();
        }
      } else if (resp.status === 401 || resp.status === 403) {
        authFailed = true;
        break;
      }
    } catch (_) {
      // try next model
    }
  }
  if (authFailed) {
    throw new Error("ИИ-сервис временно недоступен: требуется обновить ключ доступа на сервере.");
  }
  throw new Error("Сервис сейчас перегружен, пожалуйста, повторите попытку через несколько секунд.");
}

// Search vacancies directly on hh.kz (no hh.ru applicant OAuth required)
async function searchHH(query, area = "40", salary = null, onlyWithSalary = false, remote = false, experience = null, page = 0) {
  const params = new URLSearchParams();
  params.set("text", query || "Менеджер");
  params.set("area", area || "40");
  params.set("page", String(page || 0));
  if (salary) params.set("salary", String(salary));
  if (onlyWithSalary) params.set("only_with_salary", "true");
  if (remote) params.set("schedule", "remote");
  if (experience) params.set("experience", experience);

  const url = `https://hh.kz/search/vacancy?${params.toString()}`;
  const resp = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "ru-RU,ru;q=0.9,kk;q=0.7,en-US;q=0.6",
    },
  });

  if (!resp.ok) {
    return { found: 0, pages: 1, page: 0, items: [] };
  }

  const html = await resp.text();
  const items = [];
  const seen = new Set();

  const linkRegex = /href="[^"]*\/vacancy\/(\d+)[^"]*"[^>]*>(.*?)<\/a>/g;
  let m;
  while ((m = linkRegex.exec(html)) !== null) {
    const id = m[1];
    if (seen.has(id)) continue;

    const title = decodeHtmlEntities(m[2].replace(/<[^>]+>/g, ""));
    if (!title || title.length < 3 || title.startsWith("Отклик") || title.startsWith("Похожие")) continue;

    seen.add(id);

    const pos = m.index;
    const chunk = html.substring(Math.max(0, pos - 200), Math.min(html.length, pos + 2600));

    let company = "Компания не указана";
    const compMatch = /data-qa="[^"]*employer[^"]*"[^>]*>([\s\S]*?)<\/a>/i.exec(chunk) ||
                      /href="[^"]*\/employer\/[^"]*"[^>]*>([\s\S]*?)<\/a>/i.exec(chunk);
    if (compMatch) {
      const parsedComp = decodeHtmlEntities(compMatch[1].replace(/<[^>]+>/g, ""));
      if (parsedComp) company = parsedComp;
    }

    let salaryStr = "З/п не указана";
    const salMatch = /data-qa="[^"]*(?:salary|compensation)[^"]*"[^>]*>([\s\S]*?)<\/span>/i.exec(chunk) ||
                     /class="[^"]*compensation[^"]*"[^>]*>([\s\S]*?)<\/span>/i.exec(chunk);
    if (salMatch) {
      const parsedSal = decodeHtmlEntities(salMatch[1].replace(/<[^>]+>/g, ""));
      if (parsedSal) salaryStr = parsedSal;
    }

    let areaStr = "Казахстан";
    const areaMatch = /data-qa="[^"]*address[^"]*"[^>]*>([\s\S]*?)<\/span>/i.exec(chunk);
    if (areaMatch) {
      const parsedArea = decodeHtmlEntities(areaMatch[1].replace(/<[^>]+>/g, ""));
      if (parsedArea) areaStr = parsedArea;
    }

    let expStr = "";
    const expMatch = /data-qa="[^"]*experience[^"]*"[^>]*>([\s\S]*?)<\/span>/i.exec(chunk);
    if (expMatch) expStr = decodeHtmlEntities(expMatch[1].replace(/<[^>]+>/g, ""));

    let reqStr = "";
    const reqMatch = /data-qa="[^"]*requirement[^"]*"[^>]*>([\s\S]*?)<\/div>/i.exec(chunk) ||
                     /data-qa="[^"]*requirement[^"]*"[^>]*>([^<]+)</i.exec(chunk);
    if (reqMatch) reqStr = decodeHtmlEntities(reqMatch[1].replace(/<[^>]+>/g, ""));

    items.push({
      id,
      title,
      company,
      area: areaStr,
      salary: salaryStr,
      requirement: reqStr,
      responsibility: "",
      url: `https://hh.kz/vacancy/${id}`,
      schedule: remote ? "Удаленная работа" : "",
      experience: expStr,
    });

    if (items.length >= 30) break;
  }

  let found = items.length;
  const h1Match = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
  if (h1Match) {
    const numMatch = /(\d[\d\s\xa0]*)\s*ваканс/i.exec(h1Match[1]);
    if (numMatch) {
      const cleanNum = numMatch[1].replace(/[\s\xa0]/g, "");
      if (!isNaN(cleanNum)) found = parseInt(cleanNum, 10);
    }
  }

  return {
    found,
    pages: Math.max(1, Math.ceil(found / 20)),
    page,
    items,
  };
}

// Fetch single vacancy detail directly from hh.kz HTML + JSON-LD
async function getVacancyDetail(id) {
  const url = `https://hh.kz/vacancy/${id}`;
  const resp = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
      "Accept-Language": "ru-RU,ru;q=0.9,kk;q=0.7",
    },
  });

  if (!resp.ok) throw new Error(`Ошибка загрузки вакансии (HTTP ${resp.status})`);
  const html = await resp.text();

  const ldMatch = /<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/gi;
  let ldData = null;
  let cur;
  while ((cur = ldMatch.exec(html)) !== null) {
    try {
      const obj = JSON.parse(cur[1]);
      if (obj && (obj["@type"] === "JobPosting" || obj.title)) {
        ldData = obj;
        break;
      }
    } catch (_) {}
  }

  let title = decodeHtmlEntities(ldData?.title || "");
  let company = decodeHtmlEntities(ldData?.hiringOrganization?.name || "");
  let description = ldData?.description || "";
  let salaryStr = "З/п не указана";
  let experienceStr = "Не указан";
  let areaStr = decodeHtmlEntities(
    ldData?.jobLocation?.address?.addressLocality ||
    ldData?.jobLocation?.address?.addressRegion ||
    "Казахстан"
  );

  if (!title) {
    const tMatch = /<h1[^>]*data-qa="vacancy-title"[^>]*>([\s\S]*?)<\/h1>/i.exec(html) ||
                   /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
    if (tMatch) title = decodeHtmlEntities(tMatch[1].replace(/<[^>]+>/g, ""));
  }

  if (!company) {
    const cMatch = /data-qa="vacancy-company-name"[^>]*>([\s\S]*?)<\/a>/i.exec(html) ||
                   /data-qa="vacancy-company-name"[^>]*>([\s\S]*?)<\/span>/i.exec(html);
    if (cMatch) company = decodeHtmlEntities(cMatch[1].replace(/<[^>]+>/g, ""));
  }

  // Extract salary from hh.kz HTML or JSON-LD
  const salHtmlMatch = /data-qa="vacancy-salary[^"]*"[^>]*>([\s\S]*?)<\/div>/i.exec(html) ||
                       /data-qa="vacancy-salary-compensation-type-[^"]*"[^>]*>([\s\S]*?)<\/span>/i.exec(html);
  if (salHtmlMatch) {
    const parsedSal = decodeHtmlEntities(salHtmlMatch[1].replace(/<[^>]+>/g, ""));
    if (parsedSal) salaryStr = parsedSal;
  } else if (ldData?.baseSalary?.value) {
    const v = ldData.baseSalary.value;
    const curCode = ldData.baseSalary.currency || "KZT";
    if (v.minValue && v.maxValue) {
      salaryStr = `${Number(v.minValue).toLocaleString("ru-RU")} – ${Number(v.maxValue).toLocaleString("ru-RU")} ${curCode}`;
    } else if (v.minValue) {
      salaryStr = `от ${Number(v.minValue).toLocaleString("ru-RU")} ${curCode}`;
    } else if (v.value) {
      salaryStr = `${Number(v.value).toLocaleString("ru-RU")} ${curCode}`;
    }
  }

  // Extract experience
  const expHtmlMatch = /data-qa="vacancy-experience"[^>]*>([\s\S]*?)<\/span>/i.exec(html);
  if (expHtmlMatch) {
    const parsedExp = decodeHtmlEntities(expHtmlMatch[1].replace(/<[^>]+>/g, ""));
    if (parsedExp) experienceStr = parsedExp;
  }

  // Extract skills tags
  const skills = [];
  const skillSet = new Set();
  const skillRegex = /data-qa="(?:skills-element|bloko-tag__text)"[^>]*>([\s\S]*?)<\/(?:div|span)>/gi;
  let sm;
  while ((sm = skillRegex.exec(html)) !== null) {
    const s = decodeHtmlEntities(sm[1].replace(/<[^>]+>/g, ""));
    if (s && s.length <= 60 && !skillSet.has(s)) {
      skillSet.add(s);
      skills.push(s);
    }
    if (skills.length >= 25) break;
  }

  if (!description) {
    const dMatch = /data-qa="vacancy-description"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/i.exec(html) ||
                   /data-qa="vacancy-description"[^>]*>([\s\S]*?)<\/div>/i.exec(html);
    if (dMatch) description = dMatch[1];
  }

  const cleanDescription = description
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<li[^>]*>/gi, "\n• ")
    .replace(/<\/li>/gi, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&quot;/gi, '"')
    .replace(/&amp;/gi, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return {
    id,
    title: title || `Вакансия #${id}`,
    company: company || "Компания с hh.kz",
    area: areaStr || "Казахстан",
    salary: salaryStr,
    experience: experienceStr,
    description: cleanDescription || "Описание доступно на сайте hh.kz",
    skills,
    url,
  };
}

// Helper to AI-score a list of vacancies with resume + query context + bad-vacancy detector
async function scoreVacanciesWithAI(apiKey, items, { userQuery = "", criteriaText = "", resumeProfile = null, mode = "search" } = {}) {
  if (!items || items.length === 0) return items;

  const vacList = items.slice(0, 24).map((v) => ({
    id: v.id,
    title: v.title,
    company: v.company,
    area: v.area,
    salary: v.salary,
    requirement: v.requirement,
  }));

  const resumeBlock = formatResumeContext(resumeProfile);

  const scorePrompt = `
Оцени вакансии с hh.kz для соискателя.
${userQuery ? `Запрос пользователя: "${userQuery}"` : ""}
${criteriaText ? `Дополнительный контекст: ${criteriaText}` : ""}
${resumeBlock || "Резюме не загружено — оценивай только по запросу и качеству самой вакансии."}

ЗАДАЧИ ПРИ ОЦЕНКЕ КАЖДОЙ ВАКАНСИИ:
1. Поставь честный score (0-100) с учетом опыта из резюме (если оно есть) и пожеланий из запроса.
2. Проверь вакансию на "плохие/сомнительные признаки": сетевой маркетинг (МЛМ), скрытые холодные продажи под видом офисного менеджера/помощника руководителя, неоплачиваемая стажировка, работа только за %, подозрительно огромная зарплата без опыта, размытые обязанности "обучение за 3 дня / дружный коллектив без потолка".
   - risk_level: "safe" | "caution" | "suspicious"
   - warning_reason: короткая причина (2-5 слов, например "Возможен сетевой/скрытые продажи", "Оплата только % без оклада", или "" если safe).

Вакансии:
${JSON.stringify(vacList, null, 2)}

Верни строго JSON:
{
  "results": [
    {
      "id": "id вакансии",
      "score": 85,
      "fit_level": "Высокое | Среднее | Базовое",
      "matched_skills": ["2-4 совпадения"],
      "missing_skills": ["1-3 риска или недостающих навыка"],
      "verdict": "1-2 понятных предложения, почему подходит или не подходит",
      "interview_tip": "Конкретный совет для отклика",
      "risk_level": "safe | caution | suspicious",
      "warning_reason": ""
    }
  ]
}`;

  const systemMsg = mode === "pivot"
    ? "Ты объективный карьерный консультант по смене профессии и детектор недобросовестных вакансий на hh.kz."
    : "Ты объективный карьерный консультант и детектор недобросовестных/фейковых вакансий на hh.kz.";

  try {
    const scoreData = await callGemini(apiKey, scorePrompt, systemMsg, true);
    const map = new Map((scoreData.results || []).map((r) => [String(r.id), r]));
    for (const item of items) {
      const s = map.get(String(item.id));
      if (s) {
        item.ai_score = typeof s.score === "number" ? s.score : 70;
        item.fit_level = s.fit_level || "Среднее";
        item.matched_skills = s.matched_skills || [];
        item.missing_skills = s.missing_skills || [];
        item.verdict = s.verdict || "";
        item.interview_tip = s.interview_tip || "";
        if (s.risk_level && s.risk_level !== "safe") {
          item.risk_level = s.risk_level;
          item.warning_reason = s.warning_reason || item.warning_reason || "Требует внимательной проверки";
        }
      } else if (typeof item.ai_score !== "number") {
        item.ai_score = 60;
        item.fit_level = "Совпадение";
      }
    }
    items.sort((a, b) => (b.ai_score || 0) - (a.ai_score || 0));
  } catch (_) {
    // keep heuristic risk signals even if scoring times out
  }

  return items;
}

// Router
export async function onRequest(context) {
  const { request } = context;
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, "");
  const method = request.method.toUpperCase();
  const apiKey = getApiKey(context, request);

  const jsonHeaders = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Gemini-Key",
  };

  if (method === "OPTIONS") {
    return new Response(null, { headers: jsonHeaders });
  }

  try {
    // 1. GET /api/config
    if (path === "/api/config" && method === "GET") {
      return new Response(JSON.stringify({
        has_gemini_key: Boolean(apiKey),
        has_hh_token: false,
      }), { headers: jsonHeaders });
    }

    // 2. POST /api/config
    if (path === "/api/config" && method === "POST") {
      return new Response(JSON.stringify({ status: "ok" }), { headers: jsonHeaders });
    }

    // 3. GET /api/areas
    if (path === "/api/areas" && method === "GET") {
      return new Response(JSON.stringify(KZ_AREAS), { headers: jsonHeaders });
    }

    // 4. GET /api/health
    if (path === "/api/health" && method === "GET") {
      return new Response(JSON.stringify({ status: "ok", service: "JobHunter AI Cloudflare" }), { headers: jsonHeaders });
    }

    // 5. POST /api/search
    if (path === "/api/search" && method === "POST") {
      const body = await request.json();
      const query = body.query || "Менеджер";
      const excludeMass = body.exclude_mass !== false;
      const customExcluded = Array.isArray(body.custom_excluded) ? body.custom_excluded : [];

      const res = await searchHH(
        query,
        body.area || "40",
        body.salary,
        body.only_with_salary,
        body.remote,
        body.experience,
        body.page || 0
      );

      const { kept, filteredOutCount } = filterVacancies(res.items, {
        query,
        excludeMass,
        customExcluded,
      });

      return new Response(JSON.stringify({
        ...res,
        items: kept,
        filtered_out_count: filteredOutCount,
      }), { headers: jsonHeaders });
    }

    // 6. GET /api/vacancy/:id
    const vacMatch = /^\/api\/vacancy\/(\d+)$/.exec(path);
    if (vacMatch && method === "GET") {
      const detail = await getVacancyDetail(vacMatch[1]);
      return new Response(JSON.stringify(detail), { headers: jsonHeaders });
    }

    // 7. POST /api/smart-search (now properly uses resume_profile + syncs applied filters + excludes mass roles)
    if (path === "/api/smart-search" && method === "POST") {
      const body = await request.json();
      const userQuery = body.user_query || "";
      const resumeProfile = body.resume_profile || null;
      const excludeMass = body.exclude_mass !== false;
      const customExcluded = Array.isArray(body.custom_excluded) ? body.custom_excluded : [];
      const resumeBlock = formatResumeContext(resumeProfile);

      const parsePrompt = `
Пользователь описывает работу на hh.kz: "${userQuery}".
${resumeBlock ? `\n${resumeBlock}\nВАЖНО: Если пользователь НЕ указал конкретную профессию в своем запросе (написал только пожелания к графику, зарплате, городу), обязательно подставляй специальность и навыки из его РЕЗЮМЕ для поиска на hh.kz!` : ""}

Справочник регионов: 40 (Весь Казахстан), 160 (Алматы), 159 (Астана), 185 (Шымкент), 187 (Караганда), 190 (Актобе), 189 (Атырау), 193 (Павлодар), 197 (Усть-Каменогорск), 192 (Костанай).

Преобразуй пожелания в строго JSON:
{
  "search_queries": ["1-3 коротких поисковых запроса для hh.kz (только должности или ключевые навыки)"],
  "applied_area": "код региона или '${body.default_area || "40"}'",
  "applied_salary": число_в_тенге_или_null,
  "only_with_salary": false,
  "applied_remote": false,
  "intent_summary": "1 четкое предложение, как система поняла цель поиска",
  "must_haves": ["главные пожелания"],
  "dealbreakers": ["чего избегать"]
}`;

      const intent = await callGemini(
        apiKey,
        parsePrompt,
        "Ты профессиональный рекрутер и карьерный консультант платформы hh.kz. Работаешь со всеми профессиями: склад, логистика, продажи, производство, бухгалтерия, управление, строительство, медицина, IT и др.",
        true
      );

      // Normalize fields for UI filter syncing
      intent.applied_area = intent.applied_area || intent.area || body.default_area || "40";
      intent.applied_salary = intent.applied_salary ?? intent.salary ?? null;
      intent.applied_remote = typeof intent.applied_remote === "boolean" ? intent.applied_remote : Boolean(intent.remote);

      const queries = intent.search_queries?.slice(0, 2) || [
        resumeProfile?.primary_search_query || resumeProfile?.target_role || userQuery.slice(0, 30),
      ];

      const searchTasks = queries.map((q) =>
        searchHH(
          q,
          intent.applied_area,
          intent.applied_salary,
          intent.only_with_salary,
          intent.applied_remote
        )
      );
      const searchResults = await Promise.all(searchTasks);

      const rawItems = [];
      const seen = new Set();
      let totalFound = 0;
      for (let idx = 0; idx < searchResults.length; idx++) {
        const r = searchResults[idx];
        const qLabel = queries[idx];
        totalFound += r.found || 0;
        for (const item of r.items || []) {
          if (!seen.has(item.id)) {
            seen.add(item.id);
            rawItems.push({ ...item, matched_query: qLabel });
          }
        }
      }

      const { kept, filteredOutCount } = filterVacancies(rawItems, {
        query: userQuery,
        excludeMass,
        customExcluded,
      });

      const criteriaText = `Критерии: ${(intent.must_haves || []).join(", ")}. Стоп-факторы: ${(intent.dealbreakers || []).join(", ")}.`;
      await scoreVacanciesWithAI(apiKey, kept, {
        userQuery,
        criteriaText,
        resumeProfile,
        mode: "search",
      });

      return new Response(JSON.stringify({
        intent,
        found: totalFound || kept.length,
        filtered_out_count: filteredOutCount,
        items: kept,
      }), { headers: jsonHeaders });
    }

    // 8. POST /api/career-pivot (now uses full resume_profile)
    if (path === "/api/career-pivot" && method === "POST") {
      const body = await request.json();
      const resumeBlock = formatResumeContext(body.resume_profile);
      const prompt = `
Смена профессии в Казахстане (hh.kz).
Текущая роль: "${body.current_role || body.resume_profile?.target_role || "Специалист"}".
Пожелания: "${body.wishes || "Хочу перспективную сферу с ростом дохода и комфортными условиями"}".
${resumeBlock}

Предложи 4 востребованных и реалистичных направления для перехода с опорой на реальный опыт кандидата.
Верни строго JSON:
{
  "analysis_summary": "Разбор сильных сторон и переносимого опыта кандидата",
  "core_transferable_skills": ["ключевые переносимые навыки"],
  "tracks": [
    {
      "id": "track_1",
      "role_title": "Новая должность",
      "hh_query": "Запрос для hh.kz (1-3 слова)",
      "alternative_queries": ["синоним для hh.kz"],
      "match_potential": 88,
      "difficulty": "Быстрый вход (1-2 мес) | Средний переход (3-4 мес)",
      "salary_range_kz": "450 000 – 800 000 ₸",
      "why_it_fits": "Почему опыт кандидата здесь ценен",
      "transferable_skills": ["что уже есть у кандидата"],
      "skills_to_learn": ["что стоит изучить"],
      "first_step_tip": "Конкретный первый шаг для перехода"
    }
  ]
}`;
      const data = await callGemini(apiKey, prompt, "Ты карьерный стратег по рынку труда Казахстана", true);
      return new Response(JSON.stringify(data), { headers: jsonHeaders });
    }

    // 9. POST /api/career-pivot/search
    if (path === "/api/career-pivot/search" && method === "POST") {
      const body = await request.json();
      const queries = (body.queries || []).slice(0, 3);
      const excludeMass = body.exclude_mass !== false;
      const customExcluded = Array.isArray(body.custom_excluded) ? body.custom_excluded : [];

      const searchTasks = queries.map((q) => searchHH(q, body.area || "40", body.salary, false, body.remote));
      const results = await Promise.all(searchTasks);

      const rawItems = [];
      const seen = new Set();
      for (let idx = 0; idx < results.length; idx++) {
        const r = results[idx];
        const qLabel = queries[idx];
        for (const item of r.items || []) {
          if (!seen.has(item.id)) {
            seen.add(item.id);
            rawItems.push({ ...item, matched_query: qLabel });
          }
        }
      }

      const { kept, filteredOutCount } = filterVacancies(rawItems, {
        query: queries.join(" "),
        excludeMass,
        customExcluded,
      });

      if (kept.length > 0 && (body.pivot_context || body.resume_profile)) {
        await scoreVacanciesWithAI(apiKey, kept, {
          userQuery: body.pivot_context || "",
          criteriaText: "Оценивай пригодность вакансии для кандидата, меняющего сферу, с опорой на переносимые навыки.",
          resumeProfile: body.resume_profile,
          mode: "pivot",
        });
      }

      return new Response(JSON.stringify({
        found: kept.length,
        filtered_out_count: filteredOutCount,
        items: kept,
      }), { headers: jsonHeaders });
    }

    // 10. POST /api/resume/analyze
    if (path === "/api/resume/analyze" && method === "POST") {
      const body = await request.json();
      const text = body.resume_text || "";
      const prompt = `
Проанализируй текст резюме кандидата и верни строго JSON:
{
  "candidate_name": "ФИО кандидата или 'Соискатель'",
  "target_role": "Точная реальная должность/специальность из резюме (например: Заведующий складом, Бухгалтер, Кладовщик, Менеджер по продажам, Водитель, Инженер и т.д.)",
  "primary_search_query": "Самый емкий поисковый запрос для hh.kz (1-3 слова, например: Заведующий складом, Бухгалтер)",
  "detected_city": "Город в Казахстане (Алматы, Астана, Шымкент и др.) или null",
  "level": "Начинающий | Специалист | Старший специалист | Руководитель",
  "years_of_experience": "Опыт работы соискателя",
  "skills": ["ключевые профессиональные навыки и программы строго из резюме"],
  "soft_skills": ["личные качества"],
  "summary": "Профессиональное саммари в 2-3 предложениях",
  "recommended_search_queries": ["3 релевантных поисковых запроса для hh.kz"]
}
РЕЗЮМЕ:
${text.slice(0, 20000)}`;

      const resumeSystemInstruction = `Ты — ведущий HR-эксперт платформы hh.kz.
Твоя задача — максимально точно определить реальную специальность соискателя ЛЮБОЙ профессии (склад, логистика, продажи, производство, строительство, бухгалтерия, медицина, образование, сервис, IT и т.д.).
СТРОГОЕ ПРАВИЛО: Никогда не подменяй профессию на IT, если соискатель работает в другой сфере!`;

      const profile = await callGemini(apiKey, prompt, resumeSystemInstruction, true);
      return new Response(JSON.stringify(profile), { headers: jsonHeaders });
    }

    // 11. POST /api/resume/upload
    if (path === "/api/resume/upload" && method === "POST") {
      const formData = await request.formData();
      const file = formData.get("file");
      if (!file) {
        return new Response(JSON.stringify({ detail: "Файл резюме не найден" }), { status: 400, headers: jsonHeaders });
      }

      const fileName = file.name || "resume.pdf";
      const mimeType = getMimeType(fileName, file.type);
      const isPlainText = mimeType === "text/plain";

      let parts;
      let textPreview = "";

      const resumeSystemInstruction = `Ты — ведущий HR-эксперт платформы hh.kz.
Твоя задача — максимально точно и объективно определить реальную специальность и квалификацию соискателя ЛЮБОЙ профессии (склад, логистика, продажи, производство, строительство, бухгалтерия, финансы, медицина, сервис, управление, IT и т.д.).
КРИТИЧЕСКИ ВАЖНЫЕ ПРАВИЛА:
1. НИКОГДА не выдумывай IT-должности (программист, разработчик, IT-специалист), если человек работает в другой сфере!
2. Если в резюме указано 'Заведующий складом', 'Зав склада', 'Кладовщик', 'Начальник склада' — должность кандидата ОБЯЗАНА быть 'Заведующий складом' или 'Кладовщик'.
3. Поле primary_search_query ДОЛЖНО содержать 1-3 слова реальной профессии для прямого поиска вакансий на hh.kz.
4. Извлекай реальные навыки строго из документа резюме.`;

      const promptJsonSchema = `
Проанализируй прикрепленный документ резюме кандидата и верни строго JSON:
{
  "candidate_name": "ФИО кандидата или 'Соискатель'",
  "target_role": "Точная реальная должность/специальность из резюме",
  "primary_search_query": "Самый емкий поисковый запрос для hh.kz (1-3 слова)",
  "detected_city": "Город в Казахстане (Алматы, Астана, Шымкент и др.) или null",
  "level": "Начинающий | Специалист | Старший специалист | Руководитель",
  "years_of_experience": "Опыт работы (например: 7 лет)",
  "skills": ["ключевые профессиональные навыки и программы строго из резюме"],
  "soft_skills": ["личные и управленческие качества"],
  "summary": "Профессиональное саммари в 2-3 предложениях",
  "full_text_formatted": "Полный читаемый структурированный текст резюме на русском языке",
  "recommended_search_queries": ["3 релевантных поисковых запроса для hh.kz"]
}`;

      if (isPlainText) {
        textPreview = await file.text();
        parts = [{ text: `${promptJsonSchema}\n\nТЕКСТ РЕЗЮМЕ:\n${textPreview.slice(0, 20000)}` }];
      } else {
        const arrayBuffer = await file.arrayBuffer();
        const bytes = new Uint8Array(arrayBuffer);
        const base64Data = uint8ArrayToBase64(bytes);

        let geminiMime = mimeType;
        if (geminiMime === "application/octet-stream") {
          const ext = fileName.toLowerCase().split(".").pop();
          if (ext === "pdf") geminiMime = "application/pdf";
          else if (ext === "docx") geminiMime = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
          else geminiMime = "application/pdf";
        }

        parts = [
          {
            inlineData: {
              mimeType: geminiMime,
              data: base64Data,
            },
          },
          { text: promptJsonSchema },
        ];
      }

      const profile = await callGemini(apiKey, parts, resumeSystemInstruction, true);
      const extractedText = profile.full_text_formatted || textPreview || `Кандидат: ${profile.candidate_name}\nДолжность: ${profile.target_role} (${profile.level})\nОпыт: ${profile.years_of_experience}\n${profile.summary}\nНавыки: ${(profile.skills || []).join(", ")}`;

      return new Response(JSON.stringify({
        profile,
        extracted_text: extractedText,
        filename: fileName,
      }), { headers: jsonHeaders });
    }

    // NEW: 11b. POST /api/resume/audit (Pro-level Resume Doctor: quality score + concrete rewrites)
    if (path === "/api/resume/audit" && method === "POST") {
      const body = await request.json();
      const resumeBlock = formatResumeContext(body.resume_profile);
      const rawText = (body.resume_text || "").slice(0, 12000);

      const prompt = `
Проведи честный профессиональный аудит резюме соискателя для рынка Казахстана (hh.kz), чтобы работодатели чаще приглашали на собеседование.
${resumeBlock}
ТЕКСТ РЕЗЮМЕ:
${rawText}

Верни строго JSON:
{
  "resume_score": 74,
  "verdict": "Краткая оценка общего впечатления от резюме (2 предложения)",
  "strengths": ["2-3 сильные стороны резюме"],
  "mistakes": ["3 конкретных недочета (например: нет цифр и результатов, слишком общие формулировки, не выделены ключевые программы)"],
  "improved_about": "Готовый продающий текст для раздела «О себе» на hh.kz (3-4 сильных предложения)",
  "improved_achievements": ["3 примера переписанных обязанностей в сильные достижения с акцентом на результат"],
  "missing_keywords": ["4-6 важных ключевых навыков для этой профессии, которые часто ищут рекрутеры на hh.kz"]
}`;

      const audit = await callGemini(
        apiKey,
        prompt,
        "Ты старший карьерный консультант и специалист по найму на hh.kz. Помогаешь соискателям любой профессии сделать резюме заметным и убедительным.",
        true
      );
      return new Response(JSON.stringify(audit), { headers: jsonHeaders });
    }

    // 12. POST /api/score/batch (up to 24 items + bad-vacancy flags)
    if (path === "/api/score/batch" && method === "POST") {
      const body = await request.json();
      const vacs = (body.vacancies || []).slice(0, 24);
      const profile = body.resume_profile || body.resume_summary || {};
      const scored = await scoreVacanciesWithAI(apiKey, vacs, {
        resumeProfile: profile,
        mode: "search",
      });
      return new Response(JSON.stringify({ items: scored, scored_vacancies: scored }), { headers: jsonHeaders });
    }

    // 13. POST /api/score/single (now compares against resume_profile, search_context, and market salary!)
    if (path === "/api/score/single" && method === "POST") {
      const body = await request.json();
      const detail = await getVacancyDetail(body.vacancy_id);
      const resumeBlock = formatResumeContext(body.resume_profile);
      const searchCtx = body.search_context ? `Контекст поиска пользователя: ${body.search_context}` : "";
      const marketCtx = body.market_salary_summary ? `Средние зарплаты по текущему поиску: ${body.market_salary_summary}` : "";

      const prompt = `
Проведи детальный экспертный разбор вакансии с hh.kz специально для этого кандидата:
Вакансия: ${detail.title} в компании ${detail.company}
Город: ${detail.area} | Зарплата: ${detail.salary} | Опыт: ${detail.experience}
Ключевые навыки работодателя: ${(detail.skills || []).join(", ") || "не выделены тегами"}
Описание:
${detail.description.slice(0, 3200)}

${resumeBlock || "Резюме не загружено — оценивай требования, прозрачность и условия вакансии."}
${searchCtx}
${marketCtx}

Верни строго JSON:
{
  "score": 88,
  "fit_level": "Отличное совпадение | Хорошее совпадение | Среднее | Низкое",
  "matched_skills": ["конкретные совпадения между опытом кандидата и требованиями"],
  "missing_skills": ["чего не хватает или на что обратить внимание"],
  "green_flags": ["2-3 реальных плюса компании/условий из текста"],
  "red_flags": ["возможные риски, переработки, размытые обещания, скрытые продажи (пустой список, если всё чисто)"],
  "verdict": "Подробный и честный вывод на 2-3 предложения",
  "interview_prep_advice": "Практический совет: на чем сделать акцент при отклике и звонке",
  "salary_negotiation_tip": "Рекомендация по зарплатным ожиданиям и аргументам для торга в Казахстане",
  "prep_plan": ["2-3 коротких шага, что можно освежить или подготовить за 1-3 дня перед откликом"]
}`;
      const audit = await callGemini(apiKey, prompt, "Ты опытный карьерный консультант и рекрутер hh.kz", true);
      return new Response(JSON.stringify({ vacancy_id: body.vacancy_id, audit }), { headers: jsonHeaders });
    }

    // 14. POST /api/cover-letter (supports format: 'hh' | 'whatsapp' | 'followup')
    if (path === "/api/cover-letter" && method === "POST") {
      const body = await request.json();
      const detail = await getVacancyDetail(body.vacancy_id);
      const resumeBlock = formatResumeContext(body.resume_profile);
      const format = body.format || "hh";

      let formatInstruction = "Напиши емкое сопроводительное письмо для отклика на hh.kz (3 небольших абзаца: почему интересна компания, 2-3 конкретных факта из опыта, призыв к короткому созвону). Без штампов «прошу рассмотреть мою кандидатуру».";
      if (format === "whatsapp") {
        formatInstruction = "Напиши короткое, живое и вежливое сообщение для отправки HR-менеджеру в WhatsApp или Telegram (3-5 строк, не более 450 символов): приветствие, на какую вакансию, 1-2 главных достижения/навыка из опыта, вопрос когда удобно созвониться.";
      } else if (format === "followup") {
        formatInstruction = "Напиши вежливое и ненавязчивое сообщение-напоминание (Follow-up) для рекрутера через 3-4 дня после отклика, если ответ еще не пришел (3-4 строки).";
      }

      const prompt = `
${formatInstruction}

Вакансия: "${detail.title}" в компании "${detail.company}".
Ключевые требования из описания:
${detail.description.slice(0, 1500)}

${resumeBlock || "Кандидат заинтересован в этой позиции и готов подробно обсудить опыт."}
${body.search_context ? `Доп. пожелания: ${body.search_context}` : ""}`;

      const letter = await callGemini(apiKey, prompt, "Ты сильный карьерный копирайтер для соискателей в Казахстане", false);
      return new Response(JSON.stringify({
        vacancy_id: body.vacancy_id,
        title: detail.title,
        company: detail.company,
        format,
        cover_letter: letter,
      }), { headers: jsonHeaders });
    }

    // 15. POST /api/vacancy/tailor-resume
    if (path === "/api/vacancy/tailor-resume" && method === "POST") {
      const body = await request.json();
      const detail = await getVacancyDetail(body.vacancy_id);
      const resumeBlock = formatResumeContext(body.resume_profile);
      const resumeSnippet = body.resume_text ? `\nФрагмент текста резюме:\n${body.resume_text.slice(0, 2500)}` : "";

      const prompt = `
Адаптируй резюме соискателя под конкретные требования вакансии "${detail.title}" (${detail.company}):
${resumeBlock}
${resumeSnippet}

Описание вакансии:
${detail.description.slice(0, 2400)}

Верни строго JSON:
{
  "tailored_headline": "Оптимальная желаемая должность в заголовке резюме",
  "tailored_summary": "Сильный текст для раздела «О себе» (3 предложения, заточенные под задачи работодателя)",
  "rewritten_bullets": ["3 конкретных пункта достижений для опыта работы под эту вакансию"],
  "ats_keywords_to_add": ["5-7 ключевых навыков для добавления в резюме на hh.kz"],
  "pivot_framing_tip": "Совет, как подать свой опыт, чтобы выделиться среди других кандидатов"
}`;
      const tailored = await callGemini(apiKey, prompt, "Ты эксперт по составлению резюме на hh.kz для любых профессий", true);
      return new Response(JSON.stringify(tailored), { headers: jsonHeaders });
    }

    // 16. POST /api/vacancy/interview-prep (uses resume_profile + vacancy detail)
    if (path === "/api/vacancy/interview-prep" && method === "POST") {
      const body = await request.json();
      const detail = await getVacancyDetail(body.vacancy_id);
      const resumeBlock = formatResumeContext(body.resume_profile);

      const prompt = `
Сгенерируй 5 вероятных вопросов для собеседования на вакансию "${detail.title}" (${detail.company}).
Описание вакансии:
${detail.description.slice(0, 2200)}
${resumeBlock}
Если загружено резюме — обязательно добавь 1-2 вопроса по переходу/пробелам или деталям опыта именно этого кандидата.

Верни строго JSON:
{
  "questions": [
    {
      "id": "q1",
      "category": "По профессиональному опыту | Ситуационный | Мотивация",
      "question": "Текст вопроса работодателя",
      "why_asked": "Что именно проверяет руководитель этим вопросом",
      "winning_strategy": "Как лучше построить ответ, чтобы произвести сильное впечатление",
      "sample_answer": "Пример убедительного ответа от первого лица"
    }
  ]
}`;
      const prep = await callGemini(apiKey, prompt, "Ты опытный руководитель и специалист по подбору персонала", true);
      return new Response(JSON.stringify(prep), { headers: jsonHeaders });
    }

    // 17. POST /api/vacancy/interview-evaluate
    if (path === "/api/vacancy/interview-evaluate" && method === "POST") {
      const body = await request.json();
      const prompt = `
Оцени ответ кандидата на собеседовании:
Вопрос: "${body.question}"
Ответ кандидата: "${body.user_answer}"
Вакансия: "${body.vacancy_title}"

Верни строго JSON:
{
  "score": 8,
  "verdict": "Разбор ответа: что хорошо и что можно усилить (с учетом структуры Ситуация → Действие → Результат)",
  "polished_answer": "Улучшенный, уверенный вариант этого ответа от первого лица"
}`;
      const evaluation = await callGemini(apiKey, prompt, "Ты доброжелательный карьерный консультант", true);
      return new Response(JSON.stringify(evaluation), { headers: jsonHeaders });
    }

    return new Response(JSON.stringify({ error: `Not found: ${method} ${path}` }), { status: 404, headers: jsonHeaders });
  } catch (err) {
    return new Response(JSON.stringify({ detail: err.message || "Ошибка сервиса, попробуйте еще раз" }), { status: 500, headers: jsonHeaders });
  }
}
