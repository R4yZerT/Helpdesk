// Lista desplegable discreta — anclada debajo del trigger, angosta
import * as React from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { theme } from './theme.js';
import { suscribirCerrarDropdowns } from './dropdown-bus.js';

export type DropdownOption<T extends string | number | boolean> = {
  value: T;
  label: string;
};

type Props<T extends string | number | boolean> = {
  label: string;
  value: T | '' | 'todos';
  options: DropdownOption<T | '' | 'todos'>[];
  onSelect: (value: T | '' | 'todos') => void;
  placeholder?: string;
  testID?: string;
  disabled?: boolean;
  disabledPlaceholder?: string;
};

export function FilterDropdown<T extends string | number | boolean>({
  label,
  value,
  options,
  onSelect,
  placeholder = 'Seleccionar',
  disabled = false,
  disabledPlaceholder,
}: Props<T>) {
  const [open, setOpen] = React.useState(false);
  const [anchor, setAnchor] = React.useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const triggerRef = React.useRef<View>(null);
  const selected = options.find((o) => String(o.value) === String(value));

  // Las opciones viven en un Modal (portal por encima de todo). Si se navega
  // a otra pantalla con el filtro abierto (ej. tocar una notificación),
  // el modal quedaría pintado ENCIMA del destino. Cerrar al perder foco.
  // Causa reportada: "el detalle se abre detrás del cuadro de filtros".
  type NavLike = { addListener?: (ev: string, cb: () => void) => () => void };
  let navigation: NavLike | null = null;
  try {
    navigation = useNavigation() as unknown as NavLike;
  } catch {
    navigation = null;
  }
  React.useEffect(() => {
    if (!navigation?.addListener) return;
    const unsub = navigation.addListener('blur', () => setOpen(false));
    return unsub;
  }, [navigation]);

  // Cierre determinista al tocar una notificación (no depende del blur,
  // que a runtime en web no cerraba el Modal y el detalle abría detrás).
  React.useEffect(() => suscribirCerrarDropdowns(() => setOpen(false)), []);

  // Cierre al cambiar la URL (navegación web: React Navigation usa History API).
  // Red de seguridad independiente del blur y del bus.
  React.useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const handler = () => setOpen(false);
    window.addEventListener('popstate', handler);
    return () => window.removeEventListener('popstate', handler);
  }, []);

  const handleOpen = React.useCallback(() => {
    if (disabled) return;
    const node = triggerRef.current as unknown as {
      measureInWindow?: (cb: (x: number, y: number, w: number, h: number) => void) => void;
      measure?: (cb: (x: number, y: number, w: number, h: number, px: number, py: number) => void) => void;
    } | null;
    const doMeasure = () => {
      if (node && typeof node.measureInWindow === 'function') {
        try {
          node.measureInWindow((x, y, w, h) => {
            // y es ventana; si sale 0 o muy arriba, fallback a measure
            if (y < 10 && typeof node.measure === 'function') {
              node.measure((_x, _y, w2, h2, px, py) => {
                setAnchor({ x: px, y: py, w: w2, h: h2 });
                setOpen(true);
              });
            } else {
              setAnchor({ x, y, w, h });
              setOpen(true);
            }
          });
          return;
        } catch { /* sin medición: usa apertura simple */ }
      }
      setAnchor(null);
      setOpen(true);
    };
    // pequeño delay para asegurar layout en web
    requestAnimationFrame(() => setTimeout(doMeasure, 30));
  }, [disabled]);

  const dropdownStyle = anchor
    ? {
        position: 'absolute' as const,
        top: anchor.y + anchor.h + 6,
        left: Math.max(8, Math.min(anchor.x, 9999)),
        width: Math.min(Math.max(anchor.w, 160), 200),
      }
    : { position: 'absolute' as const, top: 120, left: 16, width: 180 } as const;

  const innerStyle = anchor
    ? { width: '100%' as const }
    : { width: '100%' as const, maxWidth: 200 as unknown as number };

  return (
    <View style={s.wrap} ref={triggerRef} collapsable={false}>
      <Text style={s.label}>{label}</Text>
      <Pressable
        onPress={handleOpen}
        disabled={disabled}
        style={({ pressed }) => [s.trigger, pressed && { opacity: 0.85 }, disabled && s.triggerDisabled]}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${selected?.label ?? placeholder}`}
      >
        <Text style={[s.triggerText, (!selected || disabled) && s.placeholderText, disabled && s.disabledText]} numberOfLines={1}>
          {disabled ? (disabledPlaceholder ?? placeholder) : (selected?.label ?? placeholder)}
        </Text>
        <Text style={s.chevron}>{open ? '▴' : '▾'}</Text>
      </Pressable>

      <Modal visible={open} transparent onRequestClose={() => setOpen(false)}>
        <Pressable style={s.backdrop} onPress={() => setOpen(false)} />
        <View style={dropdownStyle} pointerEvents="box-none">
          <View style={[s.dropdownInner, innerStyle]}>
            <ScrollView
              style={s.scroll}
              contentContainerStyle={s.scrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {options.map((opt) => {
                const active = String(opt.value) === String(value);
                return (
                  <Pressable
                    key={String(opt.value)}
                    onPress={() => {
                      onSelect(opt.value);
                      setOpen(false);
                    }}
                    style={({ pressed }) => [s.option, active && s.optionActive, pressed && s.optionPressed]}
                    accessibilityRole="button"
                    accessibilityLabel={opt.label}
                    accessibilityState={{ selected: active }}
                  >
                    <Text style={[s.optionText, active && s.optionTextActive]} numberOfLines={1}>
                      {opt.label}
                    </Text>
                    {active ? <Text style={s.check}>✓</Text> : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 5, minWidth: 132, flex: 1 },
  label: { fontSize: 11, fontWeight: '600', letterSpacing: 0.2, color: theme.colors.muted },
  triggerDisabled: { opacity: 0.55, backgroundColor: theme.colors.surfaceAlt },
  disabledText: { color: theme.colors.mutedSoft },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.borderStrong,
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 36,
  },
  triggerText: { fontSize: 12, fontWeight: '600', color: theme.colors.text, flex: 1 },
  placeholderText: { color: theme.colors.mutedSoft, fontWeight: '400' },
  chevron: { fontSize: 11, color: theme.colors.mutedSoft, fontWeight: '700', marginLeft: 4 },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'transparent' } as unknown as object,
  dropdownInner: {
    backgroundColor: theme.colors.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.colors.border,
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  } as unknown as object,
  scroll: { maxHeight: 200 },
  scrollContent: { paddingVertical: 4 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 9,
    gap: 8,
  },
  optionActive: { backgroundColor: theme.colors.surfaceAlt },
  optionPressed: { opacity: 0.7 },
  optionText: { fontSize: 12, fontWeight: '500', color: theme.colors.text, flex: 1 },
  optionTextActive: { fontWeight: '700', color: theme.colors.primaryDark },
  check: { fontSize: 12, fontWeight: '800', color: theme.colors.primary },
});
