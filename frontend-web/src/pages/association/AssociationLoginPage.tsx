
import { useState, type FormEvent } from 'react'
import { useAuth } from '@/hooks/useAuth'

interface AssociationLoginPageProps {
  onGoRegister: () => void
  onLogin: () => void
}

export function AssociationLoginPage({
  onGoRegister,
  onLogin,
}: AssociationLoginPageProps) {
  const { login } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      await login('association', email.trim(), password)
      onLogin()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Connexion impossible. Vérifiez vos identifiants.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-stone-900">
          Connexion Association
        </h2>
        <p className="mt-1 text-sm text-stone-500">
          Accédez à l'espace de gestion de votre club.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1 block text-sm font-bold text-stone-700">
            Adresse Email
          </label>
          <input
            required
            type="email"
            autoComplete="email"
            placeholder="contact@club.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-xl border border-stone-300 px-3 py-2.5 outline-none focus:border-[#A84F32]"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-bold text-stone-700">
            Mot de passe
          </label>
          <input
            required
            type="password"
            autoComplete="current-password"
            placeholder="Votre mot de passe"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-xl border border-stone-300 px-3 py-2.5 outline-none focus:border-[#A84F32]"
          />
        </div>

        {error && (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-[#A84F32] py-3 font-bold text-white transition-colors hover:bg-[#8E4128] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? 'Connexion en cours...' : 'Se connecter'}
        </button>
      </form>

      <p className="text-center text-sm text-stone-600">
        Pas encore de compte ?{' '}
        <button
          type="button"
          onClick={onGoRegister}
          className="font-bold text-[#A84F32] hover:underline"
        >
          Créer un compte
        </button>
      </p>
    </div>
  )
}
