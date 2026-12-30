// RF-23 — Helpers notificaciones (in-app + push_tokens)
import type { SupabaseClient } from '@supabase/supabase-js';

export type Notificacion = {
  id: number;
  usuario_id: string;
  tipo: string;
  titulo: string;
  cuerpo: string | null;
  ticket_id: string | null;
  leida: boolean;
  creado_en: string;
  enviada_en?: string | null;
};

export async function listNotificaciones(client: SupabaseClient, opts:{ limit?:number; soloNoLeidas?:boolean }={}):Promise<Notificacion[]>{
  let q=client.from('notificaciones').select('id,usuario_id,tipo,titulo,cuerpo,ticket_id,leida,creado_en').order('creado_en',{ascending:false}).limit(opts.limit??20);
  if(opts.soloNoLeidas) q=q.eq('leida', false);
  const {data, error}=await q as any;
  if(error) throw new Error(error.message);
  return (data ?? []) as Notificacion[];
}

export async function countNoLeidas(client: SupabaseClient):Promise<number>{
  const {count, error}=await client.from('notificaciones').select('id',{count:'exact', head:true}).eq('leida', false) as any;
  if(error) throw new Error(error.message);
  return count ?? 0;
}

export async function marcarLeida(client: SupabaseClient, id:number):Promise<void>{
  const { data, error } = await client.from('notificaciones').update({ leida: true }).eq('id', id).select('id');
  if (error) throw new Error(error.message);
  if (data?.length !== 1) throw new Error('No se pudo marcar la notificación.');
}
export async function marcarTodasLeidas(client: SupabaseClient):Promise<void>{
  const {error}=await (client.from('notificaciones') as any).update({leida:true}).eq('leida', false);
  if(error) throw new Error(error.message);
}

let notificationSubscriptionSequence = 0;

// Realtime conserva el canal por nombre hasta que termina de cerrarlo.
export function subscribeNotificaciones(client: SupabaseClient, onInsert: (n: Notificacion) => void) {
  const topic = `notificaciones-own-${Date.now()}-${++notificationSubscriptionSequence}`;
  let active = true;
  const channel = client.channel(topic)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notificaciones' }, (payload) => {
      if (!active) return;
      const { id, usuario_id, tipo, titulo, cuerpo, ticket_id, leida, creado_en } = payload.new as Notificacion;
      onInsert({ id, usuario_id, tipo, titulo, cuerpo, ticket_id, leida, creado_en });
    })
    .subscribe();

  return () => {
    if (!active) return;
    active = false;
    void client.removeChannel(channel);
  };
}

// push_tokens
export async function registerPushToken(client: SupabaseClient, token:string, plataforma:'web'|'android'|'ios'){
  const {data:{user}}=await client.auth.getUser();
  if(!user) throw new Error('No autenticado');
  const {error}=await (client.from('push_tokens') as any).upsert({usuario_id:user.id, token, plataforma}, {onConflict:'usuario_id,token'});
  if(error) throw new Error(error.message);
}
