import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'

export default function Entrar() {
  const [email, setEmail] = useState('')
  const [estado, setEstado] = useState<'ocioso' | 'enviando' | 'enviado' | 'erro'>('ocioso')

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setEstado('enviando')
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false, emailRedirectTo: window.location.origin },
    })
    setEstado(error ? 'erro' : 'enviado')
  }

  return (
    <main className="mx-auto max-w-sm px-4 py-10">
      <h1 className="mb-6 text-2xl font-semibold">Entrar</h1>
      <form onSubmit={enviar} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1 text-base">
          E-mail
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="min-h-11 w-full rounded-lg border border-slate-400 px-3 text-base"
          />
        </label>
        <button
          type="submit"
          disabled={estado === 'enviando'}
          className="min-h-11 rounded-lg bg-sky-700 px-4 text-base text-white disabled:opacity-60"
        >
          Enviar link de acesso
        </button>
      </form>
      {estado === 'enviado' && <p role="status" className="mt-4">Enviamos um link de acesso para o seu e-mail.</p>}
      {estado === 'erro' && (
        <p role="alert" className="mt-4 text-red-700">
          Não foi possível enviar o link. Confira o e-mail ou peça um convite.
        </p>
      )}
    </main>
  )
}
