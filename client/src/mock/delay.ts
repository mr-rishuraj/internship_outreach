// PLACEHOLDER. Simulates network latency so loading states are visible while building the UI.
// Removed with the rest of the mock folder in Stage 2.
export function delay(ms = 350): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
