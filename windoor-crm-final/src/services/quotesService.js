import { supabase } from '../lib/supabaseClient';
import { wrap } from './serviceUtils';
import { uploadQuotePdf, removeFile } from './storageService';

/**
 * Tabela quotes:
 *   id
 *   opportunity_id
 *   number
 *   value
 *   quote_date
 *   version
 *   status
 *
 * Tabela quote_attachments:
 *   id
 *   quote_id
 *   file_name
 *   file_path
 *   file_size
 *   mime_type
 *   uploaded_by
 *   uploaded_at
 */


/**
 * Lista todos os orçamentos de uma oportunidade,
 * incluindo os anexos relacionados.
 */
export async function listQuotes(opportunityId) {
  return wrap(
    supabase
      .from('quotes')
      .select('*, quote_attachments(*)')
      .eq('opportunity_id', opportunityId)
      .order('version', { ascending: true }),
    'quotesService.listQuotes'
  );
}


/**
 * Cria um novo orçamento/revisão.
 * A versão é calculada automaticamente:
 * v1, v2, v3...
 */
export async function createQuote(
  opportunityId,
  { number, value, status, date }
) {
  try {
    // Busca a última versão existente
    const existing = await wrap(
      supabase
        .from('quotes')
        .select('version')
        .eq('opportunity_id', opportunityId)
        .order('version', { ascending: false })
        .limit(1),
      'quotesService.createQuote:getVersion'
    );

    if (existing.error) {
      console.error(
        'Erro ao buscar versão do orçamento:',
        existing.error
      );

      return existing;
    }

    const nextVersion =
      existing.data && existing.data.length > 0
        ? Number(existing.data[0].version) + 1
        : 1;

    const quoteDate =
      date || new Date().toISOString().slice(0, 10);

    // Cria o orçamento
    const insert = await wrap(
      supabase
        .from('quotes')
        .insert({
          opportunity_id: opportunityId,
          number: number,
          value: Number(value),
          quote_date: quoteDate,
          version: nextVersion,
          status: status,
        })
        .select()
        .single(),
      'quotesService.createQuote'
    );

    if (insert.error) {
      console.error(
        'Erro ao criar orçamento:',
        insert.error
      );

      return insert;
    }

    // Atualiza os campos espelho da oportunidade
    const opportunityUpdate = await wrap(
      supabase
        .from('opportunities')
        .update({
          quote_number: number,
          quote_value: Number(value),
          quote_date: quoteDate,
          updated_at: new Date().toISOString(),
        })
        .eq('id', opportunityId)
        .select()
        .single(),
      'quotesService.createQuote:updateOpportunity'
    );

    if (opportunityUpdate.error) {
      console.error(
        'Orçamento foi criado, mas houve erro ao atualizar a oportunidade:',
        opportunityUpdate.error
      );

      return {
        data: insert.data,
        error: opportunityUpdate.error,
      };
    }

    return {
      data: insert.data,
      error: null,
    };
  } catch (error) {
    console.error(
      'Erro inesperado ao criar orçamento:',
      error
    );

    return {
      data: null,
      error,
    };
  }
}


/**
 * Atualiza apenas o status de um orçamento.
 */
export async function updateQuoteStatus(quoteId, status) {
  return wrap(
    supabase
      .from('quotes')
      .update({
        status: status,
      })
      .eq('id', quoteId)
      .select()
      .single(),
    'quotesService.updateQuoteStatus'
  );
}


/**
 * Faz upload de um PDF no Supabase Storage
 * e grava os metadados em quote_attachments.
 */
export async function attachPdfToQuote(
  file,
  {
    opportunityId,
    quoteId,
    uploadedBy,
  }
) {
  try {
    // Primeiro sobe o arquivo no Storage
    const uploadRes = await uploadQuotePdf(
      file,
      {
        opportunityId,
        quoteId,
      }
    );

    if (uploadRes.error) {
      console.error(
        'Erro no upload do PDF:',
        uploadRes.error
      );

      return uploadRes;
    }

    // Depois grava os metadados no banco
    const attachment = await wrap(
      supabase
        .from('quote_attachments')
        .insert({
          quote_id: quoteId,
          file_name: uploadRes.data.file_name,
          file_path: uploadRes.data.file_path,
          file_size: uploadRes.data.file_size,
          mime_type:
            uploadRes.data.mime_type ||
            'application/pdf',
          uploaded_by: uploadedBy,
        })
        .select()
        .single(),
      'quotesService.attachPdfToQuote'
    );

    if (attachment.error) {
      console.error(
        'PDF foi enviado, mas houve erro ao gravar os metadados:',
        attachment.error
      );

      // tenta remover o arquivo do Storage
      // para não deixar arquivo órfão
      try {
        await removeFile(
          uploadRes.data.file_path
        );
      } catch (cleanupError) {
        console.error(
          'Erro ao remover arquivo órfão:',
          cleanupError
        );
      }

      return attachment;
    }

    return attachment;
  } catch (error) {
    console.error(
      'Erro inesperado ao anexar PDF:',
      error
    );

    return {
      data: null,
      error,
    };
  }
}


/**
 * Remove um anexo:
 * 1. remove do Storage
 * 2. remove do banco
 */
export async function removeAttachment(attachment) {
  try {
    const storageRes = await removeFile(
      attachment.file_path
    );

    if (storageRes.error) {
      console.error(
        'Erro ao remover arquivo do Storage:',
        storageRes.error
      );

      return storageRes;
    }

    const databaseRes = await wrap(
      supabase
        .from('quote_attachments')
        .delete()
        .eq('id', attachment.id),
      'quotesService.removeAttachment'
    );

    if (databaseRes.error) {
      console.error(
        'Arquivo foi removido do Storage, mas houve erro ao remover do banco:',
        databaseRes.error
      );
    }

    return databaseRes;
  } catch (error) {
    console.error(
      'Erro inesperado ao remover anexo:',
      error
    );

    return {
      data: null,
      error,
    };
  }
}