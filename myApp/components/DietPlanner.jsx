'use client';
import React, { useState, useRef, useEffect } from 'react';
import { generateDietPlan, sendChatMessage } from '../src/services/dietApi';

/* ════════════════════════════════════════════════════════════
   INLINE SVG ICONS
   ════════════════════════════════════════════════════════════ */
const LeafIcon = () => (
  <svg
    width="48"
    height="48"
    viewBox="0 0 24 24"
    fill="none"
    stroke="#4A7C59"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M17 8C8 10 5.9 16.17 3.82 21.34l1.89.66.95-2.3c.48.17.98.3 1.34.3C19 20 22 3 22 3c-1 2-8 2.25-13 3.25S2 11.5 2 13.5s1.75 3.75 1.75 3.75" />
    <path d="M9 14c1.12-1.12 2.92-1.68 4-1.5" />
  </svg>
);

const SendIcon = () => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="white"
    stroke="none"
  >
    <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
  </svg>
);

const SpinnerIcon = () => (
  <svg
    className="animate-spin h-5 w-5 text-white inline-block mr-2"
    viewBox="0 0 24 24"
    fill="none"
  >
    <circle
      className="opacity-25"
      cx="12"
      cy="12"
      r="10"
      stroke="currentColor"
      strokeWidth="4"
    />
    <path
      className="opacity-75"
      fill="currentColor"
      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
    />
  </svg>
);

/* ════════════════════════════════════════════════════════════
   BOLD TEXT PARSER  — **text** → <strong>text</strong>
   ════════════════════════════════════════════════════════════ */
function renderBoldText(text) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

/* ════════════════════════════════════════════════════════════
   QUICK-REPLY CHIPS DATA
   ════════════════════════════════════════════════════════════ */
const QUICK_REPLIES = [
  'Add more protein',
  'Make it lighter',
  "I don't like this meal",
  'Add more variety',
  'Reduce carbs',
];

/* ════════════════════════════════════════════════════════════
   DIET OPTIONS DATA
   ════════════════════════════════════════════════════════════ */
const DIET_OPTIONS = [
  { value: 'vegan', emoji: '🌱', label: 'Vegan', desc: 'Plant-based only' },
  {
    value: 'vegetarian',
    emoji: '🥬',
    label: 'Vegetarian',
    desc: 'No meat or fish',
  },
  {
    value: 'non-veg',
    emoji: '🍗',
    label: 'Non-Veg',
    desc: 'All foods included',
  },
];

/* ════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ════════════════════════════════════════════════════════════ */
export default function DietPlanner() {
  /* ── State ──────────────────────────────────────────────── */
  const [currentScreen, setCurrentScreen] = useState('home');
  const [dietType, setDietType] = useState('vegetarian');
  const [includeEggs, setIncludeEggs] = useState(true);
  const [mealPlan, setMealPlan] = useState(null);
  const [chatHistory, setChatHistory] = useState([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [generateError, setGenerateError] = useState(null);

  const chatEndRef = useRef(null);

  const navigate = (screen) => setCurrentScreen(screen);

  /* ── Auto-scroll chat ───────────────────────────────────── */
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory, isChatLoading]);

  /* ── Handlers ───────────────────────────────────────────── */
  const handleGenerate = async () => {
    setIsGenerating(true);
    setGenerateError(null);
    try {
      const plan = await generateDietPlan(dietType, includeEggs);
      if (!plan.meals || plan.meals.length === 0) {
        setGenerateError('No meals were returned. Try adjusting your preferences.');
      } else {
        setMealPlan(plan);
      }
      navigate('plan');
    } catch (err) {
      setGenerateError(err.message || "Couldn't generate your plan. Please try again.");
      navigate('plan');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSendMessage = async (overrideText) => {
    const text = (overrideText || chatInput).trim();
    if (!text || isChatLoading) return;

    const userMsg = {
      id: Date.now(),
      role: 'user',
      text,
      timestamp: new Date(),
    };
    setChatHistory((prev) => [...prev, userMsg]);
    setChatInput('');
    setIsChatLoading(true);

    try {
      const response = await sendChatMessage(
        text,
        mealPlan,
        dietType,
        includeEggs,
      );
      const botMsg = {
        id: Date.now() + 1,
        role: 'bot',
        text: response.reply,
        timestamp: new Date(),
      };
      setChatHistory((prev) => [...prev, botMsg]);
      if (response.updated_plan) {
        setMealPlan(response.updated_plan);
      }
    } catch {
      setChatHistory((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: 'bot',
          text: 'Sorry, I had trouble processing that. Please try again.',
          timestamp: new Date(),
        },
      ]);
    } finally {
      setIsChatLoading(false);
    }
  };

  const openChat = () => {
    if (chatHistory.length === 0 && mealPlan) {
      setChatHistory([
        {
          id: 0,
          role: 'bot',
          text: `Here's your **${mealPlan.plan_name}**! 🎉\nYou can tell me what you'd like to change — swap a meal, adjust calories, add preferences, etc. I'm here to help!`,
          timestamp: new Date(),
          showQuickReplies: true,
        },
      ]);
    }
    navigate('chat');
  };

  const userMessageCount = chatHistory.filter((m) => m.role === 'user').length;

  /* ════════════════════════════════════════════════════════
     SCREEN 1 — HOME / LANDING
     ════════════════════════════════════════════════════════ */
  if (currentScreen === 'home') {
    return (
      <div
        className="flex flex-col items-center justify-center min-h-screen px-5 py-8 mx-auto max-w-[430px]"
        style={{ backgroundColor: '#F0EDE6' }}
      >
        {/* Icon circle */}
        <div
          className="w-28 h-28 rounded-full flex items-center justify-center shadow-lg"
          style={{ backgroundColor: '#D4EAD9' }}
        >
          <LeafIcon />
        </div>

        {/* Title */}
        <h1
          className="mt-8 mb-2 text-4xl font-bold text-center"
          style={{ fontFamily: 'Georgia, serif', color: '#1A1A1A' }}
        >
          Diet Planner
        </h1>

        {/* Subtitle */}
        <p
          className="text-base text-center"
          style={{ fontFamily: 'system-ui, sans-serif', color: '#888888' }}
        >
          Your personal AI diet assistant
        </p>

        {/* Description */}
        <p
          className="mt-3 mb-10 text-sm text-center max-w-xs"
          style={{ fontFamily: 'system-ui, sans-serif', color: '#888888' }}
        >
          Get a customized meal plan based on your dietary preferences, then
          fine-tune it through chat.
        </p>

        {/* CTA */}
        <button
          onClick={() => navigate('preferences')}
          className="w-full max-w-xs py-4 rounded-full text-white font-semibold text-base tracking-wide shadow-md transition-all duration-200 hover:brightness-110 hover:scale-[1.02] active:scale-[0.98]"
          style={{
            backgroundColor: '#4A7C59',
            fontFamily: 'system-ui, sans-serif',
          }}
        >
          Generate My Diet
        </button>

        {/* Feature badges */}
        <div className="flex items-center justify-center gap-6 mt-10">
          {[
            { emoji: '🥗', label: 'Personalized' },
            { emoji: '🤖', label: 'AI-Powered' },
            { emoji: '💬', label: 'Chat to Refine' },
          ].map((b) => (
            <span
              key={b.label}
              className="flex items-center gap-1.5 text-xs"
              style={{
                color: '#888888',
                fontFamily: 'system-ui, sans-serif',
              }}
            >
              <span className="text-sm">{b.emoji}</span>
              {b.label}
            </span>
          ))}
        </div>
      </div>
    );
  }

  /* ════════════════════════════════════════════════════════
     SCREEN 2 — PREFERENCES
     ════════════════════════════════════════════════════════ */
  if (currentScreen === 'preferences') {
    const showEggToggle =
      dietType === 'vegan' || dietType === 'vegetarian';

    return (
      <div
        className="relative flex flex-col min-h-screen px-5 pt-6 pb-28 mx-auto max-w-[430px]"
        style={{ backgroundColor: '#F0EDE6' }}
      >
        {/* Back */}
        <button
          onClick={() => navigate('home')}
          className="flex items-center gap-1 text-sm mb-6 bg-transparent border-none cursor-pointer"
          style={{
            color: '#888888',
            fontFamily: 'system-ui, sans-serif',
          }}
        >
          ← Back
        </button>

        {/* Page heading */}
        <h1
          className="text-3xl font-bold"
          style={{ fontFamily: 'Georgia, serif', color: '#1A1A1A' }}
        >
          Your Preferences
        </h1>
        <p
          className="text-sm mt-1"
          style={{ color: '#888888', fontFamily: 'system-ui, sans-serif' }}
        >
          Choose your dietary style
        </p>

        {/* Diet type cards */}
        <div className="flex flex-col gap-3 mt-6">
          {DIET_OPTIONS.map((opt) => {
            const isActive = dietType === opt.value;
            return (
              <button
                key={opt.value}
                onClick={() => setDietType(opt.value)}
                className="w-full rounded-2xl border-2 p-4 flex items-center cursor-pointer transition-all duration-200 hover:shadow-md bg-transparent"
                style={{
                  backgroundColor: isActive ? '#E8F4ED' : '#FFFFFF',
                  borderColor: isActive ? '#4A7C59' : '#E0DDD6',
                }}
              >
                {/* Emoji square */}
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center text-xl flex-shrink-0"
                  style={{
                    backgroundColor: isActive ? '#d2eddb' : '#F5F4F1',
                  }}
                >
                  {opt.emoji}
                </div>
                {/* Labels */}
                <div className="ml-3 flex flex-col items-start text-left">
                  <span
                    className="font-semibold text-base"
                    style={{
                      color: '#1A1A1A',
                      fontFamily: 'system-ui, sans-serif',
                    }}
                  >
                    {opt.label}
                  </span>
                  <span
                    className="text-xs"
                    style={{
                      color: '#888888',
                      fontFamily: 'system-ui, sans-serif',
                    }}
                  >
                    {opt.desc}
                  </span>
                </div>
                {/* Checkmark */}
                {isActive && (
                  <div
                    className="ml-auto w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0"
                    style={{ backgroundColor: '#4A7C59' }}
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="white"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Egg toggle card */}
        <div
          className="overflow-hidden transition-all duration-300 ease-in-out"
          style={{
            maxHeight: showEggToggle ? '120px' : '0px',
            opacity: showEggToggle ? 1 : 0,
            marginTop: showEggToggle ? '16px' : '0px',
          }}
        >
          <div
            className="rounded-2xl border-2 p-4 flex items-center justify-between"
            style={{
              backgroundColor: '#FDF6EC',
              borderColor: '#C8963E',
            }}
          >
            {/* Left */}
            <div className="flex items-center">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center text-xl flex-shrink-0"
                style={{ backgroundColor: '#F9EDD8' }}
              >
                🥚
              </div>
              <div className="ml-3 flex flex-col items-start">
                <span
                  className="font-semibold text-base"
                  style={{
                    color: '#1A1A1A',
                    fontFamily: 'system-ui, sans-serif',
                  }}
                >
                  Include Eggs
                </span>
                <span
                  className="text-xs"
                  style={{
                    color: '#888888',
                    fontFamily: 'system-ui, sans-serif',
                  }}
                >
                  Allow egg-based dishes
                </span>
              </div>
            </div>

            {/* Toggle */}
            <button
              onClick={() => setIncludeEggs(!includeEggs)}
              className="relative w-12 h-6 rounded-full transition-colors duration-200 flex-shrink-0 border-none cursor-pointer p-0"
              style={{
                backgroundColor: includeEggs ? '#C8963E' : '#D1D5DB',
              }}
              aria-label="Toggle eggs"
            >
              <div
                className="absolute top-0.5 w-5 h-5 bg-white rounded-full shadow-sm transition-transform duration-200"
                style={{
                  transform: includeEggs
                    ? 'translateX(26px)'
                    : 'translateX(2px)',
                }}
              />
            </button>
          </div>
        </div>

        {/* Sticky bottom CTA */}
        <div
          className="fixed bottom-0 left-0 right-0 px-5 py-4 z-10"
          style={{ backgroundColor: '#F0EDE6' }}
        >
          <div className="mx-auto max-w-[430px]">
            <button
              onClick={handleGenerate}
              disabled={isGenerating}
              className="w-full py-4 rounded-full text-white font-semibold text-base shadow-md transition-all duration-200 hover:brightness-110 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-75 disabled:cursor-not-allowed disabled:hover:scale-100 border-none cursor-pointer"
              style={{
                backgroundColor: '#4A7C59',
                fontFamily: 'system-ui, sans-serif',
              }}
            >
              {isGenerating ? (
                <span className="flex items-center justify-center gap-2">
                  <SpinnerIcon />
                  Generating...
                </span>
              ) : (
                'Generate Diet Plan ✨'
              )}
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ════════════════════════════════════════════════════════
     SCREEN 3 — DIET PLAN DISPLAY
     ════════════════════════════════════════════════════════ */
  if (currentScreen === 'plan') {
    return (
      <div
        className="relative flex flex-col min-h-screen px-5 pt-6 pb-28 mx-auto max-w-[430px]"
        style={{ backgroundColor: '#F0EDE6' }}
      >
        {/* Back */}
        <button
          onClick={() => navigate('preferences')}
          className="flex items-center gap-1 text-sm mb-6 bg-transparent border-none cursor-pointer"
          style={{
            color: '#888888',
            fontFamily: 'system-ui, sans-serif',
          }}
        >
          ← Back
        </button>

        {/* Error state */}
        {generateError ? (
          <div className="rounded-2xl p-5 border" style={{ backgroundColor: '#FEE2E2', borderColor: '#FECACA' }}>
            <p
              className="text-sm mb-3"
              style={{ color: '#991B1B', fontFamily: 'system-ui, sans-serif' }}
            >
              {generateError}
            </p>
            <button
              onClick={handleGenerate}
              className="px-5 py-2 rounded-full text-white text-sm font-semibold border-none cursor-pointer transition-all duration-200 hover:scale-[1.02] active:scale-[0.98]"
              style={{ backgroundColor: '#4A7C59' }}
            >
              {isGenerating ? (
                <span className="flex items-center gap-2">
                  <SpinnerIcon />
                  Retrying...
                </span>
              ) : (
                'Retry'
              )}
            </button>
          </div>
        ) : !mealPlan ? (
          /* Skeleton loading */
          <div className="flex flex-col gap-4 mt-2">
            <div
              className="h-10 w-3/4 rounded-xl animate-pulse"
              style={{ backgroundColor: '#E0DDD6' }}
            />
            <div
              className="h-5 w-1/2 rounded-lg animate-pulse"
              style={{ backgroundColor: '#E0DDD6' }}
            />
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="rounded-2xl p-4 animate-pulse"
                style={{ backgroundColor: '#E8E5DE', height: '110px' }}
              />
            ))}
          </div>
        ) : (
          /* Plan content */
          <>
            {/* Plan header */}
            <h1
              className="text-3xl font-bold"
              style={{ fontFamily: 'Georgia, serif', color: '#1A1A1A' }}
            >
              {mealPlan.plan_name}
            </h1>
            <p
              className="flex items-center gap-1 text-sm mt-1"
              style={{
                color: '#888888',
                fontFamily: 'system-ui, sans-serif',
              }}
            >
              <span>🔥</span> {mealPlan.calories_per_day} kcal / day
            </p>

            {/* Meals list */}
            <div className="flex flex-col gap-4 mt-6">
              {mealPlan.meals.map((meal, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl p-4"
                  style={{
                    backgroundColor: '#FFFFFF',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.07)',
                  }}
                >
                  {/* Top row */}
                  <div className="flex justify-between items-center">
                    <span
                      className="text-xs font-medium px-3 py-1 rounded-full text-white"
                      style={{ backgroundColor: '#5A8F6A' }}
                    >
                      {meal.time}
                    </span>
                    <span
                      className="text-xs"
                      style={{
                        color: '#888888',
                        fontFamily: 'system-ui, sans-serif',
                      }}
                    >
                      {meal.calories} kcal
                    </span>
                  </div>
                  {/* Meal name */}
                  <h3
                    className="font-bold text-base mt-2"
                    style={{
                      fontFamily: 'Georgia, serif',
                      color: '#1A1A1A',
                    }}
                  >
                    {meal.name}
                  </h3>
                  {/* Description */}
                  <p
                    className="text-sm mt-1 leading-relaxed"
                    style={{
                      color: '#888888',
                      fontFamily: 'system-ui, sans-serif',
                    }}
                  >
                    {meal.description}
                  </p>
                </div>
              ))}
            </div>

            {/* Tips card */}
            {mealPlan.tips && mealPlan.tips.length > 0 && (
              <div
                className="rounded-2xl p-4 mt-3"
                style={{ backgroundColor: '#F0F7F2' }}
              >
                <div className="flex items-center gap-1.5">
                  <span className="text-sm">💡</span>
                  <span
                    className="font-semibold text-sm"
                    style={{
                      color: '#1A1A1A',
                      fontFamily: 'system-ui, sans-serif',
                    }}
                  >
                    Tips
                  </span>
                </div>
                <div className="flex flex-col gap-1.5 mt-2">
                  {mealPlan.tips.map((tip, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <span
                        className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0"
                        style={{ backgroundColor: '#4A7C59' }}
                      />
                      <span
                        className="text-sm"
                        style={{
                          color: '#3D3D3D',
                          fontFamily: 'system-ui, sans-serif',
                        }}
                      >
                        {tip}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* Sticky bottom CTA */}
        {mealPlan && !generateError && (
          <div
            className="fixed bottom-0 left-0 right-0 px-5 py-4 z-10"
            style={{ backgroundColor: '#F0EDE6' }}
          >
            <div className="mx-auto max-w-[430px]">
              <button
                onClick={openChat}
                className="w-full py-4 rounded-full text-white font-semibold text-base shadow-md transition-all duration-200 hover:brightness-110 hover:scale-[1.02] active:scale-[0.98] border-none cursor-pointer"
                style={{
                  backgroundColor: '#4A7C59',
                  fontFamily: 'system-ui, sans-serif',
                }}
              >
                💬 Customize via Chat
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  /* ════════════════════════════════════════════════════════
     SCREEN 4 — CHAT INTERFACE
     ════════════════════════════════════════════════════════ */
  if (currentScreen === 'chat') {
    const canSend = chatInput.trim().length > 0 && !isChatLoading;

    return (
      <div
        className="flex flex-col min-h-screen mx-auto max-w-[430px]"
        style={{ backgroundColor: '#F0EDE6', height: '100vh' }}
      >
        {/* Header bar */}
        <div
          className="flex items-center justify-between px-4 py-3 flex-shrink-0"
          style={{
            backgroundColor: '#FFFFFF',
            boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
          }}
        >
          <div className="flex items-center">
            <button
              onClick={() => navigate('plan')}
              className="text-lg bg-transparent border-none cursor-pointer p-1"
              style={{ color: '#1A1A1A' }}
              aria-label="Back"
            >
              ←
            </button>
            <div className="ml-3">
              <p
                className="font-semibold text-base leading-tight"
                style={{
                  color: '#1A1A1A',
                  fontFamily: 'system-ui, sans-serif',
                }}
              >
                Diet Chat
              </p>
              <p
                className="text-xs"
                style={{
                  color: '#888888',
                  fontFamily: 'system-ui, sans-serif',
                }}
              >
                Customize your diet plan
              </p>
            </div>
          </div>
          <div className="w-2.5 h-2.5 rounded-full animate-pulse" style={{ backgroundColor: '#4ade80' }} />
        </div>

        {/* Chat messages area */}
        <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-3">
          {chatHistory.map((msg, idx) => {
            if (msg.role === 'bot') {
              return (
                <React.Fragment key={msg.id}>
                  {/* Bot bubble */}
                  <div
                    className="max-w-[80%] self-start p-3 px-4"
                    style={{
                      backgroundColor: '#FFFFFF',
                      borderRadius: '16px 16px 16px 4px',
                      boxShadow: '0 2px 8px rgba(0,0,0,0.07)',
                    }}
                  >
                    <p
                      className="text-sm leading-relaxed whitespace-pre-line"
                      style={{
                        color: '#3D3D3D',
                        fontFamily: 'system-ui, sans-serif',
                      }}
                    >
                      {renderBoldText(msg.text)}
                    </p>
                  </div>
                  {/* Quick reply chips — only below the first bot message, only if no user messages yet */}
                  {msg.showQuickReplies && userMessageCount === 0 && (
                    <div className="flex flex-wrap gap-2 mt-1 self-start max-w-[85%]">
                      {QUICK_REPLIES.map((chip) => (
                        <button
                          key={chip}
                          onClick={() => handleSendMessage(chip)}
                          className="rounded-full border px-3 py-1.5 text-xs cursor-pointer transition-all duration-200 hover:shadow-sm bg-transparent"
                          style={{
                            borderColor: '#4A7C59',
                            color: '#3D7A4F',
                            fontFamily: 'system-ui, sans-serif',
                            backgroundColor: '#FFFFFF',
                          }}
                          onMouseEnter={(e) =>
                            (e.currentTarget.style.backgroundColor = '#E8F4ED')
                          }
                          onMouseLeave={(e) =>
                            (e.currentTarget.style.backgroundColor = '#FFFFFF')
                          }
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  )}
                </React.Fragment>
              );
            }
            /* User bubble */
            return (
              <div
                key={msg.id}
                className="max-w-[75%] self-end p-3 px-4"
                style={{
                  backgroundColor: '#4A7C59',
                  borderRadius: '16px 4px 16px 16px',
                }}
              >
                <p
                  className="text-sm text-white leading-relaxed"
                  style={{ fontFamily: 'system-ui, sans-serif' }}
                >
                  {msg.text}
                </p>
              </div>
            );
          })}

          {/* Typing indicator */}
          {isChatLoading && (
            <div
              className="max-w-[80%] self-start p-3 px-4 flex items-center gap-1"
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: '16px 16px 16px 4px',
                boxShadow: '0 2px 8px rgba(0,0,0,0.07)',
              }}
            >
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="w-2 h-2 rounded-full inline-block"
                  style={{
                    backgroundColor: '#9CA3AF',
                    animation: `typingBounce 1.2s ease-in-out ${i * 0.15}s infinite`,
                  }}
                />
              ))}
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Bottom input bar */}
        <div
          className="flex items-center gap-2 px-4 py-3 flex-shrink-0"
          style={{
            backgroundColor: '#FFFFFF',
            borderTop: '1px solid #F1F1F1',
          }}
        >
          <input
            type="text"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSendMessage();
              }
            }}
            disabled={isChatLoading}
            placeholder="Ask me to tweak your diet..."
            className="flex-1 rounded-full px-4 py-2.5 text-sm outline-none border-none disabled:opacity-60"
            style={{
              backgroundColor: '#F0EDE6',
              color: '#3D3D3D',
              fontFamily: 'system-ui, sans-serif',
            }}
          />
          <button
            onClick={() => handleSendMessage()}
            disabled={!canSend}
            className="w-10 h-10 rounded-full flex items-center justify-center border-none cursor-pointer transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
            style={{ backgroundColor: '#4A7C59' }}
            aria-label="Send message"
          >
            <SendIcon />
          </button>
        </div>

        {/* Typing bounce keyframe — injected once */}
        <style>{`
          @keyframes typingBounce {
            0%, 60%, 100% { transform: translateY(0); }
            30% { transform: translateY(-6px); }
          }
        `}</style>
      </div>
    );
  }

  /* Fallback (should never render) */
  return null;
}
