import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  StyleSheet,
  TouchableOpacity,
  Linking,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Colors,
  Fonts,
  Spacing,
  BorderRadius,
  Shadows,
} from '../../constants/theme';
import {
  recordExamOutcome,
  snoozeExamCheckIn,
  formatExamDate,
} from '../../utils/examDate';
import {
  getRatingState,
  markRated,
  markRatingPromptShown,
} from '../../utils/ratingPrompt';

interface PostExamCheckInProps {
  visible: boolean;
  /** The exam date ('YYYY-MM-DD') that has now passed. */
  examDate: string;
  onClose: () => void;
}

const GOOGLE_PLAY_URL =
  'https://play.google.com/store/apps/details?id=xyz.jsmglobal.ace';
const APP_STORE_URL =
  'https://apps.apple.com/app/ace-au-citizenship-exam/id6767216706';
const STORE_NAME = Platform.OS === 'ios' ? 'App Store' : 'Google Play';

type Step = 'ask' | 'passed' | 'notPassed' | 'notYet';

export default function PostExamCheckIn({
  visible,
  examDate,
  onClose,
}: PostExamCheckInProps) {
  const [step, setStep] = useState<Step>('ask');
  const [busy, setBusy] = useState(false);
  // Only offer the review if the rating flow hasn't already been resolved
  // (rated or "never ask again") — nobody gets nagged twice.
  const [reviewAllowed, setReviewAllowed] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setStep('ask');
    (async () => {
      const state = await getRatingState();
      setReviewAllowed(!state.rated && !state.dismissed);
    })();
  }, [visible]);

  /** Plain close from the first step: snooze for a week, don't nag. */
  const handleDismiss = async () => {
    await snoozeExamCheckIn(examDate);
    onClose();
  };

  const handlePassed = async () => {
    await recordExamOutcome(examDate, 'passed');
    setStep('passed');
  };

  const handleNotPassed = async () => {
    await recordExamOutcome(examDate, 'notPassed');
    setStep('notPassed');
  };

  const handleNotYet = async () => {
    await recordExamOutcome(examDate, 'notYet');
    setStep('notYet');
  };

  const handleRate = async () => {
    setBusy(true);
    try {
      const url = Platform.OS === 'ios' ? APP_STORE_URL : GOOGLE_PLAY_URL;
      if (await Linking.canOpenURL(url)) {
        await Linking.openURL(url);
      }
      await markRated();
      onClose();
    } catch (error) {
      console.error('Error opening store:', error);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const handleMaybeLater = async () => {
    // Start the normal rating cooldown so the quiz-flow prompt doesn't
    // follow up straight after this one.
    await markRatingPromptShown();
    onClose();
  };

  const content = (() => {
    if (step === 'ask') {
      return {
        icon: '🎓',
        title: 'How did your test go?',
        message: `Your citizenship test was on ${formatExamDate(examDate)}. We'd love to hear how it went!`,
        primary: { label: '🎉 I passed!', onPress: handlePassed },
        secondary: { label: 'Not this time', onPress: handleNotPassed },
        tertiary: { label: "I haven't taken it yet", onPress: handleNotYet },
      };
    }
    if (step === 'passed') {
      return {
        icon: '🇦🇺',
        title: 'Congratulations!',
        message: reviewAllowed
          ? `You passed your citizenship test — amazing work! Would you mind taking 10 seconds to leave us a rating on the ${STORE_NAME}? It really helps other learners find the app.`
          : 'You passed your citizenship test — amazing work! Welcome to the newest chapter of your Australian story.',
        primary: reviewAllowed
          ? {
              label: busy ? 'Opening…' : 'Rate Us',
              onPress: handleRate,
              icon: 'star' as const,
            }
          : { label: 'Close', onPress: onClose },
        secondary: reviewAllowed
          ? { label: 'Maybe later', onPress: handleMaybeLater }
          : null,
        tertiary: null,
      };
    }
    if (step === 'notPassed') {
      return {
        icon: '💪',
        title: "Don't give up",
        message:
          "Plenty of people need more than one attempt — every bit of practice still counts. Keep going with the practice tests and you'll get there next time.",
        primary: { label: 'Keep Practising', onPress: onClose },
        secondary: null,
        tertiary: null,
      };
    }
    // notYet
    return {
      icon: '📅',
      title: 'No worries',
      message:
        'Whenever your new date is set, you can update your test date in Settings and the countdown will adjust.',
      primary: { label: 'Got it', onPress: onClose },
      secondary: null,
      tertiary: null,
    };
  })();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={step === 'ask' ? handleDismiss : onClose}
    >
      <View style={styles.overlay}>
        <View style={[styles.card, Shadows.large]}>
          {step === 'ask' && (
            <TouchableOpacity
              style={styles.closeButton}
              onPress={handleDismiss}
              disabled={busy}
              accessibilityLabel="Close"
            >
              <Ionicons name="close" size={24} color={Colors.gray} />
            </TouchableOpacity>
          )}

          <View style={styles.iconContainer}>
            <Text style={styles.icon}>{content.icon}</Text>
          </View>

          <Text style={styles.title}>{content.title}</Text>
          <Text style={styles.message}>{content.message}</Text>

          <View style={styles.buttonContainer}>
            {content.secondary && (
              <TouchableOpacity
                style={[styles.button, styles.secondaryButton]}
                onPress={content.secondary.onPress}
                disabled={busy}
              >
                <Text style={styles.secondaryButtonText}>
                  {content.secondary.label}
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[styles.button, styles.primaryButton]}
              onPress={content.primary.onPress}
              disabled={busy}
            >
              {'icon' in content.primary && content.primary.icon ? (
                <Ionicons
                  name={content.primary.icon}
                  size={18}
                  color={Colors.white}
                />
              ) : null}
              <Text style={styles.primaryButtonText}>
                {content.primary.label}
              </Text>
            </TouchableOpacity>
          </View>

          {content.tertiary && (
            <TouchableOpacity
              style={styles.tertiaryButton}
              onPress={content.tertiary.onPress}
              disabled={busy}
            >
              <Text style={styles.tertiaryButtonText}>
                {content.tertiary.label}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  card: {
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    maxWidth: 360,
    width: '100%',
  },
  closeButton: {
    position: 'absolute',
    top: Spacing.md,
    right: Spacing.md,
    zIndex: 1,
    padding: Spacing.sm,
  },
  iconContainer: {
    alignItems: 'center',
    marginTop: Spacing.md,
    marginBottom: Spacing.md,
  },
  icon: {
    fontSize: 48,
  },
  title: {
    fontSize: Fonts.sizes.xl,
    fontWeight: '700',
    color: Colors.blue,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  message: {
    fontSize: Fonts.sizes.md,
    color: Colors.darkGray,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: Spacing.lg,
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  button: {
    flex: 1,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  secondaryButton: {
    backgroundColor: Colors.lightGray,
  },
  secondaryButtonText: {
    fontSize: Fonts.sizes.md,
    fontWeight: '600',
    color: Colors.darkGray,
    textAlign: 'center',
  },
  primaryButton: {
    backgroundColor: Colors.gold,
  },
  primaryButtonText: {
    fontSize: Fonts.sizes.md,
    fontWeight: '600',
    color: Colors.white,
    textAlign: 'center',
    flexShrink: 1,
  },
  tertiaryButton: {
    alignItems: 'center',
    paddingVertical: Spacing.sm,
  },
  tertiaryButtonText: {
    fontSize: Fonts.sizes.sm,
    fontWeight: '600',
    color: Colors.gray,
    textAlign: 'center',
  },
});
