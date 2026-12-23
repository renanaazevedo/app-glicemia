import { NavLink, Outlet } from 'react-router-dom'
import { useSessao } from '../lib/sessao'

const ITENS = [
  { para: '/registrar', texto: 'Registrar', icone: '✚', soDono: true },
  { para: '/historico', texto: 'Histórico', icone: '☰', soDono: false },
  { para: '/graficos', texto: 'Gráficos', icone: '📈', soDono: false },
  { para: '/responsaveis', texto: 'Responsáveis', icone: '👥', soDono: true },
  { para: '/configuracoes', texto: 'Ajustes', icone: '⚙', soDono: true },
]

export function Layout() {
  const { papel, sair } = useSessao()
  const itens = ITENS.filter((i) => papel === 'dono' || !i.soDono)
  const classe = ({ isActive }: { isActive: boolean }) =>
    `flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center px-0 text-[10px] tracking-tight leading-tight md:flex-none md:flex-row md:gap-2 md:px-3 md:text-base ${
      isActive ? 'font-semibold text-sky-700' : 'text-slate-700'
    }`

  return (
    <div className="min-h-screen pb-16 md:pb-0">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-4">
        <nav aria-label="Principal" className="hidden md:flex">
          {itens.map((i) => (
            <NavLink key={i.para} to={i.para} className={classe}>
              {i.texto}
            </NavLink>
          ))}
        </nav>
        <span className="font-semibold md:hidden">Glicemia</span>
        <div className="flex items-center">
          <NavLink
            to="/senha"
            className={({ isActive }) =>
              `inline-flex min-h-11 min-w-11 items-center px-3 text-base ${isActive ? 'font-semibold text-sky-700' : 'text-slate-700'}`
            }
          >
            Senha
          </NavLink>
          <button type="button" onClick={() => void sair()} className="min-h-11 min-w-11 px-3 text-base text-slate-700">
            Sair
          </button>
        </div>
      </header>
      <div className="mx-auto max-w-3xl px-4 py-4">
        <Outlet />
      </div>
      <nav
        aria-label="Principal (celular)"
        className="fixed inset-x-0 bottom-0 z-10 flex border-t border-slate-200 bg-white md:hidden"
      >
        {itens.map((i) => (
          <NavLink key={i.para} to={i.para} className={classe}>
            <span aria-hidden="true">{i.icone}</span>
            <span className="max-w-full truncate">{i.texto}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
