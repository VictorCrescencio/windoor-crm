/**
 * A UI do Windoor CRM foi construída em cima de um objeto "opp" com um
 * formato específico (client.name, work.type, quotes[], timeline[], sale,
 * loss, responsibleId, nextContactDate, etc — tudo em camelCase e
 * aninhado). Para não precisar reescrever todos os componentes visuais,
 * mapeamos aqui as linhas retornadas pelo Supabase (snake_case, tabelas
 * separadas) para esse mesmo formato.
 *
 * Ajuste os nomes de coluna abaixo se o seu schema real usar nomes
 * diferentes dos assumidos nos outros services.
 */

 export function mapOpportunityRow(row) {
  if (!row) return null;

  const client = row.clients || {};

  const work = Array.isArray(row.works)
    ? row.works[0]
    : row.works || {};

  const sale = Array.isArray(row.sales)
    ? row.sales[0]
    : row.sales || null;

  const loss = Array.isArray(row.losses)
    ? row.losses[0]
    : row.losses || null;

  return {
    id: row.id,

    client: {
      id: client.id,
      name: client.name || '',
      phone: client.phone || '',
      whatsapp: client.whatsapp || '',
      email: client.email || '',
      city: client.city || '',
      state: client.state || '',
      type: client.type || '',
    },

    source: row.source || '',

    work: {
      id: work?.id,
      name: work?.name || '',
      address: work?.address || '',
      city: work?.city || client.city || '',
      type: work?.type || '',
      hasProject: !!work?.has_project,

      // banco: expected_date
      // React: date
      date: work?.expected_date || '',

      notes: work?.notes || '',
    },

    responsibleId: row.responsible_id,
    partnerId: row.partner_id || null,

    entryDate: row.entry_date,

    product: row.product || '',

    estimatedValue: Number(
      row.estimated_value || 0
    ),

    quoteNumber: row.quote_number || '',

    quoteValue: Number(
      row.quote_value || 0
    ),

    quoteDate: row.quote_date || '',

    expectedCloseDate:
      row.expected_close_date || '',

    probability:
      row.probability ?? 0,

    temperature:
      row.temperature || 'Morno',

    lastContact:
      row.last_contact || '',

    nextAction:
      row.next_action || '',

    nextContactDate:
      row.next_contact_date || '',

    notes:
      row.notes || '',

    stage:
      row.stage,

    quotes: (row.quotes || [])
      .map((q) => ({
        id: q.id,

        number:
          q.number,

        value:
          Number(q.value || 0),

        // banco: quote_date
        // React: date
        date:
          q.quote_date || '',

        version:
          q.version,

        status:
          q.status,

        attachments:
          (q.quote_attachments || []).map(
            (a) => ({
              id: a.id,

              name:
                a.file_name,

              size:
                a.file_size,

              path:
                a.file_path,

              mimeType:
                a.mime_type,

              // banco: uploaded_at
              uploadedAt:
                a.uploaded_at,
            })
          ),
      }))
      .sort(
        (a, b) =>
          Number(a.version || 0) -
          Number(b.version || 0)
      ),

    timeline: (row.timeline || [])
      .map((t) => ({
        id:
          t.id,

        // banco: event_date
        // React: date
        date:
          t.event_date,

        userId:
          t.user_id,

        type:
          t.type,

        text:
          t.text,
      }))
      .sort(
        (a, b) =>
          new Date(a.date || 0) -
          new Date(b.date || 0)
      ),

    sale: sale
      ? {
          value:
            Number(sale.value || 0),

          // AQUI ESTAVA O ERRO DO DASHBOARD
          // banco: sale_date
          // React: date
          date:
            sale.sale_date,

          paymentTerms:
            sale.payment_terms || '',

          notes:
            sale.notes || '',
        }
      : null,

    loss: loss
      ? {
          reason:
            loss.reason,

          competitor:
            loss.competitor,

          value:
            Number(loss.value || 0),

          notes:
            loss.notes || '',
        }
      : null,

    deleted:
      !!row.deleted,

    deletedAt:
      row.deleted_at,

    deletedById:
      row.deleted_by_id,

    createdAt:
      row.created_at,

    updatedAt:
      row.updated_at,
  };
}
export function mapPartnerRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name || '',
    company: row.company || '',
    type: row.type || '',
    phone: row.phone || '',
    whatsapp: row.whatsapp || '',
    email: row.email || '',
    city: row.city || '',
    potential: row.potential || 'Médio',
    ownerId: row.owner_id,
    lastContact: row.last_contact || '',
    nextContact: row.next_contact || '',
    deleted: !!row.deleted,
    deletedAt: row.deleted_at,
    deletedById: row.deleted_by_id,
  };
}

export function mapProfileRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name || '',
    email: row.email || '',
    role: row.role,
    meta: Number(row.meta || 0),
    active: row.active !== false,
    permissions: row.permissions || [],
  };
}
