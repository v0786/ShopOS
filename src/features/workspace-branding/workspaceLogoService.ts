import { supabase } from '../../lib/supabase'

const BUCKET = 'workspace-logos'
const MAX_LOGO_BYTES = 2 * 1024 * 1024
const extensionByType: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
}

export const workspaceLogoService = {
  async upload(organizationId: string, file: File): Promise<{ path: string; signedUrl: string }> {
    const extension = extensionByType[file.type]
    if (!extension) throw new Error('Choose a PNG, JPEG, or WebP image.')
    if (file.size <= 0 || file.size > MAX_LOGO_BYTES) throw new Error('Logo must be smaller than 2 MB.')

    const path = `${organizationId}/${crypto.randomUUID()}.${extension}`
    const { data: uploaded, error: uploadError } = await supabase.storage.from(BUCKET).upload(path, file, {
      contentType: file.type,
      upsert: false,
    })
    if (uploadError) throw uploadError

    const { error: profileError } = await supabase.rpc('complete_workspace_logo_prompt', {
      p_organization_id: organizationId,
      p_logo_path: uploaded.path,
    })
    if (profileError) {
      await supabase.storage.from(BUCKET).remove([uploaded.path]).catch(() => undefined)
      throw profileError
    }

    const { data: signed, error: signedError } = await supabase.storage.from(BUCKET).createSignedUrl(uploaded.path, 3600)
    if (signedError) throw signedError
    return { path: uploaded.path, signedUrl: signed.signedUrl }
  },

  async skip(organizationId: string): Promise<void> {
    const { error } = await supabase.rpc('complete_workspace_logo_prompt', {
      p_organization_id: organizationId,
      p_logo_path: null,
    })
    if (error) throw error
  },

  async createSignedUrl(path: string): Promise<string> {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600)
    if (error) throw error
    return data.signedUrl
  },
}
