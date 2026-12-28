import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  Card, FilterDropdown, listTecnicosPorMesa, reassignTicket, theme, transitionTicket,
  type EstadoTicket, type Mesa, type TecnicoDeMesa, type Ticket,
} from '../../../../index.js';
import { useAppServices } from '../../../services.js';

const actionLabels: Record<EstadoTicket, string> = {
  abierto: 'Abrir ticket',
  en_proceso: 'Iniciar atención',
  programado: 'Programar atención',
  solucionado: 'Marcar como solucionado',
  cerrado: 'Cerrar ticket',
  devuelto: 'Devolver ticket',
};

export function TicketTechActions({ ticket, nextStates, canReassign, mesas, onUpdated }: {
  ticket: Ticket;
  nextStates: EstadoTicket[];
  canReassign: boolean;
  mesas: Mesa[];
  onUpdated: (updated: Ticket) => void;
}) {
  const { supabase } = useAppServices();
  const [panel, setPanel] = useState<'estado' | 'destino' | null>(null);
  const [nextState, setNextState] = useState<EstadoTicket | ''>('');
  const [solution, setSolution] = useState('');
  const [mesa, setMesa] = useState<number | ''>('');
  const [tecnico, setTecnico] = useState('');
  const [technicians, setTechnicians] = useState<TecnicoDeMesa[]>([]);
  const [listing, setListing] = useState(false);
  const [listError, setListError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const transition = nextState && nextStates.includes(nextState) ? nextState : '';
  const needsSolution = transition === 'cerrado' || transition === 'solucionado';

  useEffect(() => {
    if (panel !== 'destino' || mesa === '') return;
    let active = true;
    setListing(true);
    setListError(false);
    listTecnicosPorMesa(supabase, mesa)
      .then((result) => { if (active) setTechnicians(result); })
      .catch(() => { if (active) setListError(true); })
      .finally(() => { if (active) setListing(false); });
    return () => { active = false; };
  }, [supabase, mesa, panel]);

  const changeMesa = (value: number | '') => {
    setMesa(value);
    setTecnico('');
    setTechnicians([]);
    setListError(false);
    setListing(value !== '');
    setError(null);
  };

  const open = (target: 'estado' | 'destino') => {
    setPanel(panel === target ? null : target);
    setError(null);
    setNextState('');
    setSolution(ticket.solucionAplicada ?? '');
    if (target === 'destino') changeMesa(mesas.find((item) => item.id === ticket.mesaId)?.id ?? '');
  };

  const save = async () => {
    if (saving) return;
    setError(null);
    try {
      setSaving(true);
      let updated: Ticket;
      if (panel === 'estado' && transition) {
        if (needsSolution && solution.trim().length < 5) {
          setError('Describe la solución aplicada con al menos 5 caracteres.');
          return;
        }
        updated = await transitionTicket(supabase, ticket.id, transition, {
          estadoEsperado: ticket.estado,
          solucionAplicada: needsSolution ? solution : undefined,
        });
      } else if (panel === 'destino' && canReassign && mesa !== '' && tecnico && !listing) {
        updated = await reassignTicket(supabase, ticket.id, { mesaId: mesa, tecnicoId: tecnico === 'cola' ? null : tecnico });
      } else {
        return;
      }
      setPanel(null);
      onUpdated(updated);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo guardar el cambio.');
    } finally {
      setSaving(false);
    }
  };

  if (!nextStates.length && !canReassign) return null;
  const canSave = panel === 'estado' ? !!transition : mesa !== '' && !!tecnico && !listing;
  return (
    <Card style={s.card}>
      <Text accessibilityRole="header" style={s.heading}>Acciones</Text>
      <View style={s.controls}>
        {nextStates.length > 0 ? (
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: panel === 'estado' }}
            onPress={() => open('estado')} disabled={saving} style={[s.button, s.primary]}>
            <Text style={s.primaryText}>Cambiar estado</Text>
          </Pressable>
        ) : null}
        {canReassign ? (
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: panel === 'destino' }}
            onPress={() => open('destino')} disabled={saving} style={[s.button, s.secondary]}>
            <Text style={s.secondaryText}>Reasignar</Text>
          </Pressable>
        ) : null}
      </View>
      {panel === 'estado' && nextStates.length > 0 ? (
        <View style={s.form}>
          <FilterDropdown<EstadoTicket> label="Acción" value={transition} placeholder="Elegir acción" disabled={saving}
            options={nextStates.map((value) => ({ value, label: ticket.estado === 'cerrado' ? 'Reabrir ticket' : actionLabels[value] }))}
            onSelect={(value) => { setNextState(value === 'todos' ? '' : value); setError(null); }} />
          {needsSolution ? (
            <TextInput accessibilityLabel="Solución aplicada" value={solution} onChangeText={setSolution}
              placeholder="Describe la solución" editable={!saving} style={s.input} multiline maxLength={5000} />
          ) : null}
        </View>
      ) : null}
      {panel === 'destino' && canReassign ? (
        <View style={s.form}>
          <FilterDropdown<number> label="Dependencia destino" value={mesa} placeholder="Elegir dependencia" disabled={saving}
            options={mesas.map(({ id, nombre }) => ({ value: id, label: nombre }))}
            onSelect={(value) => { if (value !== 'todos' && value !== mesa) changeMesa(value); }} />
          <FilterDropdown<string> label="Asignar a" value={tecnico} placeholder="Elegir destino" disabled={saving || mesa === '' || listing}
            disabledPlaceholder={listing ? 'Cargando técnicos…' : 'Elige una dependencia'}
            options={[
              { value: 'cola', label: 'Cola de la dependencia' },
              ...technicians.filter(({ id }) => mesa !== ticket.mesaId || id !== ticket.tecnicoAsignadoId)
                .map(({ id, fullName }) => ({ value: id, label: fullName })),
            ]}
            onSelect={(value) => { setTecnico(value); setError(null); }} />
          {listError ? <Text accessibilityRole="alert" style={s.error}>No se pudieron cargar los técnicos. Puedes enviar el ticket a la cola.</Text> : null}
        </View>
      ) : null}
      {(panel === 'estado' && nextStates.length > 0) || (panel === 'destino' && canReassign) ? (
        <>
          {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
          <Pressable accessibilityRole="button" onPress={save} disabled={saving || !canSave}
            style={[s.button, s.primary, (saving || !canSave) && s.disabled]}>
            <Text style={s.primaryText}>{saving ? 'Guardando…' : panel === 'estado' ? 'Guardar cambio' : 'Confirmar reasignación'}</Text>
          </Pressable>
        </>
      ) : null}
    </Card>
  );
}

const s = StyleSheet.create({
  card: { gap: 12, padding: 16 },
  heading: { fontSize: 15, fontWeight: '700', color: theme.colors.text },
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  button: { minHeight: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 10, borderRadius: 8, borderWidth: 1 },
  primary: { backgroundColor: theme.colors.primaryDark, borderColor: theme.colors.primaryDark },
  primaryText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  secondary: { borderColor: theme.colors.borderStrong },
  secondaryText: { color: theme.colors.primaryDark, fontSize: 13, fontWeight: '700' },
  disabled: { opacity: 0.5 },
  form: { gap: 10 },
  input: { minHeight: 84, padding: 10, borderWidth: 1, borderColor: theme.colors.borderStrong, borderRadius: 8, color: theme.colors.text, fontSize: 14, textAlignVertical: 'top' },
  error: { color: theme.colors.danger, fontSize: 13 },
});
