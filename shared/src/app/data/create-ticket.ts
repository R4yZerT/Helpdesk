import type { SupabaseClient } from '@supabase/supabase-js';
import type { PrediccionCategoria } from '../../ia.js';
import { createTicket,type CreateTicketInput } from '../../tickets.js';
import type { BlobDocument } from '../services.js';

export async function createTicketWithAttachments(
  supabase: SupabaseClient,
  form: CreateTicketInput,
  options: {
    idempotencyKey: string;
    sugerencia: PrediccionCategoria | null;
    attachments: BlobDocument[];
    onCreated: () => void;
    onAttachmentError: (error: unknown, name: string) => void;
  },
) {
  const { data: { user } } = await supabase.auth.getUser();
  const ticket = await createTicket(supabase, form, {
    idempotencyKey: options.idempotencyKey,
    sugerencia: options.sugerencia,
  });
  options.onCreated();
  const failed: string[] = [];
  for (const attachment of options.attachments) {
    try {
      const path = `${ticket.id}/${Date.now()}-${attachment.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const { error: uploadError } = await supabase.storage.from('ticket-adjuntos')
        .upload(path, attachment.file, { contentType: attachment.type, upsert: false });
      if (uploadError) throw uploadError;
      const { error: insertError } = await supabase.from('ticket_adjuntos').insert({
        ticket_id: ticket.id,
        storage_path: path,
        nombre_original: attachment.name,
        mime: attachment.type,
        tamano_bytes: attachment.size,
        subido_por: user?.id ?? null,
      });
      if (insertError) throw insertError;
    } catch (error) {
      options.onAttachmentError(error, attachment.name);
      failed.push(attachment.name);
    }
  }
  return { ticket, failed };
}
