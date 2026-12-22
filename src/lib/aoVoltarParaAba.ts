import { useEffect, useRef } from 'react'

// Chama a função sempre que a aba do navegador volta a ficar visível.
export function useAoVoltarParaAba(aoVoltar: () => void) {
  const ref = useRef(aoVoltar)
  useEffect(() => { ref.current = aoVoltar })
  useEffect(() => {
    function tratar() {
      if (document.visibilityState === 'visible') ref.current()
    }
    document.addEventListener('visibilitychange', tratar)
    return () => document.removeEventListener('visibilitychange', tratar)
  }, [])
}
