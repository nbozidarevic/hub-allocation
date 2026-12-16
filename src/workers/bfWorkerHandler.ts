import { Bruteforce } from '../lib/bruteforce.ts'
import type {
  BfDoneMessage,
  BfProgressMessage,
  BfRunRequest,
  WorkerErrorMessage,
} from './protocol.ts'

export type BfPostMessage = (
  message: BfProgressMessage | BfDoneMessage | WorkerErrorMessage,
) => void

/**
 * Message handler for the bruteforce worker. Cancellation is owned by the
 * main thread (it terminates the worker), so the handler just runs to
 * completion and reports progress. Testable without a real Worker.
 */
export function createBfWorkerHandler(postMessage: BfPostMessage): (request: BfRunRequest) => void {
  return (request: BfRunRequest): void => {
    new Bruteforce(request.dataset)
      .runChunked({
        onProgress: (evaluated, total) => postMessage({ kind: 'bf-progress', evaluated, total }),
      })
      .then(
        (result) => postMessage({ kind: 'bf-done', result }),
        (e: unknown) =>
          postMessage({ kind: 'error', message: e instanceof Error ? e.message : `${e}` }),
      )
  }
}
