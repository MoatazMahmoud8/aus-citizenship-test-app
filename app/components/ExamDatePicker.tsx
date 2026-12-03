import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Colors,
  Fonts,
  Spacing,
  BorderRadius,
  Shadows,
} from '../../constants/theme';
import { parseExamDate } from '../../utils/examDate';

interface ExamDatePickerProps {
  visible: boolean;
  /** Current value as 'YYYY-MM-DD', or null when no date is set. */
  value: string | null;
  onSave: (date: string | null) => void;
  onClose: () => void;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function daysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

function toIsoDate(year: number, monthIndex: number, day: number): string {
  const mm = String(monthIndex + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

interface StepperProps {
  label: string;
  display: string;
  onPrev: () => void;
  onNext: () => void;
}

function Stepper({ label, display, onPrev, onNext }: StepperProps) {
  return (
    <View style={styles.stepperRow}>
      <Text style={styles.stepperLabel}>{label}</Text>
      <View style={styles.stepperControls}>
        <TouchableOpacity
          style={styles.stepperButton}
          onPress={onPrev}
          accessibilityLabel={`Decrease ${label}`}
        >
          <Ionicons name="remove" size={20} color={Colors.blue} />
        </TouchableOpacity>
        <Text style={styles.stepperValue}>{display}</Text>
        <TouchableOpacity
          style={styles.stepperButton}
          onPress={onNext}
          accessibilityLabel={`Increase ${label}`}
        >
          <Ionicons name="add" size={20} color={Colors.blue} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default function ExamDatePicker({
  visible,
  value,
  onSave,
  onClose,
}: ExamDatePickerProps) {
  const now = new Date();
  const [day, setDay] = useState(now.getDate());
  const [month, setMonth] = useState(now.getMonth()); // 0-based
  const [year, setYear] = useState(now.getFullYear());

  // Re-seed from the saved value (or today) whenever the picker opens.
  useEffect(() => {
    if (!visible) return;
    const parsed = value ? parseExamDate(value) : null;
    const seed = parsed ?? new Date();
    setDay(seed.getDate());
    setMonth(seed.getMonth());
    setYear(seed.getFullYear());
  }, [visible, value]);

  const minYear = now.getFullYear();
  const maxYear = now.getFullYear() + 3;

  const clampDay = (d: number, m: number, y: number) =>
    Math.min(Math.max(1, d), daysInMonth(y, m));

  const changeMonth = (delta: number) => {
    let m = month + delta;
    let y = year;
    if (m < 0) { m = 11; y -= 1; }
    if (m > 11) { m = 0; y += 1; }
    if (y < minYear || y > maxYear) return;
    setMonth(m);
    setYear(y);
    setDay((d) => clampDay(d, m, y));
  };

  const changeYear = (delta: number) => {
    const y = year + delta;
    if (y < minYear || y > maxYear) return;
    setYear(y);
    setDay((d) => clampDay(d, month, y));
  };

  const changeDay = (delta: number) => {
    const max = daysInMonth(year, month);
    setDay((d) => ((d - 1 + delta + max) % max) + 1);
  };

  const preview = new Date(year, month, day).toLocaleDateString('en-AU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={[styles.card, Shadows.large]}>
          <Text style={styles.title}>Your Test Date</Text>
          <Text style={styles.message}>
            When is your citizenship test booked? We'll count down the days
            for you.
          </Text>

          <Stepper
            label="Day"
            display={String(day)}
            onPrev={() => changeDay(-1)}
            onNext={() => changeDay(1)}
          />
          <Stepper
            label="Month"
            display={MONTH_NAMES[month]}
            onPrev={() => changeMonth(-1)}
            onNext={() => changeMonth(1)}
          />
          <Stepper
            label="Year"
            display={String(year)}
            onPrev={() => changeYear(-1)}
            onNext={() => changeYear(1)}
          />

          <Text style={styles.preview}>{preview}</Text>

          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={[styles.button, styles.secondaryButton]}
              onPress={onClose}
            >
              <Text style={styles.secondaryButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.button, styles.primaryButton]}
              onPress={() => onSave(toIsoDate(year, month, day))}
            >
              <Text style={styles.primaryButtonText}>Save Date</Text>
            </TouchableOpacity>
          </View>

          {value && (
            <TouchableOpacity
              style={styles.removeButton}
              onPress={() => onSave(null)}
            >
              <Text style={styles.removeButtonText}>Remove test date</Text>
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
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.sm,
  },
  stepperLabel: {
    fontSize: Fonts.sizes.md,
    fontWeight: '600',
    color: Colors.charcoal,
  },
  stepperControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  stepperButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperValue: {
    fontSize: Fonts.sizes.md,
    fontWeight: '700',
    color: Colors.charcoal,
    minWidth: 110,
    textAlign: 'center',
  },
  preview: {
    fontSize: Fonts.sizes.md,
    fontWeight: '600',
    color: Colors.blue,
    textAlign: 'center',
    marginVertical: Spacing.md,
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginTop: Spacing.sm,
  },
  button: {
    flex: 1,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButton: {
    backgroundColor: Colors.lightGray,
  },
  secondaryButtonText: {
    fontSize: Fonts.sizes.md,
    fontWeight: '600',
    color: Colors.darkGray,
  },
  primaryButton: {
    backgroundColor: Colors.gold,
  },
  primaryButtonText: {
    fontSize: Fonts.sizes.md,
    fontWeight: '600',
    color: Colors.white,
  },
  removeButton: {
    marginTop: Spacing.md,
    alignItems: 'center',
    paddingVertical: Spacing.sm,
  },
  removeButtonText: {
    fontSize: Fonts.sizes.sm,
    fontWeight: '600',
    color: Colors.error,
  },
});
