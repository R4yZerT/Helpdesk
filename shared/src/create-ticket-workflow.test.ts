import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createTicketWithAttachments } from './app/data/create-ticket.js';
import type { CreateTicketInput } from './tickets.js';

const mocks = vi.hoisted(() => ({ createTicket: vi.fn() }));
vi.mock('./tickets.js', () => ({ createTicket: mocks.createTicket }));

const form: CreateTicketInput = {
  asunto: 'Equipo sin conexión', descripcion: 'El equipo no tiene conexión',
  categoriaId: 1, mesaId: 1, prioridad: 'media',
};

function createClient() {
  const upload = vi.fn().mockResolvedValue({ error: null });
  const insert = vi.fn().mockResolvedValue({ error: null });
  const client = {
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user' } } }) },
    storage: { from: vi.fn(() => ({ upload })) },
    from: vi.fn(() => ({ insert })),
  } as unknown as SupabaseClient;
  return { client, upload, insert };
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.createTicket.mockResolvedValue({ id: 'ticket', numero: 42 });
});

describe('creación de tickets con adjuntos', () => {
  it('confirma la creación antes de subir archivos y conserva los fallos parciales', async () => {
    const { client, upload, insert } = createClient();
    upload.mockResolvedValueOnce({ error: new Error('Storage') });
    const onCreated = vi.fn();
    const onAttachmentError = vi.fn();
    const file = new Blob(['contenido']);
    const result = await createTicketWithAttachments(client, form, {
      idempotencyKey: 'key', sugerencia: null, onCreated, onAttachmentError,
      attachments: ['a.pdf', 'b.pdf'].map(name => ({ name, file, size: file.size, type: 'application/pdf' })),
    });
    expect(result.ticket.numero).toBe(42);
    expect(result.failed).toEqual(['a.pdf']);
    expect(onCreated).toHaveBeenCalledOnce();
    expect(onAttachmentError).toHaveBeenCalledOnce();
    expect(insert).toHaveBeenCalledOnce();
    expect(mocks.createTicket).toHaveBeenCalledWith(client, form, { idempotencyKey: 'key', sugerencia: null });
  });

  it('no sube archivos si falla la creación', async () => {
    const { client, upload } = createClient();
    mocks.createTicket.mockRejectedValueOnce(new Error('fallo'));
    const onCreated = vi.fn();
    await expect(createTicketWithAttachments(client, form, {
      idempotencyKey: 'key', sugerencia: null, attachments: [], onCreated, onAttachmentError: vi.fn(),
    })).rejects.toThrow('fallo');
    expect(onCreated).not.toHaveBeenCalled();
    expect(upload).not.toHaveBeenCalled();
  });
});
