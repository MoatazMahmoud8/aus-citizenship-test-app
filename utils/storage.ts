import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  UserProgress,
  QuizResult,
  DEFAULT_PROGRESS,
  CategoryScore,
  QuestionCategory,
} from '../constants/types';

const STORAGE_KEYS = {
  PROGRESS: '@citizenship_progress',
  QUIZ_HISTORY: '@citizenship_quiz_history',
  BOOKMARKS: '@citizenship_bookmarks',
  SETTINGS: '@citizenship_settings',
};

// ============= Progress Management =============

export async function getProgress(): Promise<UserProgress> {
  try {
    const data = await AsyncStorage.getItem(STORAGE_KEYS.PROGRESS);
    if (!data) return { ...DEFAULT_PROGRESS };
    try {
      const parsed = JSON.parse(data);
      // Merge with defaults to ensure new fields exist (e.g. wrongAnswersTracking)
      return {
        ...DEFAULT_PROGRESS,
        ...parsed,
        wrongAnswersTracking: parsed.wrongAnswersTracking || [],
        valuesQuestionsAnsweredCorrectly: parsed.valuesQuestionsAnsweredCorrectly || [],
        categoryScores: {
          ...DEFAULT_PROGRESS.categoryScores,
          ...parsed.categoryScores,
        },
      };
    } catch (parseError) {
      console.warn('Corrupted progress data, resetting:', parseError);
      await AsyncStorage.removeItem(STORAGE_KEYS.PROGRESS);
      return { ...DEFAULT_PROGRESS };
    }
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

export async function saveProgress(progress: UserProgress): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(progress));
  } catch (error) {
    console.error('Error saving progress:', error);
  }
}

export async function saveWrongAnswerImmediately(question: any, selectedAnswer: number): Promise<void> {
  try {
    const progress = await getProgress();
    const existingWrongAnswer = progress.wrongAnswersTracking.find(
      (w) => w.questionId === question.id
    );

    if (existingWrongAnswer) {
      existingWrongAnswer.timesWrong += 1;
      existingWrongAnswer.lastAttempted = new Date().toISOString();
      existingWrongAnswer.userSelectedAnswer = selectedAnswer;
      existingWrongAnswer.options = question.options;
      existingWrongAnswer.explanation = question.explanation;
    } else {
      progress.wrongAnswersTracking.push({
        questionId: question.id,
        questionText: question.question,
        category: question.category,
        timesWrong: 1,
        lastAttempted: new Date().toISOString(),
        userSelectedAnswer: selectedAnswer,
        correctAnswer: question.correctAnswer,
        options: question.options,
        explanation: question.explanation,
      });
    }

    await saveProgress(progress);
  } catch (error) {
    console.error('Error saving wrong answer:', error);
  }
}

export async function updateProgressAfterQuiz(result: QuizResult, questions?: any[]): Promise<UserProgress> {
  console.log('🚀 updateProgressAfterQuiz called with:');
  console.log('  - Result answers:', result.answers.length);
  console.log('  - Questions provided:', questions?.length || 0);
  console.log('  - Correct answers:', result.correctAnswers);
  
  const progress = await getProgress();

  progress.totalQuizzesTaken += 1;
  progress.totalQuestionsPracticed += result.totalQuestions;

  const scorePercent = (result.correctAnswers / result.totalQuestions) * 100;
  progress.averageScore =
    (progress.averageScore * (progress.totalQuizzesTaken - 1) + scorePercent) /
    progress.totalQuizzesTaken;

  if (scorePercent > progress.bestScore) {
    progress.bestScore = scorePercent;
  }

  // Track values mastery - add correctly answered values questions to the list
  if (result.answers && result.answers.length > 0) {
    console.log('📝 Processing answers...');
    for (const answer of result.answers) {
      // Check if this is a values question that was answered correctly
      if (answer.isCorrect) {
        // Only values questions count towards values mastery — look the
        // question up instead of counting every correct answer.
        const answeredQuestion = questions?.find((q) => q.id === answer.questionId);
        if (
          answeredQuestion?.isValuesQuestion &&
          !progress.valuesQuestionsAnsweredCorrectly.includes(answer.questionId)
        ) {
          progress.valuesQuestionsAnsweredCorrectly.push(answer.questionId);
        }
        
        // Remove from wrong answers tracking if user got it right
        progress.wrongAnswersTracking = progress.wrongAnswersTracking.filter(
          (w) => w.questionId !== answer.questionId
        );
      } else {
        // Track wrong answers
        if (questions && questions.length > 0) {
          const question = questions.find((q) => q.id === answer.questionId);
          if (question) {
            const existingWrongAnswer = progress.wrongAnswersTracking.find(
              (w) => w.questionId === answer.questionId
            );
            
            if (existingWrongAnswer) {
              // Update existing wrong answer
              existingWrongAnswer.timesWrong += 1;
              existingWrongAnswer.lastAttempted = new Date().toISOString();
              existingWrongAnswer.userSelectedAnswer = answer.selectedAnswer;
              console.log('✏️ Updated wrong answer Q' + answer.questionId);
            } else {
              // Add new wrong answer
              console.log('❌ Adding wrong answer for Q' + answer.questionId + ':', question.question.substring(0, 50));
              progress.wrongAnswersTracking.push({
                questionId: answer.questionId,
                questionText: question.question,
                category: question.category,
                timesWrong: 1,
                lastAttempted: new Date().toISOString(),
                userSelectedAnswer: answer.selectedAnswer,
                correctAnswer: question.correctAnswer,
              });
            }
          } else {
            console.warn('⚠️ Question not found for Q' + answer.questionId);
          }
        } else {
          console.warn('⚠️ Questions array not provided or empty');
        }
      }
    }
  }

  // Update valuesMastered count (max 5 unique values questions)
  progress.valuesMastered = Math.min(progress.valuesQuestionsAnsweredCorrectly.length, 5);

  // Update streak
  const today = new Date().toISOString().split('T')[0];
  if (progress.lastPracticeDate) {
    const lastDate = new Date(progress.lastPracticeDate);
    const todayDate = new Date(today);
    const diffDays = Math.floor(
      (todayDate.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24)
    );
    if (diffDays === 1) {
      progress.currentStreak += 1;
    } else if (diffDays > 1) {
      progress.currentStreak = 1;
    }
  } else {
    progress.currentStreak = 1;
  }

  if (progress.currentStreak > progress.longestStreak) {
    progress.longestStreak = progress.currentStreak;
  }

  progress.lastPracticeDate = today;

  // Update category scores from answers
  for (const answer of result.answers) {
    // Find the category for this question from the result
    // We'll need to update the category based on the question data
  }

  console.log('📊 Saving progress with wrong answers:', progress.wrongAnswersTracking.length);
  await saveProgress(progress);
  return progress;
}

export async function updateCategoryScore(
  category: QuestionCategory,
  correct: number,
  total: number
): Promise<void> {
  const progress = await getProgress();
  const catScore = progress.categoryScores[category];
  catScore.totalAttempted += total;
  catScore.totalCorrect += correct;
  catScore.accuracy =
    catScore.totalAttempted > 0
      ? (catScore.totalCorrect / catScore.totalAttempted) * 100
      : 0;
  await saveProgress(progress);
}

// ============= Quiz History =============

export async function getQuizHistory(): Promise<QuizResult[]> {
  try {
    const data = await AsyncStorage.getItem(STORAGE_KEYS.QUIZ_HISTORY);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}

export async function saveQuizResult(result: QuizResult): Promise<void> {
  try {
    const history = await getQuizHistory();
    history.unshift(result); // Add to beginning
    // Keep only last 50 results
    const trimmed = history.slice(0, 50);
    await AsyncStorage.setItem(STORAGE_KEYS.QUIZ_HISTORY, JSON.stringify(trimmed));
  } catch (error) {
    console.error('Error saving quiz result:', error);
  }
}

// ============= Bookmarks =============

export async function getBookmarks(): Promise<number[]> {
  try {
    const data = await AsyncStorage.getItem(STORAGE_KEYS.BOOKMARKS);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}

export async function toggleBookmark(questionId: number): Promise<boolean> {
  try {
    const bookmarks = await getBookmarks();
    const index = bookmarks.indexOf(questionId);
    if (index >= 0) {
      bookmarks.splice(index, 1);
      await AsyncStorage.setItem(STORAGE_KEYS.BOOKMARKS, JSON.stringify(bookmarks));
      return false; // removed
    } else {
      bookmarks.push(questionId);
      await AsyncStorage.setItem(STORAGE_KEYS.BOOKMARKS, JSON.stringify(bookmarks));
      return true; // added
    }
  } catch {
    return false;
  }
}

// ============= Settings =============

export interface AppSettings {
  showTimer: boolean;
  soundEnabled: boolean;
  hapticEnabled: boolean;
  darkMode: boolean;
  fontSize: 'small' | 'medium' | 'large';
  /** Citizenship test date as 'YYYY-MM-DD', or null when not set. */
  examDate: string | null;
}

export const DEFAULT_SETTINGS: AppSettings = {
  showTimer: true,
  soundEnabled: true,
  hapticEnabled: true,
  darkMode: false,
  fontSize: 'medium',
  examDate: null,
};

export async function getSettings(): Promise<AppSettings> {
  try {
    const data = await AsyncStorage.getItem(STORAGE_KEYS.SETTINGS);
    return data ? { ...DEFAULT_SETTINGS, ...JSON.parse(data) } : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  } catch (error) {
    console.error('Error saving settings:', error);
  }
}

// ============= Reset =============

export async function resetAllData(): Promise<void> {
  try {
    await AsyncStorage.multiRemove([
      STORAGE_KEYS.PROGRESS,
      STORAGE_KEYS.QUIZ_HISTORY,
      STORAGE_KEYS.BOOKMARKS,
    ]);
  } catch (error) {
    console.error('Error resetting data:', error);
  }
}

// ============= Study Section Tracking =============

export async function markStudySectionComplete(sectionId: string): Promise<void> {
  const progress = await getProgress();
  if (!progress.completedStudySections.includes(sectionId)) {
    progress.completedStudySections.push(sectionId);
    await saveProgress(progress);
  }
}

export async function isStudySectionComplete(sectionId: string): Promise<boolean> {
  const progress = await getProgress();
  return progress.completedStudySections.includes(sectionId);
}
