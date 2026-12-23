import type { ReactNode } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ActivityIndicator, PlatformColor, Pressable, ScrollView, StyleSheet, Text, TextInput,
  View, type ScrollViewProps, type TextInputProps,
} from 'react-native';

export const palette = {
  canvas: PlatformColor('systemGroupedBackground'),
  surface: PlatformColor('secondarySystemGroupedBackground'),
  control: PlatformColor('tertiarySystemFill'),
  label: PlatformColor('label'),
  secondary: PlatformColor('secondaryLabel'),
  accent: PlatformColor('systemBlue'),
  separator: PlatformColor('separator'),
  danger: PlatformColor('systemRed'),
};

export const stackAppearance = {
  contentStyle: { backgroundColor: palette.canvas },
  headerTintColor: palette.accent,
  headerTitleStyle: { color: palette.label },
  headerLargeTitleStyle: { color: palette.label },
  headerBackButtonDisplayMode: 'minimal' as const,
};

export function Screen({ children, footer, ...props }: ScrollViewProps & { footer?: ReactNode }) {
  return <View style={styles.screen}>
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      contentInsetAdjustmentBehavior="automatic"
      automaticallyAdjustKeyboardInsets
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
      {...props}
    >
      {children}
    </ScrollView>
    {footer && <SafeAreaView edges={['bottom']} style={styles.footer}>
      <View style={styles.footerContent}>{footer}</View>
    </SafeAreaView>}
  </View>;
}

export function EmptyState({ title, detail, action }: { title: string; detail: string; action?: ReactNode }) {
  return <View style={styles.empty}>
    <Text accessibilityRole="header" style={styles.emptyTitle}>{title}</Text>
    <Note>{detail}</Note>
    {action}
  </View>;
}

export function Group({ title, children }: { title?: string; children: ReactNode }) {
  return <View style={styles.group}>
    {title && <Text accessibilityRole="header" style={styles.section}>{title}</Text>}
    <View style={styles.card}>{children}</View>
  </View>;
}

export function Note({ children, error = false }: { children: ReactNode; error?: boolean }) {
  if (!children) return null;
  return <Text accessibilityRole={error ? 'alert' : undefined} style={[styles.note, error && styles.error]}>{children}</Text>;
}

export function Field({ label, code, ...input }: TextInputProps & { label: string; code?: boolean }) {
  return <View style={styles.field}>
    <Text style={styles.fieldLabel}>{label}</Text>
    <TextInput
      accessibilityLabel={label}
      placeholderTextColor={palette.secondary}
      style={[styles.input, input.multiline && styles.multiline, code && styles.code]}
      {...input}
    />
  </View>;
}

export function Action({ title, onPress, primary, compact, destructive, disabled, expanded, accessibilityLabel }: {
  title: string; onPress: () => void; primary?: boolean; compact?: boolean; disabled?: boolean;
  destructive?: boolean; expanded?: boolean; accessibilityLabel?: string;
}) {
  return <Pressable
    accessibilityRole="button"
    accessibilityLabel={accessibilityLabel}
    accessibilityState={{ disabled: Boolean(disabled), expanded }}
    disabled={disabled}
    onPress={onPress}
    style={({ pressed }) => [
      styles.action, primary && styles.primary, compact && styles.compact,
      (pressed || disabled) && styles.dimmed,
    ]}
  >
    <Text style={[styles.actionLabel, compact && styles.compactLabel, destructive && styles.error, primary && styles.primaryLabel]}>{title}</Text>
  </Pressable>;
}

export function Row({ title, detail, detailLines = 2, leading, meta, remove, onPress }: {
  title: string; detail?: string; detailLines?: number; leading?: string; meta?: string; remove?: boolean; onPress?: () => void;
}) {
  return <Pressable
    accessibilityRole={onPress ? 'button' : undefined}
    accessibilityLabel={remove ? `Remove ${title}` : undefined}
    disabled={!onPress}
    onPress={onPress}
    style={({ pressed }) => [styles.row, pressed && styles.dimmed]}
  >
    <View style={styles.rowText}>
      {(leading || meta) && <View style={styles.rowHeading}>
        {leading && <Text numberOfLines={1} style={styles.rowLeading}>{leading}</Text>}
        {meta && <Text style={styles.rowMeta}>{meta}</Text>}
      </View>}
      <Text style={[styles.rowTitle, leading ? styles.rowSubject : undefined]}>{title}</Text>
      {detail && <Text style={styles.rowDetail} numberOfLines={detailLines}>{detail}</Text>}
    </View>
    {onPress && <Text importantForAccessibility="no" accessibilityElementsHidden
      style={remove ? styles.removeLabel : styles.chevron}>{remove ? 'Remove' : '›'}</Text>}
  </Pressable>;
}

export function Loading() {
  return <View style={styles.loading}><ActivityIndicator accessibilityLabel="Loading" /></View>;
}

export function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.canvas },
  scroll: { flex: 1 },
  content: { width: '100%', maxWidth: 660, alignSelf: 'center', paddingHorizontal: 16, paddingBottom: 24, paddingTop: 14, gap: 16 },
  footer: { backgroundColor: palette.surface, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.separator },
  footerContent: { width: '100%', maxWidth: 660, alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 10, gap: 6 },
  empty: { paddingHorizontal: 14, paddingVertical: 22, gap: 12 },
  emptyTitle: { color: palette.label, fontSize: 23, fontWeight: '700', marginHorizontal: 4 },
  group: { gap: 8 },
  section: { color: palette.label, fontSize: 16, fontWeight: '600', marginHorizontal: 4 },
  card: { borderRadius: 16, backgroundColor: palette.surface, overflow: 'hidden' },
  note: { color: palette.secondary, fontSize: 15, lineHeight: 21, marginHorizontal: 4 },
  error: { color: palette.danger },
  field: { paddingHorizontal: 14, paddingVertical: 10 },
  fieldLabel: { color: palette.label, fontSize: 14, fontWeight: '600' },
  input: { color: palette.label, paddingVertical: 8, fontSize: 17, minHeight: 42 },
  multiline: { minHeight: 104, textAlignVertical: 'top' },
  code: { fontFamily: 'Menlo', fontSize: 14 },
  action: { minHeight: 48, justifyContent: 'center', alignItems: 'center', padding: 12, borderRadius: 13 },
  primary: { backgroundColor: '#005CC5' },
  actionLabel: { color: palette.accent, fontSize: 17, textAlign: 'center', fontWeight: '600' },
  primaryLabel: { color: '#FFFFFF' },
  compact: { minHeight: 44, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 11, backgroundColor: palette.control },
  compactLabel: { fontSize: 15 },
  dimmed: { opacity: 0.52 },
  row: { paddingHorizontal: 14, paddingVertical: 11, minHeight: 48, flexDirection: 'row', gap: 12, alignItems: 'center' },
  rowText: { flex: 1, gap: 3 },
  rowHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 6 },
  rowLeading: { color: palette.label, fontSize: 16, fontWeight: '600', flexShrink: 1 },
  rowMeta: { color: palette.secondary, fontSize: 13 },
  rowTitle: { color: palette.label, fontSize: 17 },
  rowSubject: { fontSize: 16, fontWeight: '500' },
  rowDetail: { color: palette.secondary, fontSize: 14 },
  removeLabel: { color: palette.danger, fontSize: 15, fontWeight: '500', flexShrink: 1 },
  chevron: { color: palette.secondary, fontSize: 23, fontWeight: '400' },
  loading: { padding: 24, alignItems: 'center' },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: palette.separator, marginLeft: 14 },
  heading: { color: palette.label, fontSize: 27, fontWeight: '700', letterSpacing: -0.5 },
  text: { color: palette.label, fontSize: 17, lineHeight: 25 },
});
