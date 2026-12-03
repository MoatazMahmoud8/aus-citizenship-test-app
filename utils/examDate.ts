import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Exam-date helpers and the post-exam check-in state.
 *
 * The exam date itself lives in AppSettings (utils/storage.ts) as a
 * 'YYYY-MM-DD' string. This module holds the date maths plus the small
 * amount of extra state needed so the "How did your test go?" check-in
 * is shown at most once per exam date (with a gentle snooze if the user
 * just closes it), and never nags.
 */

const CHECKIN_KEY = 'ace_exam_checkin';
const CHECKIN_SNOOZE_DAYS = 7; // Re-ask a week later if the modal was just closed

export type ExamOutcome = 'passed' | 'notPassed' | 'notYet';

export interface ExamCheckInState {
  /** The exam date this state belongs to ('YYYY-MM-DD'). */
  examDate: string;
  /** Set once the user answers; null while the check-in is still pending. */
  outcome: ExamOutcome | null;
  /** ISO timestamp of the last plain dismissal (snooze), if any. */
  dismissedAt: string | null;
}

const DEFAULT_CHECKIN: ExamCheckInState = {
  examDate: '',
  outcome: null,
  dismissedAt: null,
};

/** Parse a 'YYYY-MM-DD' string as a local calendar date (midnight). */
export function parseExamDate(examDate: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(examDate);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return isNaN(date.getTime()) ? null : date;
}

/** Format a 'YYYY-MM-DD' string for display, e.g. "Friday, 12 December 2026". */
export function formatExamDate(examDate: string): string {
  const date = parseExamDate(examDate);
  if (!date) return examDate;
  return date.toLocaleDateString('en-AU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/**
 * Whole days from today until the exam date:
 * positive = still to come, 0 = today, negative = already passed.
 */
export function getDaysUntilExam(examDate: string, now: Date = new Date()): number | null {
  const date = parseExamDate(examDate);
  if (!date) return null;
  const msPerDay = 1000 * 60 * 60 * 24;
  return Math.round((startOfDay(date).getTime() - startOfDay(now).getTime()) / msPerDay);
}

// ============= Post-exam check-in state =============

export async function getExamCheckInState(): Promise<ExamCheckInState> {
  try {
    const data = await AsyncStorage.getItem(CHECKIN_KEY);
    if (!data) return { ...DEFAULT_CHECKIN };
    try {
      return { ...DEFAULT_CHECKIN, ...JSON.parse(data) };
    } catch {
      await AsyncStorage.removeItem(CHECKIN_KEY);
      return { ...DEFAULT_CHECKIN };
    }
  } catch {
    return { ...DEFAULT_CHECKIN };
  }
}

async function writeExamCheckInState(state: ExamCheckInState): Promise<void> {
  try {
    await AsyncStorage.setItem(CHECKIN_KEY, JSON.stringify(state));
  } catch (error) {
    console.error('Error writing exam check-in state:', error);
  }
}

/**
 * The check-in is due when: an exam date is set, that date has passed,
 * the user hasn't answered for this date yet, and a plain dismissal is
 * at least CHECKIN_SNOOZE_DAYS old.
 */
export async function shouldShowPostExamCheckIn(examDate: string | null): Promise<boolean> {
  if (!examDate) return false;
  const days = getDaysUntilExam(examDate);
  if (days === null || days >= 0) return false;

  const state = await getExamCheckInState();
  if (state.examDate !== examDate) return true; // New date, never answered
  if (state.outcome) return false; // Already answered for this date
  if (state.dismissedAt) {
    const dismissed = new Date(state.dismissedAt);
    if (!isNaN(dismissed.getTime())) {
      const daysSinceDismiss = Math.floor(
        (Date.now() - dismissed.getTime()) / (1000 * 60 * 60 * 24)
      );
      if (daysSinceDismiss < CHECKIN_SNOOZE_DAYS) return false;
    }
  }
  return true;
}

export async function recordExamOutcome(
  examDate: string,
  outcome: ExamOutcome
): Promise<void> {
  await writeExamCheckInState({ examDate, outcome, dismissedAt: null });
}

export async function snoozeExamCheckIn(examDate: string): Promise<void> {
  const state = await getExamCheckInState();
  await writeExamCheckInState({
    examDate,
    outcome: state.examDate === examDate ? state.outcome : null,
    dismissedAt: new Date().toISOString(),
  });
}
