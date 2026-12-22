import { useSessao } from '../lib/sessao'

export default function SemAcesso() {
  const { sair } = useSessao()
  return (
    <main className="mx-auto max-w-3xl px-4 py-10 text-center">
      <p className="mb-6 text-base">Este e-mail não tem acesso. Peça um convite à pessoa dona da conta.</p>
      <button type="button" onClick={() => void sair()} className="min-h-11 rounded-lg bg-sky-700 px-6 text-base text-white">
        Sair
      </button>
    </main>
  )
}
