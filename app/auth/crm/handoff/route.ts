import { NextResponse } from 'next/server'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { isAuthorizedAdmin } from '@/lib/auth/check-admin'
import { crmSecret, verifyCrmAdminTicket } from '@/lib/crm/token'

/**
 * POST /auth/crm/handoff  { ticket }
 * Signs a CRM admin in to this site using the one-time pass from the dashboard.
 * Only emails on this site's own admin list can get in.
 */
export async function POST(request: Request) {
  if (!crmSecret()) return NextResponse.json({ error: 'Dashboard sign-in is not set up' }, { status: 404 })

  const body = await request.json().catch(() => ({}))
  const claims = verifyCrmAdminTicket(body?.ticket)
  if (!claims) {
    return NextResponse.json({ error: 'This sign-in link has expired. Go back to the dashboard and try again.' }, { status: 401 })
  }
  const email = claims.email.toLowerCase()
  if (!isAuthorizedAdmin(email)) {
    return NextResponse.json({ error: `${email} is not allowed to use Dental Guru Admin.` }, { status: 403 })
  }

  const admin = createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { data, error } = await admin.auth.admin.generateLink({ type: 'magiclink', email })
  const tokenHash = data?.properties?.hashed_token
  if (error || !tokenHash) {
    console.error('[CRM sign-in] generateLink failed:', error?.message)
    return NextResponse.json({ error: 'Could not sign you in. Please try again.' }, { status: 500 })
  }

  // Exchange it here so the session cookies are set by this site
  const supabase = await createClient()
  const { error: verifyError } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'email' })
  if (verifyError) {
    console.error('[CRM sign-in] verifyOtp failed:', verifyError.message)
    return NextResponse.json({ error: 'Could not sign you in. Please try again.' }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}
