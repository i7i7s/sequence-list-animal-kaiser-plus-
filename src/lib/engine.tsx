import { createContext, useContext, type ReactNode } from 'react'
import { ENGINES, type Engine } from '@/data'
import { MAIN_VERSION, type VersionId } from '@/lib/version'

interface EngineCtx {
  version: VersionId
  engine: Engine
}

const EngineContext = createContext<EngineCtx>({ version: MAIN_VERSION, engine: ENGINES[MAIN_VERSION]! })

export function EngineProvider({ version, children }: { version: VersionId; children: ReactNode }) {
  const engine = ENGINES[version] ?? ENGINES[MAIN_VERSION]!
  return <EngineContext.Provider value={{ version, engine }}>{children}</EngineContext.Provider>
}

export function useEngine(): Engine {
  return useContext(EngineContext).engine
}

export function useVersionId(): VersionId {
  return useContext(EngineContext).version
}
