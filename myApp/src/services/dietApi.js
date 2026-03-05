/* ══════════════════════════════════════════════════════════════════════════════
   MediVault Diet Service — API Client
   Bot: FastAPI on port 5001, prefix /api/v1/diet

   ┌──────────┬───────────────────────────────────┬──────────────────────────────────────────────────────────────────────┐
   │ Method   │ Path                              │ Purpose                                                            │
   ├──────────┼───────────────────────────────────┼──────────────────────────────────────────────────────────────────────┤
   │ GET      │ /health                           │ Health check (no auth)                                             │
   │          │                                   │   → { status: "ok", service: "medivault-diet-service" }             │
   ├──────────┼───────────────────────────────────┼──────────────────────────────────────────────────────────────────────┤
   │ GET      │ /providers                        │ LLM provider status (patient JWT)                                  │
   │          │                                   │   → { providers: [{name,available,model}],                         │
   │          │                                   │       active_provider: str|null, fallback_chain: str[] }            │
   ├──────────┼───────────────────────────────────┼──────────────────────────────────────────────────────────────────────┤
   │ POST     │ /sessions                         │ Create session + generate initial diet plan (patient JWT)           │
   │          │                                   │   Body: { dietary_preferences: str[],                              │
   │          │                                   │           meal_count_preference: int (3-7, default 5),              │
   │          │                                   │           language_preference: str (default "english"),             │
   │          │                                   │           cuisine_preference: str (default "indian"),               │
   │          │                                   │           regional_preference: str|null }                           │
   │          │                                   │   → { session_id, status, diet_plan: {raw_text, parsed, days,      │
   │          │                                   │        daily_summary, clinical_notes}|null,                         │
   │          │                                   │        current_provider, message_count, created_at }                │
   ├──────────┼───────────────────────────────────┼──────────────────────────────────────────────────────────────────────┤
   │ GET      │ /sessions                         │ List patient's sessions (patient JWT)                              │
   │          │                                   │   Query: status? ("active"|"completed"|"expired"), limit? (1-50)    │
   │          │                                   │   → { sessions: [{session_id, status, current_provider,            │
   │          │                                   │        message_count, created_at, updated_at}], total: int }        │
   ├──────────┼───────────────────────────────────┼──────────────────────────────────────────────────────────────────────┤
   │ GET      │ /sessions/:session_id             │ Get session with latest diet plan (patient JWT, must own)           │
   │          │                                   │   → { session_id, status, diet_plan, current_provider,             │
   │          │                                   │        message_count, created_at }                                  │
   ├──────────┼───────────────────────────────────┼──────────────────────────────────────────────────────────────────────┤
   │ POST     │ /sessions/:session_id/messages    │ Send follow-up chat message (patient JWT, must own)                 │
   │          │                                   │   Body: { message: str (1-2000 chars) }                            │
   │          │                                   │   → { session_id, message_id, role: "assistant", content: str,     │
   │          │                                   │        diet_plan: dict|null, provider_used, provider_switched,      │
   │          │                                   │        previous_provider: str|null }                                │
   ├──────────┼───────────────────────────────────┼──────────────────────────────────────────────────────────────────────┤
   │ GET      │ /sessions/:session_id/messages    │ Chat history for a session (patient JWT, must own)                  │
   │          │                                   │   Query: limit? (1-100, default 50), before? (ISO datetime)         │
   │          │                                   │   → { session_id, messages: [{message_id, role, content,           │
   │          │                                   │        provider_used, is_diet_plan, created_at}],                   │
   │          │                                   │        total: int, has_more: bool }                                 │
   ├──────────┼───────────────────────────────────┼──────────────────────────────────────────────────────────────────────┤
   │ PATCH    │ /sessions/:session_id/complete     │ Mark session completed (patient JWT, must own)                     │
   │          │                                   │   → { session_id, status: "completed" }                            │
   ├──────────┼───────────────────────────────────┼──────────────────────────────────────────────────────────────────────┤
   │ DELETE   │ /sessions/:session_id             │ Delete session + all messages (patient JWT, must own)               │
   │          │                                   │   → 204 No Content                                                 │
   └──────────┴───────────────────────────────────┴──────────────────────────────────────────────────────────────────────┘

   Auth:  JWT Bearer token (same secret as Node backend).
   CORS:  Allowed origins default to localhost:3000, :3001, :8081. Set CORS_ALLOWED_ORIGINS env to add more.
   Rate:  30 req/min global, 15 chat/min per patient.
   Session lifecycle:  active → completed (PATCH) | expired (24h inactivity) | error (LLM failure).
   ══════════════════════════════════════════════════════════════════════════════ */

import { getAccessToken } from '../../api/tokenStorage';

// ── Constants ────────────────────────────────────────────────────────────────
const BASE_URL = 'http://localhost:5001';
const API_PREFIX = '/api/v1/diet';

// ── Module-level session state ──────────────────────────────────────────────
// Stored here so sendChatMessage() can reference the session that
// generateDietPlan() created, without the UI needing to thread it through.
let _sessionId = null;

/** Expose session ID for external callers that may need it. */
export function getSessionId() {
  return _sessionId;
}

/** Allow resetting session (e.g. when user starts a new plan). */
export function clearSession() {
  _sessionId = null;
}

// ── Fetch helper ─────────────────────────────────────────────────────────────

/**
 * Thin wrapper around fetch that:
 *  1. Prepends BASE_URL + API_PREFIX
 *  2. Attaches Content-Type and Authorization headers
 *  3. Throws with the actual error message from the response body on non-ok
 *
 * @param {string}  path     Endpoint path after /api/v1/diet (e.g. "/sessions")
 * @param {object}  options  Standard fetch options (method, body, etc.)
 * @returns {Promise<any>}   Parsed JSON response (or null for 204)
 */
async function apiFetch(path, options = {}) {
  const token = getAccessToken();

  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  // Abort after 90 seconds – diet bot cold-starts sentence-transformers (~15s) + LLM call
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 90_000);

  let res;
  try {
    res = await fetch(`${BASE_URL}${API_PREFIX}${path}`, {
      ...options,
      headers,
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timeoutId);
    if (err.name === 'AbortError') {
      throw new Error('Request timed out. Please try again.');
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }

  // 204 No Content — nothing to parse
  if (res.status === 204) return null;

  // Try to extract a meaningful error from the body
  if (!res.ok) {
    let errorMessage = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      errorMessage = body.detail || body.message || body.error || errorMessage;
    } catch {
      // body wasn't JSON — use status text
      errorMessage = res.statusText || errorMessage;
    }
    throw new Error(errorMessage);
  }

  return res.json();
}

// ── Mapping helpers ──────────────────────────────────────────────────────────

/** Canonical meal-time lookup for meal-name keywords. */
const MEAL_TIME_MAP = {
  'early morning': '6:30 AM',
  breakfast: '8:00 AM',
  'mid-morning': '10:30 AM',
  'mid morning': '10:30 AM',
  'morning snack': '10:30 AM',
  lunch: '12:30 PM',
  'afternoon snack': '4:00 PM',
  'evening snack': '4:00 PM',
  snack: '4:00 PM',
  dinner: '7:30 PM',
  'bed time': '9:30 PM',
  bedtime: '9:30 PM',
  'post-dinner': '9:30 PM',
};

/**
 * Guess a display time from a meal-name string like "Breakfast" or
 * "Mid-Morning Snack".  Falls back to the meal name itself.
 */
function guessTime(mealName) {
  if (!mealName) return '12:00 PM';
  const lower = mealName.toLowerCase().trim();
  for (const [keyword, time] of Object.entries(MEAL_TIME_MAP)) {
    if (lower.includes(keyword)) return time;
  }
  return mealName; // fallback — show the raw label as-is
}

/**
 * Derive a human-friendly plan name from the frontend's dietType.
 */
function derivePlanName(dietType) {
  switch (dietType) {
    case 'veg':
      return 'Personalized Vegetarian Plan';
    case 'vegan':
      return 'Personalized Vegan Plan';
    case 'non-veg':
      return 'Personalized Balanced Plan';
    default:
      return 'Personalized Diet Plan';
  }
}

/**
 * Extract bullet-style tips from raw Markdown text.
 * Looks for lines starting with -, *, or numbered lists inside sections
 * titled "guidelines", "tips", "avoid", "notes", etc.
 */
function extractTipsFromMarkdown(rawText) {
  if (!rawText) return [];

  const tips = [];

  // Match guideline / tip / note / avoid / hydration sections
  const sectionRe =
    /#{1,4}\s*(?:general\s+)?(?:guidelines?|tips?|notes?|foods?\s+to\s+avoid|hydration|recommendations?)[^\n]*\n([\s\S]*?)(?=\n#{1,4}\s|\n\n\n|\Z)/gi;

  let match;
  while ((match = sectionRe.exec(rawText)) !== null) {
    const sectionBody = match[1];
    // Grab bullet lines
    const bullets = sectionBody.match(/^[\s]*[-*•]\s+(.+)/gm);
    if (bullets) {
      for (const b of bullets) {
        const clean = b.replace(/^[\s]*[-*•]\s+/, '').replace(/\*\*/g, '').trim();
        if (clean.length > 5 && clean.length < 300) tips.push(clean);
      }
    }
    // Grab numbered lines (1. …)
    const numbered = sectionBody.match(/^\s*\d+[.)]\s+(.+)/gm);
    if (numbered) {
      for (const n of numbered) {
        const clean = n.replace(/^\s*\d+[.)]\s+/, '').replace(/\*\*/g, '').trim();
        if (clean.length > 5 && clean.length < 300) tips.push(clean);
      }
    }
  }

  // Deduplicate and cap at 8
  return [...new Set(tips)].slice(0, 8);
}

/**
 * Map the bot's diet_plan object (from parse_diet_plan in response_parser.py)
 * to the flat shape the DietPlanner UI expects:
 *
 *   { plan_name, calories_per_day, meals: [{time, name, description, calories}], tips }
 *
 * The bot's plan looks like:
 *   { raw_text, parsed, days: [{day, meals: [{meal_name, food_items?, portion?, calories?}]}],
 *     daily_summary: {calories?, protein?, ...}|null, clinical_notes }
 */
function mapDietPlan(plan, dietType) {
  if (!plan) return null;

  const planName = derivePlanName(dietType);

  // ── Meals: flatten Day 1 meals (show first day in the plan view) ──
  const meals = [];
  const days = plan.days || [];
  const firstDay = days[0]; // Day 1

  if (firstDay && firstDay.meals) {
    for (const m of firstDay.meals) {
      meals.push({
        time: guessTime(m.meal_name),
        name: m.food_items
          ? m.food_items.split(',')[0].trim() // first item as headline
          : m.meal_name || 'Meal',
        description: m.food_items || m.portion || '',
        calories: parseInt(m.calories, 10) || 0,
      });
    }
  }

  // If structured parsing didn't yield meals, try extracting from raw text
  if (meals.length === 0 && plan.raw_text) {
    const fallbackMeals = extractMealsFromRawText(plan.raw_text);
    meals.push(...fallbackMeals);
  }

  // ── Calories per day ──
  let caloriesPerDay = 0;
  if (plan.daily_summary && plan.daily_summary.calories) {
    caloriesPerDay =
      parseInt(String(plan.daily_summary.calories).replace(/[^\d]/g, ''), 10) || 0;
  }
  if (!caloriesPerDay && meals.length > 0) {
    caloriesPerDay = meals.reduce((sum, m) => sum + (m.calories || 0), 0);
  }
  if (!caloriesPerDay) caloriesPerDay = 1800; // sensible fallback

  // ── Tips ──
  let tips = extractTipsFromMarkdown(plan.raw_text);
  if (tips.length === 0) {
    // Default fallback tips
    tips = [
      'Drink at least 8 glasses of water daily',
      'Eat your meals at consistent times',
      'Include a variety of colorful vegetables',
    ];
  }

  return { plan_name: planName, calories_per_day: caloriesPerDay, meals, tips };
}

/**
 * Last-resort meal extraction from raw Markdown when structured parsing failed.
 * Looks for table rows: | MealName | FoodItems | Portion | Calories |
 */
function extractMealsFromRawText(rawText) {
  const meals = [];
  // Match table rows that have at least 3 pipe-delimited cells
  const rowRe = /^\|([^|]+)\|([^|]+)\|([^|]*)\|([^|]*)\|?$/gm;
  let m;
  while ((m = rowRe.exec(rawText)) !== null) {
    const col1 = m[1].trim();
    const col2 = m[2].trim();
    const col3 = m[3].trim();
    const col4 = m[4] ? m[4].trim() : '';

    // Skip header / separator rows
    if (col1.startsWith('-') || col1.startsWith(':')) continue;
    if (/^meal|^time|^slot/i.test(col1)) continue;

    meals.push({
      time: guessTime(col1),
      name: col2.split(',')[0].trim() || col1,
      description: col2,
      calories: parseInt(col4.replace(/[^\d]/g, ''), 10) || 0,
    });
  }
  return meals;
}

// ── Preference mapping ──────────────────────────────────────────────────────

/**
 * Convert the frontend's (dietType, includeEggs) into the bot's
 * CreateSessionRequest fields:
 *   dietary_preferences  — string[]
 *   cuisine_preference   — string
 */
function buildPreferences(dietType, includeEggs) {
  const dietary_preferences = [];

  switch (dietType) {
    case 'veg':
      dietary_preferences.push('vegetarian');
      if (includeEggs) {
        dietary_preferences.push('eggs allowed (ovo-vegetarian)');
      } else {
        dietary_preferences.push('no eggs');
      }
      break;
    case 'vegan':
      dietary_preferences.push('vegan');
      dietary_preferences.push('no dairy', 'no eggs', 'no honey');
      break;
    case 'non-veg':
      dietary_preferences.push('non-vegetarian');
      // includeEggs is implicitly true for non-veg, no need to specify
      break;
    default:
      dietary_preferences.push('vegetarian');
      break;
  }

  return {
    dietary_preferences,
    cuisine_preference: 'indian', // default — UI could expose this later
  };
}

// ── Public API ──────────────────────────────────────────────────────────────

/**
 * Create a diet session and generate the initial AI diet plan.
 *
 *   POST /api/v1/diet/sessions
 *
 * Maps frontend (dietType, includeEggs) → bot's dietary_preferences + cuisine_preference.
 * Stores the returned session_id in module state for subsequent chat calls.
 *
 * @param   {'veg'|'non-veg'|'vegan'} dietType
 * @param   {boolean}                  includeEggs
 * @returns {Promise<{plan_name: string, calories_per_day: number,
 *           meals: {time: string, name: string, description: string, calories: number}[],
 *           tips: string[]}>}
 */
export async function generateDietPlan(dietType, includeEggs) {
  // Reset any previous session
  _sessionId = null;

  const { dietary_preferences, cuisine_preference } = buildPreferences(
    dietType,
    includeEggs,
  );

  let data;
  try {
    data = await apiFetch('/sessions', {
      method: 'POST',
      body: JSON.stringify({
        dietary_preferences,
        cuisine_preference,
        meal_count_preference: 5,
        language_preference: 'english',
        regional_preference: null,
      }),
    });
  } catch (err) {
    // Network-level failure (ECONNREFUSED, DNS, etc.)
    if (
      err instanceof TypeError ||
      /fetch|network|ECONNREFUSED|Failed to fetch/i.test(err.message)
    ) {
      throw new Error('Diet service unavailable. Please try again later.');
    }
    throw err;
  }

  // Store session for chat
  _sessionId = data.session_id;

  // Map the bot's response to the shape the UI expects
  const mapped = mapDietPlan(data.diet_plan, dietType);

  if (mapped) return mapped;

  // Absolute fallback — bot returned no plan (should not happen normally)
  return {
    plan_name: derivePlanName(dietType),
    calories_per_day: 1800,
    meals: [],
    tips: ['Your diet plan is being prepared. Please try again in a moment.'],
  };
}

/**
 * Send a follow-up chat message in the current diet session.
 *
 *   POST /api/v1/diet/sessions/{session_id}/messages
 *
 * @param   {string}       userMessage   The patient's message (1-2000 chars)
 * @param   {object|null}  currentPlan   The currently displayed plan (unused by bot but
 *                                       available for future client-side context)
 * @param   {'veg'|'non-veg'|'vegan'} dietType     For re-mapping an updated plan
 * @param   {boolean}      includeEggs   For re-mapping an updated plan
 * @returns {Promise<{reply: string, updated_plan: object|null}>}
 *          reply        — The assistant's Markdown response.
 *          updated_plan — Mapped plan if the assistant generated a new one, else null.
 */
export async function sendChatMessage(userMessage, currentPlan, dietType, includeEggs) {
  if (!_sessionId) {
    throw new Error(
      'No active diet session. Please generate a diet plan first.',
    );
  }

  // Send message to bot
  const chatData = await apiFetch(`/sessions/${_sessionId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ message: userMessage }),
  });

  const reply = chatData.content || '';

  // The bot's ChatResponse.diet_plan is currently always null.
  // If it ever gets populated, map it.  Otherwise check if the reply
  // text contains a new plan (breakfast + lunch + dinner keywords)
  // and fetch the updated session to get the parsed plan.
  let updated_plan = null;

  if (chatData.diet_plan) {
    // Bot returned an inline updated plan
    updated_plan = mapDietPlan(chatData.diet_plan, dietType);
  } else if (responseContainsPlan(reply)) {
    // Bot generated a new plan within the reply text.
    // Fetch the session to get the updated parsed plan.
    try {
      const session = await apiFetch(`/sessions/${_sessionId}`);
      if (session.diet_plan) {
        updated_plan = mapDietPlan(session.diet_plan, dietType);
      }
    } catch {
      // Non-critical — the reply text already has the info
    }
  }

  return { reply, updated_plan };
}

/**
 * Quick heuristic — mirrors the bot's _response_contains_plan().
 * Returns true if the text looks like it includes a new diet plan.
 */
function responseContainsPlan(text) {
  if (!text) return false;
  const lower = text.toLowerCase();
  const indicators = ['breakfast', 'lunch', 'dinner', '| time', '| meal', 'diet plan'];
  const hits = indicators.filter((i) => lower.includes(i)).length;
  return hits >= 3;
}
