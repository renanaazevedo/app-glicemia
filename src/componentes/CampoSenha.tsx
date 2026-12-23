import { useId, useState } from 'react'

interface Props {
  rotulo: string
  valor: string
  aoMudar(valor: string): void
  autoComplete: 'current-password' | 'new-password'
  required?: boolean
  dica?: string
}

/** Campo de senha com botão para mostrar ou ocultar o que foi digitado. */
export function CampoSenha({ rotulo, valor, aoMudar, autoComplete, required, dica }: Props) {
  const id = useId()
  const [visivel, setVisivel] = useState(false)
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-base">
        {rotulo}
      </label>
      <div className="flex">
        <input
          id={id}
          type={visivel ? 'text' : 'password'}
          required={required}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-describedby={dica ? `${id}-dica` : undefined}
          value={valor}
          onChange={(e) => aoMudar(e.target.value)}
          className="min-h-11 w-full min-w-0 rounded-l-lg border border-slate-400 px-3 text-base"
        />
        <button
          type="button"
          aria-label={visivel ? 'Ocultar senha' : 'Mostrar senha'}
          aria-controls={id}
          onClick={() => setVisivel((v) => !v)}
          className="min-h-11 min-w-11 shrink-0 rounded-r-lg border border-l-0 border-slate-400 px-3 text-base text-sky-800"
        >
          {visivel ? 'Ocultar' : 'Mostrar'}
        </button>
      </div>
      {dica && (
        <span id={`${id}-dica`} className="text-sm text-slate-600">
          {dica}
        </span>
      )}
    </div>
  )
}
