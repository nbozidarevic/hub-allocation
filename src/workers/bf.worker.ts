import { createBfWorkerHandler } from './bfWorkerHandler.ts'
import type { BfRunRequest } from './protocol.ts'

// Worker entrypoint: wire the handler to the global message ports.
const handle = createBfWorkerHandler((message) => self.postMessage(message))

self.onmessage = (event: MessageEvent<BfRunRequest>): void => {
  handle(event.data)
}
