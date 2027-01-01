import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { AppServicesProvider, type AppServices } from '@helpdesk/shared/dist/app/services.js';
import { TicketDetailScreen } from '@helpdesk/shared/dist/app/features/tickets/TicketDetailScreen.js';
import { DetalleTecnicoScreen } from '@helpdesk/shared/dist/app/features/tecnico/DetalleTecnicoScreen.js';

const id = 'demo-ticket';
const requester = 'demo-solicitante';
const tech = 'demo-tecnico';
const now = Date.now();
const iso = (offset: number) => new Date(now + offset * 60000).toISOString();

type Row = Record<string, unknown>;
type ReviewServices = AppServices & {
  fixtureProfile?: Row;
  profile: NonNullable<AppServices['profile']>;
};

export function createFixture(role: 'usuario' | 'tecnico', inbox = false): ReviewServices {
  const actor = role === 'usuario' ? requester : tech;
  const requested = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('estado');
  const state = requested && ['abierto', 'solucionado', 'cerrado'].includes(requested) ? requested : 'en_proceso';
  const tables: Record<string, Row[]> = {
    tickets: [{ id, numero: 1042, usuario_id: requester, mesa_id: 1, categoria_id: 1,
      asunto: 'Intermitencia en el acceso a la red corporativa',
      descripcion: 'Desde esta mañana la conexión se interrumpe al acceder a los recursos compartidos. El problema afecta a varios equipos de la oficina.',
      prioridad: 'alta', estado: state, tecnico_asignado_id: state === 'abierto' ? null : tech,
      solucion_aplicada: state === 'solucionado' || state === 'cerrado' ? 'Se restableció la conexión y se verificó el acceso.' : null,
      creado_en: iso(-90), actualizado_en: iso(-30), sla_vence_en: iso(150) }],
    mesas: [{ id: 1, nombre: 'Tecnología y soporte', activa: true }],
    ticket_categories: [{ id: 1, dominio: 'Infraestructura', subcategoria: 'Red y conectividad', orden: 1, activa: true }],
    ticket_estados: [{ id: 1, ticket_id: id, tipo_evento: 'estado', estado_anterior: 'abierto', estado_nuevo: 'en_proceso', usuario_id: tech, creado_en: iso(-60) }],
    ticket_comentarios: [{ id: 1, ticket_id: id, usuario_id: tech, comentario: 'Estamos revisando la conectividad del segmento de red. Compartiremos una actualización cuando tengamos el diagnóstico.', interno: false, creado_en: iso(-30) }],
    ticket_adjuntos: [{ id: 1, ticket_id: id, nombre_original: 'diagnostico-red.pdf', mime: 'application/pdf', tamano_bytes: 245760, storage_path: 'demo/diagnostico-red.pdf', creado_en: iso(-40) }],
  };
  if (inbox) {
    tables.profiles = [{ id: requester, full_name: 'María Torres', email: 'maria@example.com',
      cedula: '100200300', telefono: '300 123 4567', rol: 'usuario', mesa_id: 1, activo: true }];
    tables.mesas.push({ id: 2, nombre: 'Servicios generales', activa: true });
    tables.ticket_categories.push({ id: 2, dominio: 'Servicios', subcategoria: 'Acceso a oficinas', orden: 2, activa: true });
    const samples = [
      ['Solicitud de acceso a la oficina', 'abierto', 'media', 2, 2],
      ['Actualización de equipo de trabajo', 'solucionado', 'baja', 1, 1],
      ['Conexión de impresora compartida', 'en_proceso', 'alta', 1, 1],
      ['Revisión de iluminación del puesto', 'cerrado', 'media', 2, 2],
    ];
    samples.forEach(([asunto, estado, prioridad, mesa, categoria], index) => {
      tables.tickets.push({ ...tables.tickets[0], id: 'demo-' + index, numero: 1043 + index,
        asunto, estado, prioridad, mesa_id: mesa, categoria_id: categoria, creado_en: index === 1 ? '2024-02-01T15:00:00.000Z' : iso(-180 - index * 120) });
    });
  }
  class Query {
    filters: [string, unknown][] = [];
    payload: Row = {};
    mode = 'read';
    constructor(public table: string) {}
    select() { return this; }
    eq(key: string, value: unknown) { this.filters.push([key, value]); return this; }
    gte(key: string, value: unknown) { this.filters.push(['gte:' + key, value]); return this; }
    lt(key: string, value: unknown) { this.filters.push(['lt:' + key, value]); return this; }
    is(key: string, value: unknown) { return this.eq(key, value); }
    not(key: string, _operator: string, value: unknown) { this.filters.push(['not:' + key, value]); return this; }
    in(key: string, values: unknown[]) { this.filters.push([key, values]); return this; }
    order() { return this; }
    range() { return this; }
    textSearch(_key: string, value: string) { this.filters.push(['search', value]); return this; }
    ilike(_key: string, value: string) { this.filters.push(['search', value.replace(/%/g, '')]); return this; }
    or() { return this; }
    insert(value: Row) { this.mode = 'insert'; this.payload = value; return this; }
    update(value: Row) { this.mode = 'update'; this.payload = value; return this; }
    single() { return this.run(true); }
    maybeSingle() { return this.run(true); }
    then(resolve: (value: Awaited<ReturnType<Query['run']>>) => void, reject: (error: unknown) => void) { return this.run(false).then(resolve, reject); }
    async run(single: boolean) {
      const rows = tables[this.table] ?? [];
      if (this.mode === 'insert') {
        const row = { ...this.payload, id: rows.length + 1, creado_en: new Date().toISOString() };
        rows.push(row);
        tables[this.table] = rows;
        return { data: row, error: null };
      }
      const matches = rows.filter(row => this.filters.every(([k, v]) => k === 'search'
        ? String(row.asunto ?? '').toLowerCase().includes(String(v).toLowerCase())
        : k.startsWith('gte:') ? String(row[k.slice(4)]) >= String(v)
        : k.startsWith('lt:') ? String(row[k.slice(3)]) < String(v)
        : k.startsWith('not:') ? row[k.slice(4)] !== v
        : Array.isArray(v) ? v.includes(row[k]) : row[k] === v));
      if (this.mode === 'update') matches.forEach(row => {
        const previous = row.estado;
        Object.assign(row, this.payload);
        if (this.table === 'tickets' && this.payload.estado) tables.ticket_estados.push({
          id: tables.ticket_estados.length + 1, ticket_id: id, tipo_evento: 'estado',
          estado_anterior: previous, estado_nuevo: row.estado, usuario_id: actor, creado_en: new Date().toISOString(),
        });
      });
      return { data: single ? matches[0] ?? null : matches, error: null, count: matches.length };
    }
  }
  const channel = { on() { return this; }, subscribe() { return this; } };
  const client = {
    from: (table: string) => new Query(table),
    rpc: async (name: string, args: Row) => {
      if (name === 'reassign_ticket') {
        Object.assign(tables.tickets[0], { mesa_id: args.p_mesa_id, tecnico_asignado_id: args.p_tecnico_id });
        return { data: tables.tickets[0], error: null };
      }
      if (name === 'list_active_technicians_by_mesa') return { data: [{ id: 'demo-otro', full_name: 'Daniel Cruz' }], error: null };
      return { data: [{ id: tech, full_name: 'Alex Rivera' }, { id: requester, full_name: 'María Torres' }], error: null };
    },
    auth: { getUser: async () => ({ data: { user: { id: actor } } }), updateUser: async () => ({ error: null }) },
    channel: () => channel, removeChannel: async () => {},
    storage: { from: () => ({
      createSignedUrl: async () => ({ data: { signedUrl: '/review-attachment.pdf' } }),
      getPublicUrl: () => ({ data: { publicUrl: '/review-attachment.pdf' } }),
    }) },
  };
  return {
    // El cliente en memoria implementa solo las operaciones usadas por las pantallas de revisión.
    supabase: client as unknown as AppServices['supabase'],
    auth: {
      loading: false, error: null, signIn: async () => {}, signOutGlobal: async () => {}, refreshProfile: async () => {},
    },
    pickImage: async () => null, pickDocuments: async () => [], recoveryRedirect: () => undefined,
    supportsDocumentExports: false, saveCsv: async () => false,
    withPerformanceSpan: (_name, _op, run) => run(),
    fixtureProfile: tables.profiles?.[0], profile: {
      id: actor, rol: role, nombre: null, email: null, cedula: null, telefono: null,
      avatar_url: null, mesa_id: null, activo: true, creado_en: iso(-180),
      full_name: role === 'usuario' ? 'María Torres' : 'Alex Rivera' },
    exports: {
      csv: async () => ({ count: 0, ok: true, filename: 'demo.csv' }),
      png: async () => ({ count: 0, filename: 'demo.png' }),
      pdf: async () => ({ count: 0, filename: 'demo.pdf' }),
      captureDashboard: async () => false,
    },
    reportError: () => {}, createRequestId: () => 'demo',
  };
}

export default function TicketReview() {
  const [role, setRole] = useState<'usuario' | 'tecnico'>('usuario');
  const services = useMemo(() => createFixture(role), [role]);
  return (
    <View style={{ flex: 1, backgroundColor: '#F6F8FB' }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, padding: 12, backgroundColor: '#0F172A' }}>
        <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>HelpDesk · Revisión sintética</Text>
        {(['usuario', 'tecnico'] as const).map(r => <Pressable key={r} accessibilityRole="button" onPress={() => setRole(r)}
          style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, backgroundColor: role === r ? '#0A5CB8' : '#334155' }}>
          <Text style={{ color: '#fff', fontSize: 13 }}>{r === 'usuario' ? 'Solicitante' : 'Técnico'}</Text>
        </Pressable>)}
      </View>
      <AppServicesProvider key={role} services={services}>
        {role === 'usuario' ? <TicketDetailScreen route={{ params: { id } }} /> :
          <DetalleTecnicoScreen route={{ params: { id } }} />}
      </AppServicesProvider>
    </View>
  );
}
