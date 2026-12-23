/** E17 File & document metadata engine (tenant-scoped private storage). */
export interface DbClient {
  query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>
}

export const ALLOWED_UPLOAD_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'text/csv',
  'text/plain',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
])

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024 // 10 MB

export function validateUploadMetadata(
  organizationId: string,
  objectPath: string,
  mimeType: string,
  sizeBytes: number,
): void {
  if (!objectPath.startsWith(`${organizationId}/`)) {
    throw new Error('Object path must be scoped under organization prefix')
  }
  if (objectPath.includes('\\') || objectPath.split('/').some(segment => !segment || segment === '.' || segment === '..')) {
    throw new Error('Invalid object path')
  }
  if (!ALLOWED_UPLOAD_MIME_TYPES.has(mimeType)) {
    throw new Error(`MIME type ${mimeType} is not permitted`)
  }
  if (!Number.isSafeInteger(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_UPLOAD_BYTES) {
    throw new Error('File size must be between 1 byte and 10 MB')
  }
}

export async function registerStorageObject(
  db: DbClient,
  actorId: string | null | undefined,
  input: {
    organizationId: string
    storeId?: string | null
    bucketId: string
    objectPath: string
    mimeType: string
    sizeBytes: number
    purpose?: 'product_image' | 'invoice_document' | 'receipt_document' | 'purchase_document'
      | 'customer_document' | 'compliance_document' | 'export' | 'other'
    sha256?: string
  },
) {
  if (!actorId) throw new Error('Not authenticated')
  validateUploadMetadata(input.organizationId, input.objectPath, input.mimeType, input.sizeBytes)
  if (input.storeId && !input.objectPath.startsWith(`${input.organizationId}/${input.storeId}/`)) {
    throw new Error('Object path does not match the active branch')
  }
  const { rows } = await db.query<{ result: { file_id: string; status: 'active'; storage_path: string } }>(
    `SELECT public.register_file_object($1,$2,$3,$4,$5,$6,$7,$8,$9) AS result`,
    [
      input.organizationId,
      input.storeId ?? null,
      input.bucketId,
      input.objectPath,
      input.objectPath.split('/').at(-1),
      input.mimeType,
      input.sizeBytes,
      input.purpose ?? 'other',
      input.sha256 ?? null,
    ],
  )
  return rows[0].result
}

export async function softDeleteStorageObject(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  fileId: string,
  reason = 'Archived by authorized user',
) {
  if (!actorId) throw new Error('Not authenticated')
  const { rows } = await db.query<{ result: { file_id: string; status: 'archived'; already_archived: boolean } }>(
    `SELECT public.archive_file_object($1::uuid,$2::uuid,$3::text) AS result`,
    [organizationId, fileId, reason],
  )
  return rows[0].result
}
