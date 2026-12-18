// Browser storage belongs to one test: the Cost tab keeps answers in it, so a test must not see another's.
import { afterEach } from 'vitest'

afterEach(() => {
  try { window.localStorage.clear() } catch { /* storage blocked in this test: nothing to clear */ }
})
