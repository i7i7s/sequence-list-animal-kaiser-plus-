import * as v3 from '@/data/v3'
import * as v4 from '@/data/sequences'
import { createGoalEngine, type GoalEngine } from '@/lib/goal'
import { createPredictor, type PredictorEngine } from '@/lib/predictor'
import type { VersionId } from '@/lib/version'
import type { SequenceData } from '@/types/sequence'

export type Engine = PredictorEngine & GoalEngine

export function createEngine(data: SequenceData): Engine {
  const predictor = createPredictor(data)
  const goal = createGoalEngine(predictor)
  return { ...predictor, ...goal }
}

export const ENGINES: Readonly<Partial<Record<VersionId, Engine>>> = {
  v3: createEngine(v3),
  v4: createEngine(v4),
}
