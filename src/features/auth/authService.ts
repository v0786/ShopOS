import { supabase } from '../../lib/supabase'

export interface SignUpParams {
  email: string
  password: string
  fullName: string
  phone?: string
}

function buildEmailVerificationRedirect(): string {
  const emailRedirectTo = new URL('/', window.location.origin)
  emailRedirectTo.searchParams.set('email_verified', '1')
  return emailRedirectTo.toString()
}

export const authService = {
  async signInWithOAuth(provider: 'google' | 'facebook', redirectTo = window.location.origin) {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo },
    })
    if (error) throw error
    return data
  },

  async signUp({ email, password, fullName, phone }: SignUpParams) {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: buildEmailVerificationRedirect(),
        data: {
          full_name: fullName,
          phone,
        },
      },
    })
    if (error) throw error

    return data
  },

  async resendEmailVerification(email: string) {
    const normalizedEmail = email.trim()
    if (!normalizedEmail) {
      throw new Error('Enter the email address you used to create the account.')
    }
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: normalizedEmail,
      options: { emailRedirectTo: buildEmailVerificationRedirect() },
    })
    if (error) throw error
  },

  async ensureProfile(userId: string, fullName: string, phone?: string) {
    const { error } = await supabase.from('profiles').upsert({
      id: userId,
      full_name: fullName.trim(),
      phone: phone?.trim() || null,
    })
    if (error) throw error
  },

  async signIn(email: string, password: string) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })
    if (error) throw error
    return data
  },

  async resetPassword(email: string, redirectTo = `${window.location.origin}/`) {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo })
    if (error) throw error
  },

  async updatePassword(password: string) {
    const { data, error } = await supabase.auth.updateUser({ password })
    if (error) throw error
    return data
  },

  async signOut() {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
  },

  async getSession() {
    const { data, error } = await supabase.auth.getSession()
    if (error) throw error
    return data.session
  },

  async getCurrentUser() {
    const { data, error } = await supabase.auth.getUser()
    if (error) throw error
    return data.user
  },

  onAuthStateChange(callback: (event: string, session: any) => void) {
    const { data } = supabase.auth.onAuthStateChange(callback)
    return data.subscription
  },
}
