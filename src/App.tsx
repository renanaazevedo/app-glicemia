import { Navigate, Route, Routes } from 'react-router-dom'
import { Autenticado, SoDono } from './componentes/Guardas'
import { Layout } from './componentes/Layout'
import Configuracoes from './paginas/Configuracoes'
import Entrar from './paginas/Entrar'
import Graficos from './paginas/Graficos'
import Historico from './paginas/Historico'
import { RegistrarRota } from './paginas/Registrar'
import Responsaveis from './paginas/Responsaveis'
import Senha from './paginas/Senha'
import { useSessao } from './lib/sessao'

function Inicio() {
  const { papel } = useSessao()
  return <Navigate to={papel === 'dono' ? '/registrar' : '/historico'} replace />
}

export default function App() {
  return (
    <Routes>
      <Route path="/entrar" element={<Entrar />} />
      <Route path="/criar-senha" element={<Senha modo="criar" />} />
      <Route
        element={
          <Autenticado>
            <Layout />
          </Autenticado>
        }
      >
        <Route path="/" element={<Inicio />} />
        <Route path="/registrar" element={<SoDono><RegistrarRota /></SoDono>} />
        <Route path="/registrar/:id" element={<SoDono><RegistrarRota /></SoDono>} />
        <Route path="/historico" element={<Historico />} />
        <Route path="/graficos" element={<Graficos />} />
        <Route path="/responsaveis" element={<SoDono><Responsaveis /></SoDono>} />
        <Route path="/configuracoes" element={<SoDono><Configuracoes /></SoDono>} />
        <Route path="/senha" element={<Senha modo="trocar" />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
