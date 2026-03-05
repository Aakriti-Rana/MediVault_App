/**
 * AIDietPlanner — React Native version of the AI Diet Planner.
 *
 * 4 screens managed by local state:
 *   home → preferences → plan → chat
 *
 * Calls generateDietPlan() and sendChatMessage() from dietApi.js
 * which talk to the FastAPI diet microservice on port 5001.
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  FlatList,
  Switch,
  Animated,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { generateDietPlan, sendChatMessage } from '@/src/services/dietApi';

type DietTypeValue = 'veg' | 'vegan' | 'non-veg';

// ── Data ─────────────────────────────────────────────────────────────────────

const DIET_OPTIONS = [
  { value: 'vegan' as DietTypeValue, icon: 'leaf' as const, label: 'Vegan', desc: 'Plant-based only' },
  { value: 'veg' as DietTypeValue, icon: 'nutrition' as const, label: 'Vegetarian', desc: 'No meat or fish' },
  { value: 'non-veg' as DietTypeValue, icon: 'restaurant' as const, label: 'Non-Veg', desc: 'All foods included' },
];

const QUICK_REPLIES = [
  'Add more protein',
  'Make it lighter',
  "I don't like this meal",
  'Add more variety',
  'Reduce carbs',
];

// ── Types ────────────────────────────────────────────────────────────────────

type Screen = 'home' | 'preferences' | 'plan' | 'chat';

interface MealItem {
  time: string;
  name: string;
  description: string;
  calories: number;
}

interface DietPlanData {
  plan_name: string;
  calories_per_day: number;
  meals: MealItem[];
  tips: string[];
}

interface ChatMessage {
  id: number;
  role: 'user' | 'bot';
  text: string;
  timestamp: Date;
  showQuickReplies?: boolean;
}

// ── Bold text renderer ───────────────────────────────────────────────────────

function BoldText({ text, style }: { text: string; style?: any }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <Text style={style}>
      {parts.map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <Text key={i} style={{ fontWeight: '700' }}>
              {part.slice(2, -2)}
            </Text>
          );
        }
        return <Text key={i}>{part}</Text>;
      })}
    </Text>
  );
}

// ── Component ────────────────────────────────────────────────────────────────

export default function AIDietPlanner() {
  const [currentScreen, setCurrentScreen] = useState<Screen>('home');
  const [dietType, setDietType] = useState<DietTypeValue>('veg');
  const [includeEggs, setIncludeEggs] = useState(true);
  const [mealPlan, setMealPlan] = useState<DietPlanData | null>(null);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [generateError, setGenerateError] = useState<string | null>(null);

  const chatListRef = useRef<FlatList>(null);

  const navigate = (screen: Screen) => setCurrentScreen(screen);

  // ── Auto-scroll chat ────────────────────────────────────────
  useEffect(() => {
    if (chatHistory.length > 0) {
      setTimeout(() => chatListRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }, [chatHistory, isChatLoading]);

  // ── Handlers ────────────────────────────────────────────────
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
    } catch (err: any) {
      setGenerateError(err.message || "Couldn't generate your plan. Please try again.");
      navigate('plan');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSendMessage = useCallback(
    async (overrideText?: string) => {
      const text = (overrideText || chatInput).trim();
      if (!text || isChatLoading) return;

      const userMsg: ChatMessage = {
        id: Date.now(),
        role: 'user',
        text,
        timestamp: new Date(),
      };
      setChatHistory((prev) => [...prev, userMsg]);
      setChatInput('');
      setIsChatLoading(true);

      try {
        const response = await sendChatMessage(text, mealPlan, dietType, includeEggs);
        const botMsg: ChatMessage = {
          id: Date.now() + 1,
          role: 'bot',
          text: response.reply,
          timestamp: new Date(),
        };
        setChatHistory((prev) => [...prev, botMsg]);
        if (response.updated_plan) {
          setMealPlan(response.updated_plan as DietPlanData);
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
    },
    [chatInput, isChatLoading, mealPlan, dietType, includeEggs],
  );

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

  /* ══════════════════════════════════════════════════════════
     SCREEN 1 — HOME / LANDING
     ══════════════════════════════════════════════════════════ */
  if (currentScreen === 'home') {
    return (
      <View style={s.homeBg}>
        {/* Icon circle */}
        <View style={s.homeIconCircle}>
          <Ionicons name="leaf" size={40} color="#4A7C59" />
        </View>

        {/* Title */}
        <Text style={s.homeTitle}>Diet Planner</Text>
        <Text style={s.homeSubtitle}>Your personal AI diet assistant</Text>
        <Text style={s.homeDesc}>
          Get a customized meal plan based on your dietary preferences, then
          fine-tune it through chat.
        </Text>

        {/* CTA */}
        <TouchableOpacity
          style={s.homeCTA}
          onPress={() => navigate('preferences')}
          activeOpacity={0.85}
        >
          <Text style={s.homeCTAText}>Generate My Diet</Text>
        </TouchableOpacity>

        {/* Feature badges */}
        <View style={s.homeBadges}>
          {([
            { emoji: '🥗', label: 'Personalized' },
            { emoji: '🤖', label: 'AI-Powered' },
            { emoji: '💬', label: 'Chat to Refine' },
          ] as const).map((b) => (
            <View key={b.label} style={s.homeBadge}>
              <Text style={{ fontSize: 14 }}>{b.emoji}</Text>
              <Text style={s.homeBadgeLabel}>{b.label}</Text>
            </View>
          ))}
        </View>
      </View>
    );
  }

  /* ══════════════════════════════════════════════════════════
     SCREEN 2 — PREFERENCES
     ══════════════════════════════════════════════════════════ */
  if (currentScreen === 'preferences') {
    const showEggToggle = dietType === 'vegan' || dietType === 'veg';

    return (
      <View style={s.prefBg}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: 100 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Back */}
          <TouchableOpacity style={s.backBtn} onPress={() => navigate('home')}>
            <Ionicons name="arrow-back" size={20} color="#888" />
            <Text style={s.backText}>Back</Text>
          </TouchableOpacity>

          {/* Heading */}
          <Text style={s.prefTitle}>Your Preferences</Text>
          <Text style={s.prefSubtitle}>Choose your dietary style</Text>

          {/* Diet cards */}
          <View style={{ gap: 12, marginTop: 20 }}>
            {DIET_OPTIONS.map((opt) => {
              const isActive = dietType === opt.value;
              return (
                <TouchableOpacity
                  key={opt.value}
                  style={[
                    s.dietCard,
                    isActive && s.dietCardActive,
                  ]}
                  onPress={() => setDietType(opt.value)}
                  activeOpacity={0.8}
                >
                  <View style={[s.dietCardIcon, isActive && s.dietCardIconActive]}>
                    <Ionicons name={opt.icon} size={22} color={isActive ? '#4A7C59' : '#888'} />
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={s.dietCardLabel}>{opt.label}</Text>
                    <Text style={s.dietCardDesc}>{opt.desc}</Text>
                  </View>
                  {isActive && (
                    <View style={s.dietCardCheck}>
                      <Ionicons name="checkmark" size={14} color="#FFF" />
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Egg toggle */}
          {showEggToggle && (
            <View style={s.eggCard}>
              <View style={s.eggLeft}>
                <View style={s.eggIcon}>
                  <Text style={{ fontSize: 20 }}>🥚</Text>
                </View>
                <View style={{ marginLeft: 12 }}>
                  <Text style={s.eggLabel}>Include Eggs</Text>
                  <Text style={s.eggDesc}>Allow egg-based dishes</Text>
                </View>
              </View>
              <Switch
                value={includeEggs}
                onValueChange={setIncludeEggs}
                trackColor={{ false: '#D1D5DB', true: '#C8963E' }}
                thumbColor="#FFF"
              />
            </View>
          )}
        </ScrollView>

        {/* Sticky CTA */}
        <View style={s.stickyCTA}>
          <TouchableOpacity
            style={[s.ctaButton, isGenerating && { opacity: 0.75 }]}
            onPress={handleGenerate}
            disabled={isGenerating}
            activeOpacity={0.85}
          >
            {isGenerating ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <ActivityIndicator size="small" color="#FFF" />
                <Text style={s.ctaButtonText}>Generating...</Text>
              </View>
            ) : (
              <Text style={s.ctaButtonText}>Generate Diet Plan ✨</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  /* ══════════════════════════════════════════════════════════
     SCREEN 3 — DIET PLAN DISPLAY
     ══════════════════════════════════════════════════════════ */
  if (currentScreen === 'plan') {
    return (
      <View style={s.planBg}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: 100 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Back */}
          <TouchableOpacity style={s.backBtn} onPress={() => navigate('preferences')}>
            <Ionicons name="arrow-back" size={20} color="#888" />
            <Text style={s.backText}>Back</Text>
          </TouchableOpacity>

          {/* Error state */}
          {generateError ? (
            <View style={s.errorCard}>
              <Text style={s.errorText}>{generateError}</Text>
              <TouchableOpacity
                style={s.retryBtn}
                onPress={handleGenerate}
                disabled={isGenerating}
              >
                {isGenerating ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <ActivityIndicator size="small" color="#FFF" />
                    <Text style={s.retryBtnText}>Retrying...</Text>
                  </View>
                ) : (
                  <Text style={s.retryBtnText}>Retry</Text>
                )}
              </TouchableOpacity>
            </View>
          ) : !mealPlan ? (
            /* Skeleton loading */
            <View style={{ gap: 14, marginTop: 8 }}>
              <View style={[s.skeleton, { width: '75%', height: 32 }]} />
              <View style={[s.skeleton, { width: '50%', height: 18 }]} />
              {[1, 2, 3].map((i) => (
                <View key={i} style={[s.skeleton, { height: 100, borderRadius: 16 }]} />
              ))}
            </View>
          ) : (
            /* Plan content */
            <>
              <Text style={s.planTitle}>{mealPlan.plan_name}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
                <Text style={{ fontSize: 14 }}>🔥</Text>
                <Text style={s.planCalories}>
                  {' '}{mealPlan.calories_per_day} kcal / day
                </Text>
              </View>

              {/* Meals */}
              <View style={{ gap: 14, marginTop: 20 }}>
                {mealPlan.meals.map((meal, idx) => (
                  <View key={idx} style={s.mealCard}>
                    <View style={s.mealTop}>
                      <View style={s.mealTimeBadge}>
                        <Text style={s.mealTimeText}>{meal.time}</Text>
                      </View>
                      <Text style={s.mealCalText}>{meal.calories} kcal</Text>
                    </View>
                    <Text style={s.mealName}>{meal.name}</Text>
                    <Text style={s.mealDesc}>{meal.description}</Text>
                  </View>
                ))}
              </View>

              {/* Tips card */}
              {mealPlan.tips && mealPlan.tips.length > 0 && (
                <View style={s.tipsCard}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={{ fontSize: 14 }}>💡</Text>
                    <Text style={s.tipsTitle}>Tips</Text>
                  </View>
                  <View style={{ gap: 8, marginTop: 10 }}>
                    {mealPlan.tips.map((tip, i) => (
                      <View key={i} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
                        <View style={s.tipDot} />
                        <Text style={s.tipText}>{tip}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}
            </>
          )}
        </ScrollView>

        {/* Sticky CTA */}
        {mealPlan && !generateError && (
          <View style={s.stickyCTA}>
            <TouchableOpacity
              style={s.ctaButton}
              onPress={openChat}
              activeOpacity={0.85}
            >
              <Text style={s.ctaButtonText}>💬 Customize via Chat</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  }

  /* ══════════════════════════════════════════════════════════
     SCREEN 4 — CHAT INTERFACE
     ══════════════════════════════════════════════════════════ */
  if (currentScreen === 'chat') {
    const canSend = chatInput.trim().length > 0 && !isChatLoading;

    const renderMessage = ({ item: msg }: { item: ChatMessage }) => {
      if (msg.role === 'bot') {
        return (
          <View>
            <View style={s.botBubble}>
              <BoldText text={msg.text} style={s.botBubbleText} />
            </View>
            {/* Quick reply chips — only below the first bot message, only if no user messages */}
            {msg.showQuickReplies && userMessageCount === 0 && (
              <View style={s.quickChips}>
                {QUICK_REPLIES.map((chip) => (
                  <TouchableOpacity
                    key={chip}
                    style={s.quickChip}
                    onPress={() => handleSendMessage(chip)}
                    activeOpacity={0.7}
                  >
                    <Text style={s.quickChipText}>{chip}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        );
      }
      return (
        <View style={s.userBubble}>
          <Text style={s.userBubbleText}>{msg.text}</Text>
        </View>
      );
    };

    return (
      <KeyboardAvoidingView
        style={s.chatBg}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        {/* Header */}
        <View style={s.chatHeader}>
          <TouchableOpacity onPress={() => navigate('plan')} style={{ padding: 4 }}>
            <Ionicons name="arrow-back" size={22} color="#1A1A1A" />
          </TouchableOpacity>
          <View style={{ marginLeft: 12, flex: 1 }}>
            <Text style={s.chatHeaderTitle}>Diet Chat</Text>
            <Text style={s.chatHeaderSub}>Customize your diet plan</Text>
          </View>
          <View style={s.onlineDot} />
        </View>

        {/* Messages */}
        <FlatList
          ref={chatListRef}
          data={[
            ...chatHistory,
            ...(isChatLoading
              ? [{ id: -1, role: 'typing' as const, text: '', timestamp: new Date() }]
              : []),
          ]}
          keyExtractor={(item) => String(item.id)}
          renderItem={({ item }) => {
            if ((item as any).role === 'typing') {
              return (
                <View style={s.botBubble}>
                  <View style={{ flexDirection: 'row', gap: 4 }}>
                    {[0, 1, 2].map((i) => (
                      <TypingDot key={i} delay={i * 150} />
                    ))}
                  </View>
                </View>
              );
            }
            return renderMessage({ item: item as ChatMessage });
          }}
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: 16, gap: 10 }}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() =>
            chatListRef.current?.scrollToEnd({ animated: true })
          }
        />

        {/* Input bar */}
        <View style={s.chatInputBar}>
          <TextInput
            style={s.chatTextInput}
            value={chatInput}
            onChangeText={setChatInput}
            placeholder="Ask me to tweak your diet..."
            placeholderTextColor="#94A3B8"
            editable={!isChatLoading}
            onSubmitEditing={() => handleSendMessage()}
            returnKeyType="send"
          />
          <TouchableOpacity
            style={[s.sendBtn, !canSend && { opacity: 0.4 }]}
            onPress={() => handleSendMessage()}
            disabled={!canSend}
            activeOpacity={0.7}
          >
            <Ionicons name="send" size={18} color="#FFF" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    );
  }

  return null;
}

// ── Typing dot animation ─────────────────────────────────────────────────────

function TypingDot({ delay }: { delay: number }) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(anim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(anim, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.delay(600 - delay),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [anim, delay]);

  const translateY = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -6],
  });

  return (
    <Animated.View
      style={{
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: '#9CA3AF',
        transform: [{ translateY }],
      }}
    />
  );
}

// ── Styles ───────────────────────────────────────────────────────────────────

const BG = '#F0EDE6';
const GREEN = '#4A7C59';
const DARK = '#1A1A1A';
const MUTED = '#888888';
const WHITE = '#FFFFFF';

const s = StyleSheet.create({
  /* ── Home ─────────────────────────── */
  homeBg: {
    flex: 1,
    backgroundColor: BG,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 32,
  },
  homeIconCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#D4EAD9',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 4px 10px rgba(0,0,0,0.12)',
    elevation: 6,
  },
  homeTitle: {
    fontSize: 34,
    fontWeight: '700',
    color: DARK,
    marginTop: 28,
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
  },
  homeSubtitle: {
    fontSize: 15,
    color: MUTED,
    marginTop: 4,
  },
  homeDesc: {
    fontSize: 13,
    color: MUTED,
    textAlign: 'center',
    maxWidth: 280,
    marginTop: 8,
    marginBottom: 36,
    lineHeight: 19,
  },
  homeCTA: {
    backgroundColor: GREEN,
    paddingVertical: 16,
    paddingHorizontal: 40,
    borderRadius: 999,
    width: '100%',
    maxWidth: 300,
    alignItems: 'center',
    boxShadow: '0px 2px 6px rgba(0,0,0,0.15)',
    elevation: 4,
  },
  homeCTAText: {
    color: WHITE,
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 0.4,
  },
  homeBadges: {
    flexDirection: 'row',
    gap: 20,
    marginTop: 36,
  },
  homeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  homeBadgeLabel: {
    fontSize: 12,
    color: MUTED,
  },

  /* ── Preferences ──────────────────── */
  prefBg: {
    flex: 1,
    backgroundColor: BG,
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 20,
  },
  backText: {
    fontSize: 14,
    color: MUTED,
  },
  prefTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: DARK,
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
  },
  prefSubtitle: {
    fontSize: 14,
    color: MUTED,
    marginTop: 4,
  },
  dietCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: WHITE,
    borderRadius: 16,
    padding: 16,
    borderWidth: 2,
    borderColor: '#E0DDD6',
  },
  dietCardActive: {
    backgroundColor: '#E8F4ED',
    borderColor: GREEN,
  },
  dietCardIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#F5F4F1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dietCardIconActive: {
    backgroundColor: '#d2eddb',
  },
  dietCardLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: DARK,
  },
  dietCardDesc: {
    fontSize: 12,
    color: MUTED,
    marginTop: 2,
  },
  dietCardCheck: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: GREEN,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eggCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FDF6EC',
    borderRadius: 16,
    padding: 16,
    borderWidth: 2,
    borderColor: '#C8963E',
    marginTop: 16,
  },
  eggLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  eggIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#F9EDD8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  eggLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: DARK,
  },
  eggDesc: {
    fontSize: 12,
    color: MUTED,
    marginTop: 2,
  },

  /* ── Sticky CTA ───────────────────── */
  stickyCTA: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: BG,
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  ctaButton: {
    backgroundColor: GREEN,
    paddingVertical: 16,
    borderRadius: 999,
    alignItems: 'center',
    boxShadow: '0px 2px 6px rgba(0,0,0,0.15)',
    elevation: 4,
  },
  ctaButtonText: {
    color: WHITE,
    fontSize: 16,
    fontWeight: '600',
  },

  /* ── Plan ─────────────────────────── */
  planBg: {
    flex: 1,
    backgroundColor: BG,
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  planTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: DARK,
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
  },
  planCalories: {
    fontSize: 14,
    color: MUTED,
  },
  mealCard: {
    backgroundColor: WHITE,
    borderRadius: 16,
    padding: 16,
    boxShadow: '0px 2px 8px rgba(0,0,0,0.07)',
    elevation: 2,
  },
  mealTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  mealTimeBadge: {
    backgroundColor: '#5A8F6A',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
  mealTimeText: {
    color: WHITE,
    fontSize: 12,
    fontWeight: '600',
  },
  mealCalText: {
    fontSize: 12,
    color: MUTED,
  },
  mealName: {
    fontSize: 16,
    fontWeight: '700',
    color: DARK,
    marginTop: 8,
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
  },
  mealDesc: {
    fontSize: 13,
    color: MUTED,
    marginTop: 4,
    lineHeight: 19,
  },
  tipsCard: {
    backgroundColor: '#F0F7F2',
    borderRadius: 16,
    padding: 16,
    marginTop: 14,
  },
  tipsTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: DARK,
  },
  tipDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: GREEN,
    marginTop: 6,
  },
  tipText: {
    fontSize: 13,
    color: '#3D3D3D',
    flex: 1,
    lineHeight: 19,
  },
  errorCard: {
    backgroundColor: '#FEE2E2',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorText: {
    fontSize: 14,
    color: '#991B1B',
    marginBottom: 12,
  },
  retryBtn: {
    backgroundColor: GREEN,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  retryBtnText: {
    color: WHITE,
    fontSize: 14,
    fontWeight: '600',
  },
  skeleton: {
    backgroundColor: '#E0DDD6',
    borderRadius: 12,
  },

  /* ── Chat ─────────────────────────── */
  chatBg: {
    flex: 1,
    backgroundColor: BG,
  },
  chatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: WHITE,
    paddingHorizontal: 16,
    paddingVertical: 12,
    boxShadow: '0px 1px 3px rgba(0,0,0,0.06)',
    elevation: 2,
  },
  chatHeaderTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: DARK,
  },
  chatHeaderSub: {
    fontSize: 12,
    color: MUTED,
  },
  onlineDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#4ade80',
  },
  botBubble: {
    alignSelf: 'flex-start',
    maxWidth: '82%',
    backgroundColor: WHITE,
    borderRadius: 16,
    borderBottomLeftRadius: 4,
    padding: 12,
    paddingHorizontal: 16,
    boxShadow: '0px 2px 8px rgba(0,0,0,0.07)',
    elevation: 2,
  },
  botBubbleText: {
    fontSize: 14,
    color: '#3D3D3D',
    lineHeight: 21,
  },
  userBubble: {
    alignSelf: 'flex-end',
    maxWidth: '75%',
    backgroundColor: GREEN,
    borderRadius: 16,
    borderBottomRightRadius: 4,
    padding: 12,
    paddingHorizontal: 16,
  },
  userBubbleText: {
    fontSize: 14,
    color: WHITE,
    lineHeight: 21,
  },
  quickChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
    maxWidth: '85%',
  },
  quickChip: {
    borderWidth: 1,
    borderColor: GREEN,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: WHITE,
  },
  quickChipText: {
    fontSize: 12,
    color: '#3D7A4F',
  },
  chatInputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: WHITE,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F1F1',
  },
  chatTextInput: {
    flex: 1,
    backgroundColor: BG,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 14,
    color: '#3D3D3D',
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: GREEN,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
