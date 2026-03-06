/**
 * RemindersContext
 * Manages medicine reminders + in-app scheduled notifications.
 */
import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useMemo,
  useEffect,
  useRef,
  ReactNode,
} from 'react';

// ─── Types ────────────────────────────────────────────────────────────────

export type FrequencyKey = 'once' | 'twice' | 'thrice' | 'every6h' | 'custom';

export interface Reminder {
  id: string;
  medicineName: string;
  dosage: string;
  frequencyKey: FrequencyKey;
  frequency: string;        // human label e.g. "Twice Daily"
  times: string[];          // ["08:00", "20:00"]
  leadTime: number;         // minutes before (0 = no pre-alert, 5,10,15,30,60)
  enabled: boolean;
  sessionId: string;        // '' = manually added
  doctorName: string;
}

export interface ReminderNotification {
  id: string;
  reminderId: string;
  medicineName: string;
  dosage: string;
  type: 'upcoming' | 'medicine_time';
  scheduledTime: string;   // "HH:MM"
  triggeredAt: Date;
  dismissed: boolean;
}

interface RemindersContextType {
  reminders: Reminder[];
  activeCount: number;
  notifications: ReminderNotification[];
  unreadCount: number;
  addReminder: (r: Omit<Reminder, 'id'>) => void;
  updateReminder: (id: string, r: Omit<Reminder, 'id'>) => void;
  addRemindersFromPrescription: (suggestions: Omit<Reminder, 'id'>[]) => void;
  toggleReminder: (id: string) => void;
  updateTime: (id: string, timeIndex: number, time: string) => void;
  removeReminder: (id: string) => void;
  dismissNotification: (id: string) => void;
  clearAllNotifications: () => void;
}

// ─── Context ──────────────────────────────────────────────────────────────

const RemindersContext = createContext<RemindersContextType | undefined>(undefined);

let _idCounter = 1;
function genId(prefix = 'id') {
  return `${prefix}_${Date.now()}_${_idCounter++}`;
}

// ─── Provider ─────────────────────────────────────────────────────────────

export function RemindersProvider({ children }: { children: ReactNode }) {
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [notifications, setNotifications] = useState<ReminderNotification[]>([]);

  // Track which notification keys have already fired today: "remId_timeStr_type_YYYY-MM-DD"
  const firedRef = useRef<Set<string>>(new Set());
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Keep a ref to current reminders so the interval callback always
  // has fresh data without needing to re-create the interval on every change.
  const remindersRef = useRef<Reminder[]>([]);
  useEffect(() => {
    remindersRef.current = reminders;
  }, [reminders]);

  // ── Notification scheduler (polls every 30 s) ──────────────
  useEffect(() => {
    const check = () => {
      const now = new Date();
      const todayKey = now.toISOString().split('T')[0];
      const nowMin = now.getHours() * 60 + now.getMinutes();
      const newNotifs: ReminderNotification[] = [];

      remindersRef.current.filter((r) => r.enabled).forEach((rem) => {
        rem.times.forEach((timeStr) => {
          const [hh, mm] = timeStr.split(':').map(Number);
          const medMin = hh * 60 + mm;

          // Pre-reminder
          if (rem.leadTime > 0) {
            const preMin = medMin - rem.leadTime;
            const preKey = `${rem.id}_${timeStr}_pre_${todayKey}`;
            if (nowMin >= preMin && nowMin < preMin + 2 && !firedRef.current.has(preKey)) {
              firedRef.current.add(preKey);
              newNotifs.push({
                id: genId('notif'),
                reminderId: rem.id,
                medicineName: rem.medicineName,
                dosage: rem.dosage,
                type: 'upcoming',
                scheduledTime: timeStr,
                triggeredAt: new Date(),
                dismissed: false,
              });
            }
          }

          // Medicine time
          const medKey = `${rem.id}_${timeStr}_med_${todayKey}`;
          if (nowMin >= medMin && nowMin < medMin + 2 && !firedRef.current.has(medKey)) {
            firedRef.current.add(medKey);
            newNotifs.push({
              id: genId('notif'),
              reminderId: rem.id,
              medicineName: rem.medicineName,
              dosage: rem.dosage,
              type: 'medicine_time',
              scheduledTime: timeStr,
              triggeredAt: new Date(),
              dismissed: false,
            });
          }
        });
      });

      if (newNotifs.length > 0) {
        setNotifications((prev) => [...newNotifs, ...prev]);
      }
    };

    check(); // run immediately on mount
    intervalRef.current = setInterval(check, 30_000);
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, []); // run once — uses remindersRef for fresh data

  // ── Reminder CRUD ─────────────────────────────────────────

  const addReminder = useCallback((r: Omit<Reminder, 'id'>) => {
    setReminders((prev) => {
      const exists = prev.some(
        (x) => x.medicineName === r.medicineName && x.sessionId === r.sessionId
      );
      if (exists) return prev;
      return [
        ...prev,
        {
          ...r,
          id: genId('rem'),
          frequencyKey: r.frequencyKey ?? 'custom',
          leadTime: r.leadTime ?? 15,
        },
      ];
    });
  }, []);

  const updateReminder = useCallback((id: string, r: Omit<Reminder, 'id'>) => {
    // Clear fired keys for this reminder so new times get scheduled fresh
    firedRef.current.forEach((key) => {
      if (key.startsWith(id)) firedRef.current.delete(key);
    });
    setReminders((prev) =>
      prev.map((x) => (x.id === id ? { ...r, id } : x))
    );
  }, []);

  const addRemindersFromPrescription = useCallback(
    (suggestions: Omit<Reminder, 'id'>[]) => {
      setReminders((prev) => {
        const next = [...prev];
        for (const s of suggestions) {
          const exists = next.some(
            (x) => x.medicineName === s.medicineName && x.sessionId === s.sessionId
          );
          if (!exists) {
            next.push({
              ...s,
              id: genId('rem'),
              frequencyKey: (s as any).frequencyKey ?? 'custom',
              leadTime: (s as any).leadTime ?? 15,
            });
          }
        }
        return next;
      });
    },
    []
  );

  const toggleReminder = useCallback((id: string) => {
    setReminders((prev) =>
      prev.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r))
    );
  }, []);

  const updateTime = useCallback((id: string, timeIndex: number, time: string) => {
    firedRef.current.forEach((key) => {
      if (key.startsWith(id)) firedRef.current.delete(key);
    });
    setReminders((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        const times = [...r.times];
        times[timeIndex] = time;
        return { ...r, times };
      })
    );
  }, []);

  const removeReminder = useCallback((id: string) => {
    firedRef.current.forEach((key) => {
      if (key.startsWith(id)) firedRef.current.delete(key);
    });
    setReminders((prev) => prev.filter((r) => r.id !== id));
    setNotifications((prev) => prev.filter((n) => n.reminderId !== id));
  }, []);

  // ── Notification management ────────────────────────────────

  const dismissNotification = useCallback((id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, dismissed: true } : n))
    );
  }, []);

  const clearAllNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

  // ── Derived ───────────────────────────────────────────────

  const activeCount = useMemo(
    () => reminders.filter((r) => r.enabled).length,
    [reminders]
  );

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.dismissed).length,
    [notifications]
  );

  const value: RemindersContextType = useMemo(
    () => ({
      reminders,
      activeCount,
      notifications,
      unreadCount,
      addReminder,
      updateReminder,
      addRemindersFromPrescription,
      toggleReminder,
      updateTime,
      removeReminder,
      dismissNotification,
      clearAllNotifications,
    }),
    [
      reminders, activeCount, notifications, unreadCount,
      addReminder, updateReminder, addRemindersFromPrescription,
      toggleReminder, updateTime, removeReminder,
      dismissNotification, clearAllNotifications,
    ]
  );

  return (
    <RemindersContext.Provider value={value}>
      {children}
    </RemindersContext.Provider>
  );
}

// ─── Hook ─────────────────────────────────────────────────────────────────

export function useReminders() {
  const ctx = useContext(RemindersContext);
  if (!ctx) throw new Error('useReminders must be used inside RemindersProvider');
  return ctx;
}



