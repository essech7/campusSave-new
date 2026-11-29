
import { useState, type FormEvent } from 'react'
import { registerAssociation } from '@/services/registrationService'
import type { AssociationRegistrationForm } from '@/types/association'

interface AssociationRegisterPageProps {
  onGoLogin: () => void
}

const initialForm: AssociationRegistrationForm = {
  clubName: '',
  responsibleFullName: '',
  university: '',
  email: '',
  phone: '',
  password: '',
  confirmPassword: '',
}

export function AssociationRegisterPage({
  onGoLogin,
}: AssociationRegisterPageProps) {
  const [formData, setFormData] =
    useState<AssociationRegistrationForm>(initialForm)

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const updateField = (
    field: keyof AssociationRegistrationForm,
    value: string
  ) => {
    setFormData((previous) => ({
      ...previous,
      [field]: value,
    }))
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError('')

    if (formData.password.length < 6) {
      setError('Le mot de passe doit contenir au moins 6 caractères.')
      return
    }

    if (formData.password !== formData.confirmPassword) {
      setError('Les deux mots de passe ne correspondent pas.')
      return
    }

    setLoading(true)

    try {
      await registerAssociation(formData)
      setFormData(initialForm)
      onGoLogin()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "L'inscription a échoué. Veuillez réessayer."
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="mb-3 inline-block rounded-full bg-[#4C6749]/10 px-3 py-1 text-xs font-bold text-[#4C6749]">
          Nouveau compte club
        </span>

        <h2 className="text-2xl font-extrabold text-stone-900">
          Inscription Association
        </h2>

        <p className="mt-1 text-sm text-stone-500">
          Rejoignez CampusSave pour équiper votre club.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1 block text-sm font-bold text-stone-700">
            Nom du Club / Association
          </label>
          <input
            required
            type="text"
            minLength={2}
            maxLength={100}
            value={formData.clubName}
            onChange={(e) => updateField('clubName', e.target.value)}
            placeholder="Ex : Club Informatique ESSECT"
            className="w-full rounded-xl border border-stone-300 px-3 py-2.5 outline-none focus:border-[#A84F32]"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-bold text-stone-700">
            Nom et prénom du responsable
          </label>
          <input
            required
            type="text"
            minLength={2}
            maxLength={80}
            value={formData.responsibleFullName}
            onChange={(e) =>
              updateField('responsibleFullName', e.target.value)
            }
            placeholder="Nom complet du responsable"
            className="w-full rounded-xl border border-stone-300 px-3 py-2.5 outline-none focus:border-[#A84F32]"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-bold text-stone-700">
            Université / Établissement
          </label>
          <input
            required
            type="text"
            minLength={2}
            maxLength={100}
            value={formData.university}
            onChange={(e) => updateField('university', e.target.value)}
            placeholder="Ex : ESSECT"
            className="w-full rounded-xl border border-stone-300 px-3 py-2.5 outline-none focus:border-[#A84F32]"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-bold text-stone-700">
            Adresse Email
          </label>
          <input
            required
            type="email"
            autoComplete="email"
            value={formData.email}
            onChange={(e) => updateField('email', e.target.value)}
            placeholder="contact@club.com"
            className="w-full rounded-xl border border-stone-300 px-3 py-2.5 outline-none focus:border-[#A84F32]"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-bold text-stone-700">
            Téléphone (facultatif)
          </label>
          <input
            type="tel"
            value={formData.phone}
            onChange={(e) => updateField('phone', e.target.value)}
            placeholder="+216 ..."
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
            minLength={6}
            autoComplete="new-password"
            value={formData.password}
            onChange={(e) => updateField('password', e.target.value)}
            placeholder="Au moins 6 caractères"
            className="w-full rounded-xl border border-stone-300 px-3 py-2.5 outline-none focus:border-[#A84F32]"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-bold text-stone-700">
            Confirmer le mot de passe
          </label>
          <input
            required
            type="password"
            minLength={6}
            autoComplete="new-password"
            value={formData.confirmPassword}
            onChange={(e) => updateField('confirmPassword', e.target.value)}
            placeholder="Retapez votre mot de passe"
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
          {loading ? 'Création du compte...' : 'Créer mon compte association'}
        </button>
      </form>

      <p className="text-center text-sm text-stone-600">
        Déjà un compte ?{' '}
        <button
          type="button"
          onClick={onGoLogin}
          className="font-bold text-[#A84F32] hover:underline"
        >
          Se connecter
        </button>
      </p>
    </div>
  )
}
