import { Navigate, Route, Routes } from 'react-router-dom'
import { Autenticado, SoDono } from './componentes/Guardas'
import { Layout } from './componentes/Layout'
import Entrar from './paginas/Entrar'
import Graficos from './paginas/Graficos'
import Historico from './paginas/Historico'
import Registrar from './paginas/Registrar'
import { useSessao } from './lib/sessao'

function Pagina({ titulo }: { titulo: string }) {
  return <h1 className="text-2xl font-semibold">{titulo}</h1>
}

function Inicio() {
  const { papel } = useSessao()
  return <Navigate to={papel === 'dono' ? '/registrar' : '/historico'} replace />
}

export default function App() {
  return (
    <Routes>
      <Route path="/entrar" element={<Entrar />} />
      <Route
        element={
          <Autenticado>
            <Layout />
          </Autenticado>
        }
      >
        <Route path="/" element={<Inicio />} />
        <Route path="/registrar" element={<SoDono><Registrar /></SoDono>} />
        <Route path="/registrar/:id" element={<SoDono><Registrar /></SoDono>} />
        <Route path="/historico" element={<Historico />} />
        <Route path="/graficos" element={<Graficos />} />
        <Route path="/responsaveis" element={<SoDono><Pagina titulo="Responsáveis" /></SoDono>} />
        <Route path="/configuracoes" element={<SoDono><Pagina titulo="Ajustes" /></SoDono>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
