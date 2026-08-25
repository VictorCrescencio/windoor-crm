import { supabase } from '../lib/supabaseClient';
import { wrap } from './serviceUtils';

const BUCKET = 'orcamentos';
const MAX_BYTES = 4 * 1024 * 1024; // 4MB, igual ao limite atual da UI
const SIGNED_URL_TTL_SECONDS = 60 * 10; // 10 minutos

/**
 * Faz upload de um PDF para o bucket privado e retorna o path salvo.
 * Não gera nem armazena Base64/DataURL em nenhum momento.
 */
export async function uploadQuotePdf(file, { opportunityId, quoteId }) {
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  if (!isPdf) return { data: null, error: `"${file.name}" não é um arquivo PDF.` };
  if (file.size > MAX_BYTES) return { data: null, error: `"${file.name}" excede o limite de 4MB.` };

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const path = `quotes/${opportunityId}/${quoteId}/${Date.now()}_${safeName}`;

  const uploadResult = await wrap(
    supabase.storage.from(BUCKET).upload(path, file, {
      contentType: file.type || 'application/pdf',
      upsert: false,
    }),
    'storageService.uploadQuotePdf'
  );
  if (uploadResult.error) return uploadResult;

  return {
    data: {
      file_name: file.name,
      file_path: path,
      file_size: file.size,
      mime_type: file.type || 'application/pdf',
    },
    error: null,
  };
}

/** Gera uma URL assinada temporária para abrir/baixar um PDF privado. */
export async function getSignedUrl(filePath) {
  return wrap(
    supabase.storage.from(BUCKET).createSignedUrl(filePath, SIGNED_URL_TTL_SECONDS),
    'storageService.getSignedUrl'
  );
}

/** Remove o arquivo físico do bucket (chamar junto com o delete da linha em quote_attachments). */
export async function removeFile(filePath) {
  return wrap(
    supabase.storage.from(BUCKET).remove([filePath]),
    'storageService.removeFile'
  );
}
