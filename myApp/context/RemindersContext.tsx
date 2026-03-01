/**
 * RemindersContext
 * Manages medicine reminders for patients.
 * Prescriptions from the active session are surfaced as auto-suggestions.
 */
import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useMemo,
  ReactNode,
} from 'react';

// ─── Types ────────────────────────────────────────────────────────────────

export interface Reminder {
  id: string;
  medicineName: string;
  dosage: string;
  frequency: string;    // e.g. "Twice daily"
  times: string[];      // e.g. ["08:00", "20:00"]
  enabled: boolean;
  sessionId: string;    // which session it came from ('' = manual)
  doctorName: string;   // '' = self-added
}

interface RemindersContextType {
  reminders: Reminder[];
  activeCount: number;  // count of enabled reminders
  addReminder: (r: Omit<Reminder, 'id'>) => void;
  addRemindersFromPrescription: (suggestions: Omit<Reminder, 'id'>[]) => void;
  toggleReminder: (id: string) => void;
  updateTime: (id: string, timeIndex: number, time: string) => void;
  removeReminder: (id: string) => void;
}

// ─── Context ──────────────────────────────────────────────────────────────

const RemindersContext = createContext<RemindersContextType | undefined>(undefined);

let _idCounter = 1;
function genId() {
  return `rem_${Date.now()}_${_idCounter++}`;
}

// ─── Provider ─────────────────────────────────────────────────────────────

export function RemindersProvider({ children }: { children: ReactNode }) {
  const [reminders, setReminders] = useState<Reminder[]>([]);

  const addReminder = useCallback((r: Omit<Reminder, 'id'>) => {
    setReminders((prev) => {
      // Avoid duplicates by medicine name & session
      const exists = prev.some(
        (x) => x.medicineName === r.medicineName && x.sessionId === r.sessionId
      );
      if (exists) return prev;
      return [...prev, { ...r, id: genId() }];
    });
  }, []);

  /** Bulk-import suggestions from a prescription without duplicates */
  const addRemindersFromPrescription = useCallback(
    (suggestions: Omit<Reminder, 'id'>[]) => {
      setReminders((prev) => {
        const next = [...prev];
        for (const s of suggestions) {
          const exists = next.some(
            (x) => x.medicineName === s.medicineName && x.sessionId === s.sessionId
          );
          if (!exists) next.push({ ...s, id: genId() });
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
    setReminders((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const activeCount = useMemo(
    () => reminders.filter((r) => r.enabled).length,
    [reminders]
  );

  const value: RemindersContextType = useMemo(
    () => ({
      reminders,
      activeCount,
      addReminder,
      addRemindersFromPrescription,
      toggleReminder,
      updateTime,
      removeReminder,
    }),
    [
      reminders,
      activeCount,
      addReminder,
      addRemindersFromPrescription,
      toggleReminder,
      updateTime,
      removeReminder,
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
