import { createContext, useContext, type ReactNode } from 'react'
import { ENGINES, type Engine } from '@/data'
import { MAIN_VERSION, type VersionId } from '@/lib/version'

const EngineContext = createContext<Engine>(ENGINES[MAIN_VERSION]!)

export function EngineProvider({ version, children }: { version: VersionId; children: ReactNode }) {
  const engine = ENGINES[version] ?? ENGINES[MAIN_VERSION]!
  return <EngineContext.Provider value={engine}>{children}</EngineContext.Provider>
}

export function useEngine(): Engine {
  return useContext(EngineContext)
}
