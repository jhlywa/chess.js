import { performance } from 'node:perf_hooks'
import { Chess, DEFAULT_POSITION } from '../dist/esm/chess'

interface InternalChess {
  _moves(options?: { legal?: boolean }): unknown[]
  _makeMove(move: unknown): void
  _undoMove(): unknown
}

function perftPublicVerbose(chess: Chess, depth: number): number {
  const moves = chess.moves({ verbose: true })
  let nodes = 0
  for (let i = 0; i < moves.length; i++) {
    chess.move(moves[i])
    if (depth > 1) {
      nodes += perftPublicVerbose(chess, depth - 1)
    } else {
      nodes++
    }
    chess.undo()
  }
  return nodes
}

function perftPublicSearch(chess: Chess, depth: number): number {
  const moves = chess.searchMoves()
  let nodes = 0
  for (let i = 0; i < moves.length; i++) {
    chess.makeSearchMove(moves[i])
    if (depth > 1) {
      nodes += perftPublicSearch(chess, depth - 1)
    } else {
      nodes++
    }
    chess.undoSearchMove()
  }
  return nodes
}

function perftPrivate(chess: Chess, depth: number): number {
  const internal = chess as unknown as InternalChess
  const moves = internal._moves({ legal: true })
  let nodes = 0
  for (let i = 0; i < moves.length; i++) {
    internal._makeMove(moves[i])
    if (depth > 1) {
      nodes += perftPrivate(chess, depth - 1)
    } else {
      nodes++
    }
    internal._undoMove()
  }
  return nodes
}

function perftPrivatePseudoLegal(chess: Chess, depth: number): number {
  return chess.perft(depth)
}

function median(samples: number[]): number {
  const sorted = [...samples].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid]
}

function measure(
  label: string,
  fn: (chess: Chess) => number,
  fen: string,
  runs: number,
  expectedNodes: number,
) {
  /* Warmup */
  const warmup = new Chess(fen)
  const warmupNodes = fn(warmup)
  if (warmupNodes !== expectedNodes) {
    throw new Error(
      `${label}: expected ${expectedNodes} nodes, got ${warmupNodes}`,
    )
  }

  const samples: number[] = []
  for (let i = 0; i < runs; i++) {
    const chess = new Chess(fen)
    const start = performance.now()
    const nodes = fn(chess)
    const elapsed = performance.now() - start
    if (nodes !== expectedNodes) {
      throw new Error(`${label}: expected ${expectedNodes} nodes, got ${nodes}`)
    }
    samples.push(elapsed)
  }

  const med = median(samples)
  const min = Math.min(...samples)
  const max = Math.max(...samples)
  console.log(
    `${label.padEnd(32)} nodes=${expectedNodes}  median=${med.toFixed(2)}ms  min=${min.toFixed(2)}ms  max=${max.toFixed(2)}ms  (n=${runs})`,
  )
  return med
}

const depth = 3
const expectedOpening = 8902

console.log(`Matched traversal benchmark: opening perft depth ${depth}`)
console.log('(all three traversal variants call make+undo at every leaf node)')
console.log('')

const pubVerbose = measure(
  'public moves(verbose)+move+undo',
  (c) => perftPublicVerbose(c, depth),
  DEFAULT_POSITION,
  5,
  expectedOpening,
)
const pubSearch = measure(
  'public searchMoves+make+undo',
  (c) => perftPublicSearch(c, depth),
  DEFAULT_POSITION,
  15,
  expectedOpening,
)
const privLegal = measure(
  'private _moves(legal)+make+undo',
  (c) => perftPrivate(c, depth),
  DEFAULT_POSITION,
  15,
  expectedOpening,
)
const privPerft = measure(
  'built-in perft (pseudo-legal)',
  (c) => perftPrivatePseudoLegal(c, depth),
  DEFAULT_POSITION,
  15,
  expectedOpening,
)

console.log('')
console.log(
  `Speedup vs public verbose: ${(pubVerbose / pubSearch).toFixed(1)}x`,
)
console.log(`Overhead vs private legal: ${(pubSearch / privLegal).toFixed(2)}x`)
console.log(
  `Overhead vs built-in perft: ${(pubSearch / privPerft).toFixed(2)}x`,
)
