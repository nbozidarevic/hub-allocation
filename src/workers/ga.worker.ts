import { createGaWorkerHandler } from './gaWorkerHandler.ts'
import type { GaRequest } from './protocol.ts'

// Worker entrypoint: wire the handler to the global message ports.
const handle = createGaWorkerHandler((message) => self.postMessage(message))

self.onmessage = (event: MessageEvent<GaRequest>): void => {
  handle(event.data)
}
