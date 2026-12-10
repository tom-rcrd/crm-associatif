import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { Button } from '../components/ui/button'
import { AuthLayout } from '../components/auth-layout'
import { PasswordField } from '../components/password-field'
import { Band } from '../components/editorial'
import { isPasswordValid } from '../lib/password'

export default function ResetPassword({ onComplete }: { onComplete?: () => void }) {
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setMessage('')

    if (!isPasswordValid(password)) {
      setError('Le mot de passe ne respecte pas tous les critères de sécurité.')
      return
    }

    if (password !== confirmPassword) {
      setError('Les mots de passe ne correspondent pas.')
      return
    }

    setLoading(true)

    const { error: updateError } = await supabase.auth.updateUser({ password })

    if (updateError) {
      setError('Erreur : ' + updateError.message)
      setLoading(false)
    } else {
      setMessage('Mot de passe changé. Redirection vers la connexion…')
      setTimeout(() => {
        if (onComplete) {
          onComplete()
        } else {
          window.location.href = '/login'
        }
      }, 2000)
    }
  }

  return (
    <AuthLayout>
      <div>
        <h1 className="text-3xl font-medium tracking-tight">
          Nouveau mot de passe
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">Choisissez un mot de passe sécurisé.</p>
      </div>

      <form onSubmit={handleReset} className="mt-8 space-y-5">
        <PasswordField label="Nouveau mot de passe" value={password} onChange={setPassword} mode="create" />
        <PasswordField
          id="confirmPassword"
          label="Confirmer le mot de passe"
          value={confirmPassword}
          onChange={setConfirmPassword}
          mode="login"
          autoComplete="new-password"
        />

        {error && <Band tone="signal">{error}</Band>}
        {message && <Band tone="mint">{message}</Band>}

        <Button type="submit" className="h-11 w-full text-base font-normal" disabled={loading}>
          {loading ? 'Chargement…' : 'Changer le mot de passe'}
        </Button>
      </form>
    </AuthLayout>
  )
}
