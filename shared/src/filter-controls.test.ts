import { readAppSource } from './app-source.test-utils.js';
import React from 'react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as TestRenderer from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';

const platform = vi.hoisted(() => ({ OS: 'ios' }));

vi.mock('react-native', () => ({
  ActivityIndicator: 'ActivityIndicator',
  Modal: 'Modal',
  Platform: platform,
  Pressable: 'Pressable',
  ScrollView: 'ScrollView',
  Text: 'Text',
  TextInput: 'TextInput',
  View: 'View',
  StyleSheet: {
    absoluteFill: {},
    create: (styles: unknown) => styles,
  },
}));

vi.mock('@react-navigation/native', () => ({ useNavigation: () => null }));

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const { CalendarDatePicker } = await import('./ui/CalendarDatePicker.js');
const { FilterDropdown } = await import('./ui/FilterDropdown.js');
const { FilterToolbar } = await import('./ui/FilterToolbar.js');
const PROJECT_ROOT = fileURLToPath(new URL('../../', import.meta.url));

function leerArchivo(relativePath: string): string {
  return readAppSource(resolve(PROJECT_ROOT, relativePath));
}

describe('FilterDropdown compartido', () => {
  const dropdown = React.createElement(FilterDropdown, {
    label: 'Estado', value: 'abierto', options: [{ value: 'abierto', label: 'Abierto' }], onSelect: vi.fn(),
  });

  it.each(['android', 'ios'])('permite montar en %s con un window sin API de historial', (os) => {
    platform.OS = os;
    vi.stubGlobal('window', {});
    try {
      let renderer!: TestRenderer.ReactTestRenderer;
      TestRenderer.act(() => { renderer = TestRenderer.create(dropdown); });
      expect(renderer.root.findByProps({ accessibilityLabel: 'Estado: Abierto' })).toBeDefined();
      TestRenderer.act(() => renderer.unmount());
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('registra y retira el listener de popstate en web', () => {
    platform.OS = 'web';
    const addEventListener = vi.fn();
    const removeEventListener = vi.fn();
    vi.stubGlobal('window', { addEventListener, removeEventListener });
    try {
      let renderer!: TestRenderer.ReactTestRenderer;
      TestRenderer.act(() => { renderer = TestRenderer.create(dropdown); });
      expect(addEventListener).toHaveBeenCalledExactlyOnceWith('popstate', expect.any(Function));
      TestRenderer.act(() => renderer.unmount());
      expect(removeEventListener).toHaveBeenCalledExactlyOnceWith('popstate', addEventListener.mock.calls[0][1]);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('CalendarDatePicker compartido', () => {
  it('abre el calendario y emite la fecha seleccionada en formato ISO', () => {
    const onChange = vi.fn();
    let renderer!: TestRenderer.ReactTestRenderer;

    TestRenderer.act(() => {
      renderer = TestRenderer.create(
        React.createElement(CalendarDatePicker, {
          label: 'Desde',
          value: '2026-06-15',
          onChange,
        }),
      );
    });

    TestRenderer.act(() => {
      renderer.root.findByProps({ testID: 'date-picker-trigger' }).props.onPress();
    });
    expect(renderer.root.findByProps({ testID: 'date-picker-modal' }).props.visible).toBe(true);

    TestRenderer.act(() => {
      renderer.root.findByProps({ testID: 'calendar-day-2026-06-20' }).props.onPress();
    });

    expect(onChange).toHaveBeenCalledWith('2026-06-20');
    expect(renderer.root.findByProps({ testID: 'date-picker-modal' }).props.visible).toBe(false);
  });

  it('deshabilita fechas fuera del rango permitido y permite limpiar', () => {
    const onChange = vi.fn();
    let renderer!: TestRenderer.ReactTestRenderer;

    TestRenderer.act(() => {
      renderer = TestRenderer.create(
        React.createElement(CalendarDatePicker, {
          label: 'Hasta',
          value: '2026-06-15',
          minDate: '2026-06-10',
          maxDate: '2026-06-20',
          onChange,
        }),
      );
    });

    expect(renderer.root.findByProps({ testID: 'calendar-day-2026-06-09' }).props.disabled).toBe(true);
    expect(renderer.root.findByProps({ testID: 'calendar-day-2026-06-21' }).props.disabled).toBe(true);
    expect(renderer.root.findByProps({ testID: 'calendar-day-2026-06-15' }).props.disabled).toBe(false);

    TestRenderer.act(() => {
      renderer.root.findByProps({ testID: 'date-picker-clear' }).props.onPress();
    });
    expect(onChange).toHaveBeenCalledWith('');
  });
});

describe('FilterToolbar compartido', () => {
  it('mantiene la búsqueda controlada, limpia el texto y conserva filtros hijos', () => {
    const onChangeText = vi.fn();
    let renderer!: TestRenderer.ReactTestRenderer;

    TestRenderer.act(() => {
      renderer = TestRenderer.create(
        React.createElement(
          FilterToolbar,
          {
            value: 'impresora',
            onChangeText,
            placeholder: 'Buscar tickets',
            accessibilityLabel: 'Buscar tickets',
          },
          React.createElement('Text', null, 'Estado'),
        ),
      );
    });

    renderer.root.findByProps({ accessibilityLabel: 'Buscar tickets' }).props.onChangeText('red');
    expect(onChangeText).toHaveBeenCalledWith('red');
    expect(renderer.root.findAllByType('Text' as never).some((node) => node.children.includes('Estado'))).toBe(true);

    TestRenderer.act(() => {
      renderer.root.findByProps({ testID: 'filter-search-clear' }).props.onPress();
    });
    expect(onChangeText).toHaveBeenLastCalledWith('');
  });
});

describe('integración de filtros compartidos', () => {
  it('conecta el rango personalizado del dashboard a calendarios con límites cruzados', () => {
    const filterBar = leerArchivo('shared/src/ui/layout/FilterBar.tsx');
    expect(filterBar).toContain('<CalendarDatePicker');
    expect(filterBar).toContain('maxDate={customHasta}');
    expect(filterBar).toContain('minDate={customDesde}');
    expect(filterBar).not.toContain('function DatePickers');
  });

  it('usa FilterToolbar en los listados admin y elimina el buscador duplicado', () => {
    const pantallas = [
      'apps/web/src/features/admin/AdminMesasScreen.tsx',
      'apps/mobile/src/features/admin/AdminMesasScreen.tsx',
      'apps/web/src/features/admin/AdminUsuariosScreen.tsx',
      'apps/mobile/src/features/admin/AdminUsuariosScreen.tsx',
      'apps/web/src/features/admin/AdminCategoriasScreen.tsx',
      'apps/mobile/src/features/admin/AdminCategoriasScreen.tsx',
    ];

    const duplicadas = pantallas.filter((path) => {
      const source = leerArchivo(path);
      return !source.includes('FilterToolbar') || /searchWrap\s*:|searchIcon\s*:/.test(source);
    });

    expect(duplicadas).toEqual([]);
  });

  it('usa el filtro de tickets compartido para la dependencia admin', () => {
    const screen = leerArchivo('shared/src/app/features/admin/AdminMesaTicketsScreen.tsx');
    expect(screen).toContain('<TicketFilters');
    expect(screen).toContain('<TicketRow');
    expect(screen).not.toMatch(/searchWrap\s*:|searchIcon\s*:/);
  });
});
