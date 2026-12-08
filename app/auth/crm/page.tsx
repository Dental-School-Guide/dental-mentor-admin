'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'

/**
 * Landing page for "Dental Guru Admin" in the mentorship dashboard.
 * The dashboard opens /auth/crm#ticket=... ; the pass is in the # part so it
 * never reaches server logs, and it's removed from the address bar right away.
 */
export default function CrmSignInPage() {
  const [error, setError] = useState<string | null>(null)
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    const ticket = new URLSearchParams(window.location.hash.slice(1)).get('ticket')
    window.history.replaceState(null, '', window.location.pathname)

    const fail = (message: string) => queueMicrotask(() => setError(message))
    if (!ticket) {
      fail('This sign-in link is missing its pass. Go back to the dashboard and try again.')
      return
    }

    fetch('/auth/crm/handoff', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ticket }),
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(data?.error || 'Could not sign you in.')
        window.location.replace('/dashboard')
      })
      .catch((e: Error) => fail(e.message))
  }, [])

  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="max-w-sm space-y-3 text-center">
        {error ? (
          <>
            <p className="text-sm">{error}</p>
            <Link href="/login" className="text-sm underline">
              Sign in with email instead
            </Link>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Signing you in…</p>
        )}
      </div>
    </div>
  )
}
