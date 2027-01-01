// RF-06 — Formulario compartido de una solicitud.
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { CreateTicketInput, Mesa, PrediccionCategoria, TicketCategoria } from '../../../../index.js';
import { FilterDropdown, formatPrioridad, theme } from '../../../../index.js';
import { categoriesForMesa, selectTicketMesa } from '../../../logic/ticket-category-selection.js';

type Props = {
  isWide: boolean;
  form: CreateTicketInput;
  errors: Partial<Record<keyof CreateTicketInput, string>>;
  touched: Record<string, boolean>;
  categorias: TicketCategoria[];
  mesas: Mesa[];
  sugerencia: PrediccionCategoria | null;
  iaLoading: boolean;
  onChange: (f: CreateTicketInput) => void;
  onTouched: (t: Record<string, boolean>) => void;
  onSelectCategoria: (c: TicketCategoria) => void;
  onApplySugerencia: () => void;
};

export function TicketForm({
  isWide, form, errors, touched, categorias, mesas, sugerencia, iaLoading,
  onChange, onTouched, onSelectCategoria, onApplySugerencia,
}: Props) {
  const mesaOptions = mesas.map(({ id, nombre }) => ({ value: id, label: nombre }));
  const categoriaOptions = categoriesForMesa(form.mesaId, categorias, mesas)
    .map(c => ({ value: c.id, label: c.subcategoria }));
  const suggestedCategory = categorias.find(c => c.id === sugerencia?.categoriaId);
  const suggestedMesa = mesas.find(m => m.id === sugerencia?.mesaId);
  const source = sugerencia?.fuente === 'beto' ? 'modelo BETO' : 'reglas locales';
  const confidence = sugerencia && sugerencia.confianza >= 0 && sugerencia.confianza <= 1
    ? ` · ${Math.round(sugerencia.confianza * 100)}% de confianza` : '';
  const suggestionApplied = sugerencia != null && form.categoriaId === sugerencia.categoriaId
    && form.mesaId === sugerencia.mesaId && form.prioridad === sugerencia.prioridad;
  const suggestionChanges = sugerencia
    ? [
        form.mesaId !== sugerencia.mesaId && suggestedMesa?.nombre,
        form.categoriaId !== sugerencia.categoriaId && suggestedCategory?.subcategoria,
        form.prioridad !== sugerencia.prioridad && `Prioridad ${formatPrioridad(sugerencia.prioridad).toLowerCase()}`,
      ].filter(Boolean).join(' · ')
    : '';

  return (
    <View style={s.form}>
      <View style={s.field}>
        <Text style={s.label}>Asunto *</Text>
        <TextInput
          accessibilityLabel="Asunto"
          value={form.asunto}
          onChangeText={asunto => onChange({ ...form, asunto })}
          onBlur={() => onTouched({ ...touched, asunto: true })}
          placeholder="Ej: No enciende el equipo del aula 301"
          placeholderTextColor={theme.colors.muted}
          style={s.input}
          maxLength={200}
        />
        {touched.asunto && errors.asunto ? <Text accessibilityRole="alert" style={s.error}>{errors.asunto}</Text> : null}
      </View>

      <View style={s.field}>
        <Text style={s.label}>Descripción *</Text>
        <TextInput
          accessibilityLabel="Descripción"
          value={form.descripcion}
          onChangeText={descripcion => onChange({ ...form, descripcion })}
          onBlur={() => onTouched({ ...touched, descripcion: true })}
          placeholder="Describe el problema con detalle"
          placeholderTextColor={theme.colors.muted}
          style={[s.input, s.textarea]}
          multiline
          numberOfLines={5}
          maxLength={5000}
        />
        {touched.descripcion && errors.descripcion
          ? <Text accessibilityRole="alert" style={s.error}>{errors.descripcion}</Text>
          : <Text style={s.hint}>Indica qué falló, dónde y desde cuándo.</Text>}
      </View>

      <View style={[s.classification, isWide && s.classificationWide]} testID="ticket-create-classification">
        <View style={[s.field, isWide && s.column]}>
          <FilterDropdown<number>
            label="Dependencia *"
            value={form.mesaId ?? ''}
            options={mesaOptions}
            placeholder="Seleccionar"
            onSelect={value => {
              const mesaId = value === '' ? null : Number(value);
              onChange(selectTicketMesa(form, mesaId));
              onTouched({ ...touched, mesaId: true });
            }}
          />
          {touched.mesaId && errors.mesaId ? <Text accessibilityRole="alert" style={s.error}>{errors.mesaId}</Text> : null}
        </View>
        <View style={[s.field, isWide && s.column]}>
          <FilterDropdown<number>
            label="Categoría *"
            value={form.categoriaId || ''}
            options={categoriaOptions}
            placeholder="Seleccionar"
            disabled={form.mesaId == null || !categoriaOptions.length}
            disabledPlaceholder={form.mesaId == null ? 'Elige una dependencia' : 'Sin categorías disponibles'}
            onSelect={value => {
              const category = categorias.find(c => c.id === Number(value));
              if (category) onSelectCategoria(category);
              else onChange({ ...form, categoriaId: 0 });
              onTouched({ ...touched, categoriaId: true });
            }}
          />
          {touched.categoriaId && errors.categoriaId ? <Text accessibilityRole="alert" style={s.error}>{errors.categoriaId}</Text> : null}
        </View>
      </View>

      {iaLoading ? (
        <Text accessibilityLiveRegion="polite" style={s.hint} testID="ticket-create-suggestion">Buscando una clasificación…</Text>
      ) : suggestionApplied ? (
        <Text accessibilityLiveRegion="polite" style={s.hint} testID="ticket-create-suggestion">Clasificación sugerida · {source}{confidence}</Text>
      ) : suggestedCategory && suggestedMesa && suggestionChanges ? (
        <View style={s.suggestion} testID="ticket-create-suggestion">
          <Text accessibilityLiveRegion="polite" style={[s.hint, s.column]}>Sugerencia · {source}{confidence} · {suggestionChanges}</Text>
          <Pressable onPress={onApplySugerencia} accessibilityRole="button" style={s.apply}>
            <Text style={s.link}>Aplicar sugerencia</Text>
          </Pressable>
        </View>
      ) : null}

      {form.categoriaId ? <Text style={s.hint}>Prioridad automática · {formatPrioridad(form.prioridad)}</Text> : null}
      {touched.prioridad && errors.prioridad ? <Text accessibilityRole="alert" style={s.error}>{errors.prioridad}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  form: { gap: 16 },
  field: { gap: 6, minWidth: 0 },
  column: { flex: 1 },
  label: { fontSize: 13, fontWeight: '700', color: theme.colors.text },
  input: {
    minHeight: 44, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1,
    borderColor: theme.colors.borderStrong, borderRadius: 12, backgroundColor: theme.colors.surface,
    color: theme.colors.text, fontSize: 14,
  },
  textarea: { minHeight: 128, textAlignVertical: 'top' },
  hint: { fontSize: 12, color: theme.colors.textSoft, lineHeight: 17 },
  error: { fontSize: 12, color: theme.colors.danger, fontWeight: '600' },
  classification: { gap: 12 },
  classificationWide: { flexDirection: 'row', alignItems: 'flex-start' },
  suggestion: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  apply: { minHeight: 44, justifyContent: 'center' },
  link: { color: theme.colors.primaryDark, fontWeight: '700', fontSize: 12 },
});
