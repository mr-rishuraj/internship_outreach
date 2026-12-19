import { createYcAtsAdapter } from './adapters/ats.adapter.js'
import { createHnHiringAdapter } from './adapters/hnHiring.adapter.js'
import type { AdapterId, JobAdapter } from './types.js'

export function createAtsAdapterOrDefault(): Record<AdapterId, JobAdapter> {
  return {
    'yc-ats': createYcAtsAdapter(),
    'hn-hiring': createHnHiringAdapter(),
  }
}
