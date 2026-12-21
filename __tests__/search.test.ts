import {
  Chess,
  DEFAULT_POSITION,
  type SearchMove,
  type Square,
} from '../src/chess'
import { describe, expect, test } from 'vitest'

function searchPerft(chess: Chess, depth: number): number {
  const moves = chess.searchMoves()
  if (depth === 1) {
    return moves.length
  }

  let nodes = 0
  for (let i = 0; i < moves.length; i++) {
    chess.makeSearchMove(moves[i])
    nodes += searchPerft(chess, depth - 1)
    chess.undoSearchMove()
  }
  return nodes
}

function searchPerftMakeUndoLeaves(chess: Chess, depth: number): number {
  const moves = chess.searchMoves()
  let nodes = 0

  for (let i = 0; i < moves.length; i++) {
    chess.makeSearchMove(moves[i])
    if (depth > 1) {
      nodes += searchPerftMakeUndoLeaves(chess, depth - 1)
    } else {
      nodes++
    }
    chess.undoSearchMove()
  }
  return nodes
}

function snapshotState(chess: Chess) {
  return {
    fen: chess.fen(),
    fenForceEp: chess.fen({ forceEnpassantSquare: true }),
    hash: chess.hash(),
    turn: chess.turn(),
    moveNumber: chess.moveNumber(),
    halfMoves: chess.halfMoves(),
    board: chess.board(),
    castlingW: chess.getCastlingRights('w'),
    castlingB: chess.getCastlingRights('b'),
    history: chess.history(),
    pgn: chess.pgn(),
    isCheck: chess.isCheck(),
    isCheckmate: chess.isCheckmate(),
    isStalemate: chess.isStalemate(),
    isDraw: chess.isDraw(),
    isDrawByFiftyMoves: chess.isDrawByFiftyMoves(),
    isThreefoldRepetition: chess.isThreefoldRepetition(),
    isGameOver: chess.isGameOver(),
  }
}

function getPositionCountMap(chess: Chess): Map<bigint, number> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return new Map((chess as any)._positionCount)
}

describe('search API correctness', () => {
  test.each([
    ['opening depth 3', DEFAULT_POSITION, 3, 8902],
    [
      'kiwipete depth 2',
      'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',
      2,
      2039,
    ],
    [
      'kiwipete depth 3',
      'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',
      3,
      97862,
    ],
    [
      'position 3 depth 3',
      '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1',
      3,
      2812,
    ],
    [
      'position 4 depth 2',
      'r2q1rk1/pP1p2pp/Q4n2/bbp1p3/Np6/1B3NBn/pPPP1PPP/R3K2R b KQ - 0 1',
      2,
      264,
    ],
    [
      'position 5 depth 2',
      'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8',
      2,
      1486,
    ],
    [
      'position 6 depth 2',
      'r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10',
      2,
      2079,
    ],
    [
      'position 7 (en passant) depth 3',
      'rnbqkbnr/p3pppp/2p5/1pPp4/3P4/8/PP2PPPP/RNBQKBNR w KQkq b6 0 4',
      3,
      23509,
    ],
  ])('matches perft for %s', (_, fen, depth, expected) => {
    const chess = new Chess(fen)
    const before = snapshotState(chess)
    const beforeCounts = getPositionCountMap(chess)

    expect(chess.perft(depth)).toBe(expected)
    expect(searchPerft(chess, depth)).toBe(expected)
    expect(snapshotState(chess)).toEqual(before)
    expect(getPositionCountMap(chess)).toEqual(beforeCounts)
  })

  test('matches perft when making and undoing every leaf', () => {
    const chess = new Chess()
    const before = snapshotState(chess)
    const beforeCounts = getPositionCountMap(chess)

    expect(searchPerftMakeUndoLeaves(chess, 3)).toBe(8902)
    expect(snapshotState(chess)).toEqual(before)
    expect(getPositionCountMap(chess)).toEqual(beforeCounts)
  })

  test.each([
    DEFAULT_POSITION,
    'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',
    'rnbqkbnr/p3pppp/2p5/1pPp4/3P4/8/PP2PPPP/RNBQKBNR w KQkq b6 0 4',
    'r2q1rk1/pP1p2pp/Q4n2/bbp1p3/Np6/1B3NBn/pPPP1PPP/R3K2R b KQ - 0 1',
    '8/P1k5/8/8/8/8/8/4K3 w - - 0 1',
  ])('matches verbose moves metadata and descriptors for %s', (fen) => {
    const chess = new Chess(fen)
    const verbose = chess.moves({ verbose: true })
    const search = chess.searchMoves()

    expect(search).toHaveLength(verbose.length)
    for (let i = 0; i < verbose.length; i++) {
      expect(search[i].color).toBe(verbose[i].color)
      expect(search[i].from).toBe(verbose[i].from)
      expect(search[i].to).toBe(verbose[i].to)
      expect(search[i].piece).toBe(verbose[i].piece)
      expect(search[i].captured).toBe(verbose[i].captured)
      expect(search[i].promotion).toBe(verbose[i].promotion)
      expect(search[i].isCapture()).toBe(verbose[i].isCapture())
      expect(search[i].isPromotion()).toBe(verbose[i].isPromotion())
      expect(search[i].isEnPassant()).toBe(verbose[i].isEnPassant())
      expect(search[i].isKingsideCastle()).toBe(verbose[i].isKingsideCastle())
      expect(search[i].isQueensideCastle()).toBe(verbose[i].isQueensideCastle())
      expect(search[i].isBigPawn()).toBe(verbose[i].isBigPawn())
    }
  })

  test('supports square and piece filtering and invalid square', () => {
    const chess = new Chess()

    const e2Moves = chess.searchMoves({ square: 'e2' })
    expect(e2Moves.map((m) => `${m.from}${m.to}`)).toEqual(['e2e3', 'e2e4'])

    const knightMoves = chess.searchMoves({ piece: 'n' })
    expect(knightMoves).toHaveLength(4)
    expect(knightMoves.every((m) => m.piece === 'n')).toBe(true)

    const b1Knight = chess.searchMoves({ square: 'b1', piece: 'n' })
    expect(b1Knight.map((m) => `${m.from}${m.to}`)).toEqual(['b1a3', 'b1c3'])

    expect(chess.searchMoves({ square: 'b1', piece: 'p' })).toEqual([])
    expect(chess.searchMoves({ square: 'z9' as Square })).toEqual([])
  })

  test('halfMoves matches FEN half-move clock across game transitions', () => {
    const chess = new Chess()
    expect(chess.halfMoves()).toBe(0)

    chess.move('Nf3')
    expect(chess.halfMoves()).toBe(1)

    const m1 = chess.searchMoves({ square: 'g8', piece: 'n' })[0]
    chess.makeSearchMove(m1)
    expect(chess.halfMoves()).toBe(2)
    expect(Number(chess.fen().split(' ')[4])).toBe(2)

    const pawnMove = chess.searchMoves({ square: 'e2' })[1]
    chess.makeSearchMove(pawnMove)
    expect(chess.halfMoves()).toBe(0)
    expect(Number(chess.fen().split(' ')[4])).toBe(0)

    expect(chess.undoSearchMove()).toBe(pawnMove)
    expect(chess.halfMoves()).toBe(2)
    expect(chess.undoSearchMove()).toBe(m1)
    expect(chess.halfMoves()).toBe(1)
  })
})

describe('search API state semantics and restoration', () => {
  test('tracks threefold repetition during search and cleans up on undo', () => {
    const chess = new Chess()
    const initialHash = BigInt('0x' + chess.hash())
    const initialCounts = getPositionCountMap(chess)

    const sequence = ['Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1', 'Ng8']
    const played: SearchMove[] = []

    for (let i = 0; i < sequence.length; i++) {
      const target = chess
        .moves({ verbose: true })
        .find((m) => m.san === sequence[i])!
      const move = chess
        .searchMoves()
        .find(
          (m) =>
            m.from === target.from &&
            m.to === target.to &&
            m.promotion === target.promotion,
        )!
      chess.makeSearchMove(move)
      played.push(move)

      if (i < sequence.length - 1) {
        expect(chess.isThreefoldRepetition()).toBe(false)
      }
    }

    expect(chess.isThreefoldRepetition()).toBe(true)
    expect(chess.isDraw()).toBe(true)
    expect(chess.isGameOver()).toBe(true)
    expect(getPositionCountMap(chess).get(initialHash)).toBe(3)

    for (let i = played.length - 1; i >= 0; i--) {
      expect(chess.undoSearchMove()).toBe(played[i])
    }

    expect(chess.isThreefoldRepetition()).toBe(false)
    expect(chess.isDraw()).toBe(false)
    expect(chess.isGameOver()).toBe(false)
    expect(getPositionCountMap(chess)).toEqual(initialCounts)
  })

  test('detects fifty-move draw during search and restores halfMoves', () => {
    const chess = new Chess('8/8/8/8/8/4k3/8/4K2R w - - 99 50')
    expect(chess.halfMoves()).toBe(99)
    expect(chess.isDrawByFiftyMoves()).toBe(false)

    const rookMove = chess.searchMoves({ square: 'h1', piece: 'r' })[0]
    chess.makeSearchMove(rookMove)
    expect(chess.halfMoves()).toBe(100)
    expect(chess.isDrawByFiftyMoves()).toBe(true)
    expect(chess.isDraw()).toBe(true)
    expect(chess.isGameOver()).toBe(true)

    expect(chess.undoSearchMove()).toBe(rookMove)
    expect(chess.halfMoves()).toBe(99)
    expect(chess.isDrawByFiftyMoves()).toBe(false)
    expect(chess.isDraw()).toBe(false)
    expect(chess.isGameOver()).toBe(false)
  })

  test('detects checkmate and stalemate inside search and restores', () => {
    const matePos = new Chess(
      'rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2',
    )
    const beforeMate = snapshotState(matePos)
    const qh4 = matePos
      .searchMoves()
      .find((m) => m.from === 'd8' && m.to === 'h4')!
    matePos.makeSearchMove(qh4)
    expect(matePos.isCheck()).toBe(true)
    expect(matePos.isCheckmate()).toBe(true)
    expect(matePos.isGameOver()).toBe(true)
    matePos.undoSearchMove()
    expect(snapshotState(matePos)).toEqual(beforeMate)

    const stalePos = new Chess('7k/5Q2/8/5K2/8/8/8/8 w - - 0 1')
    const beforeStale = snapshotState(stalePos)
    const kf6 = stalePos
      .searchMoves()
      .find((m) => m.from === 'f5' && m.to === 'f6')!
    stalePos.makeSearchMove(kf6)
    expect(stalePos.isCheck()).toBe(false)
    expect(stalePos.isStalemate()).toBe(true)
    expect(stalePos.isDraw()).toBe(true)
    expect(stalePos.isGameOver()).toBe(true)
    stalePos.undoSearchMove()
    expect(snapshotState(stalePos)).toEqual(beforeStale)
  })

  test('read-only helpers mid-search do not invalidate tokens', () => {
    const chess = new Chess()
    chess.move('e4')
    chess.setComment('opening')

    const moves = chess.searchMoves()
    chess.makeSearchMove(moves[0])

    const childMoves = chess.searchMoves()
    expect(chess.fen()).toBeTruthy()
    expect(chess.history()).toHaveLength(2)
    expect(chess.pgn()).toContain('opening')
    expect(chess.getComments()).toHaveLength(1)
    expect(chess.isCheck()).toBe(false)
    expect(chess.isCheckmate()).toBe(false)

    /* child move token should still be valid after read-only calls */
    chess.makeSearchMove(childMoves[0])
    expect(chess.undoSearchMove()).toBe(childMoves[0])
    expect(chess.undoSearchMove()).toBe(moves[0])

    /* parent move tokens should still be valid after child undo */
    chess.makeSearchMove(moves[1])
    expect(chess.undoSearchMove()).toBe(moves[1])
  })

  test('preserves normal move(), undo(), history(), and pgn() semantics', () => {
    const chess = new Chess()
    const m1 = chess.move('e4')
    expect(m1.san).toBe('e4')

    const searchMoves = chess.searchMoves()
    chess.makeSearchMove(searchMoves[0])
    expect(chess.history()).toHaveLength(2)
    expect(chess.undoSearchMove()).toBe(searchMoves[0])

    /* undoSearchMove must not pop the normal move underneath */
    expect(chess.undoSearchMove()).toBeNull()
    expect(chess.history()).toEqual(['e4'])

    const undone = chess.undo()
    expect(undone?.san).toBe('e4')
    expect(chess.fen()).toBe(DEFAULT_POSITION)
  })

  test('handles mixed normal undo() on top of a search move cleanly', () => {
    const chess = new Chess()
    const before = snapshotState(chess)
    const beforeCounts = getPositionCountMap(chess)

    const moves = chess.searchMoves()
    chess.makeSearchMove(moves[0])
    const undone = chess.undo()

    expect(undone).not.toBeNull()
    expect(undone?.from).toBe(moves[0].from)
    expect(undone?.to).toBe(moves[0].to)
    expect(snapshotState(chess)).toEqual(before)
    expect(getPositionCountMap(chess)).toEqual(beforeCounts)

    /* Normal undo invalidated the search token and cleared the search stack */
    expect(chess.undoSearchMove()).toBeNull()
    expect(() => chess.makeSearchMove(moves[1])).toThrow(/stale/i)
  })
})

describe('search API special moves', () => {
  test('castling kingside and queenside for both colors and rook capture rights', () => {
    const chess = new Chess(
      'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1',
    )
    const before = snapshotState(chess)

    const wCastleK = chess.searchMoves().find((m) => m.isKingsideCastle())!
    const wCastleQ = chess.searchMoves().find((m) => m.isQueensideCastle())!
    expect(wCastleK).toMatchObject({ from: 'e1', to: 'g1', piece: 'k' })
    expect(wCastleQ).toMatchObject({ from: 'e1', to: 'c1', piece: 'k' })

    chess.makeSearchMove(wCastleK)
    expect(chess.getCastlingRights('w')).toEqual({ k: false, q: false })
    expect(chess.get('f1')).toEqual({ type: 'r', color: 'w' })
    expect(chess.get('g1')).toEqual({ type: 'k', color: 'w' })

    const bCastleQ = chess.searchMoves().find((m) => m.isQueensideCastle())!
    expect(bCastleQ).toMatchObject({ from: 'e8', to: 'c8', piece: 'k' })
    chess.makeSearchMove(bCastleQ)
    expect(chess.getCastlingRights('b')).toEqual({ k: false, q: false })
    expect(chess.get('d8')).toEqual({ type: 'r', color: 'b' })
    expect(chess.get('c8')).toEqual({ type: 'k', color: 'b' })

    chess.undoSearchMove()
    chess.undoSearchMove()
    expect(snapshotState(chess)).toEqual(before)

    /* capturing opponent rook clears opponent castling right on that side */
    const rookCaptureFen = new Chess('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1')
    const beforeCap = snapshotState(rookCaptureFen)
    const takeRook = rookCaptureFen
      .searchMoves()
      .find((m) => m.from === 'h1' && m.to === 'h8')!
    expect(takeRook.isCapture()).toBe(true)
    expect(takeRook.captured).toBe('r')
    rookCaptureFen.makeSearchMove(takeRook)
    expect(rookCaptureFen.getCastlingRights('w')).toEqual({ k: false, q: true })
    expect(rookCaptureFen.getCastlingRights('b')).toEqual({ k: false, q: true })
    expect(rookCaptureFen.halfMoves()).toBe(0)
    rookCaptureFen.undoSearchMove()
    expect(snapshotState(rookCaptureFen)).toEqual(beforeCap)
  })

  test('en passant capture, big pawn, and pinned en passant', () => {
    const epChess = new Chess(
      'rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 2',
    )
    const before = snapshotState(epChess)
    const epMove = epChess.searchMoves().find((m) => m.isEnPassant())!
    expect(epMove).toMatchObject({
      from: 'e5',
      to: 'd6',
      piece: 'p',
      captured: 'p',
    })
    expect(epMove.isCapture()).toBe(false)

    epChess.makeSearchMove(epMove)
    expect(epChess.get('d5')).toBeUndefined()
    expect(epChess.get('d6')).toEqual({ type: 'p', color: 'w' })
    expect(epChess.halfMoves()).toBe(0)
    expect(epChess.undoSearchMove()).toBe(epMove)
    expect(snapshotState(epChess)).toEqual(before)

    /* big pawn push updates ep square only when adjacent opponent pawn exists */
    const bigPawnChess = new Chess()
    const beforeBig = snapshotState(bigPawnChess)
    const e4 = bigPawnChess
      .searchMoves()
      .find((m) => m.from === 'e2' && m.to === 'e4')!
    expect(e4.isBigPawn()).toBe(true)
    bigPawnChess.makeSearchMove(e4)
    expect(bigPawnChess.fen({ forceEnpassantSquare: true })).toContain(' e3 ')
    expect(bigPawnChess.fen()).toContain(' - ')
    bigPawnChess.undoSearchMove()
    expect(snapshotState(bigPawnChess)).toEqual(beforeBig)

    /* horizontally pinned en passant capture is excluded */
    const pinnedEp = new Chess('8/8/8/KPp4r/8/8/8/4k3 w - c6 0 1')
    expect(pinnedEp.searchMoves().some((m) => m.isEnPassant())).toBe(false)
  })

  test('quiet promotions and capture promotions for all four pieces', () => {
    const chess = new Chess('3r4/4P3/8/8/8/8/8/4K2k w - - 0 1')
    const before = snapshotState(chess)
    const promoMoves = chess.searchMoves().filter((m) => m.isPromotion())

    expect(promoMoves).toHaveLength(8)
    const quietPromos = promoMoves.filter((m) => m.to === 'e8')
    const capPromos = promoMoves.filter((m) => m.to === 'd8')
    expect(quietPromos.map((m) => m.promotion)).toEqual(['n', 'b', 'r', 'q'])
    expect(capPromos.map((m) => m.promotion)).toEqual(['n', 'b', 'r', 'q'])
    expect(capPromos.every((m) => m.isCapture() && m.captured === 'r')).toBe(
      true,
    )

    for (const promo of promoMoves) {
      chess.makeSearchMove(promo)
      expect(chess.get(promo.to)).toEqual({
        type: promo.promotion,
        color: 'w',
      })
      expect(chess.halfMoves()).toBe(0)
      chess.undoSearchMove()
      expect(snapshotState(chess)).toEqual(before)
    }
  })
})

describe('search API invalid and stale input handling', () => {
  test('rejects forged, null, primitive, and verbose Move objects', () => {
    const chess = new Chess()
    const before = snapshotState(chess)
    const verboseMove = chess.moves({ verbose: true })[0]

    const badInputs = [
      null,
      undefined,
      'e4',
      42,
      {},
      {
        color: 'w',
        from: 'e2',
        to: 'e4',
        piece: 'p',
        isCapture: () => false,
        isPromotion: () => false,
        isEnPassant: () => false,
        isKingsideCastle: () => false,
        isQueensideCastle: () => false,
        isBigPawn: () => false,
      },
      verboseMove,
    ]

    for (const input of badInputs) {
      expect(() =>
        chess.makeSearchMove(input as unknown as SearchMove),
      ).toThrow(/Invalid search move/)
      expect(snapshotState(chess)).toEqual(before)
    }
  })

  test('rejects moves belonging to a different Chess instance', () => {
    const a = new Chess()
    const b = new Chess()
    const beforeB = snapshotState(b)

    const moveFromA = a.searchMoves()[0]
    expect(() => b.makeSearchMove(moveFromA)).toThrow(
      /different Chess instance/,
    )
    expect(snapshotState(b)).toEqual(beforeB)
  })

  test('rejects sibling token while another search move is active', () => {
    const chess = new Chess()
    const moves = chess.searchMoves()
    chess.makeSearchMove(moves[0])
    const afterFirst = snapshotState(chess)

    expect(() => chess.makeSearchMove(moves[1])).toThrow(/Stale search move/)
    expect(snapshotState(chess)).toEqual(afterFirst)

    expect(chess.undoSearchMove()).toBe(moves[0])
    chess.makeSearchMove(moves[1])
    expect(chess.undoSearchMove()).toBe(moves[1])
  })

  test('invalidates tokens on every mutating public method', () => {
    const mutations: [string, (c: Chess) => void][] = [
      ['move', (c) => void c.move('e4')],
      [
        'move then undo',
        (c) => {
          c.move('e4')
          c.undo()
        },
      ],
      ['load', (c) => c.load(DEFAULT_POSITION)],
      ['reset', (c) => c.reset()],
      ['clear', (c) => c.clear()],
      ['put', (c) => void c.put({ type: 'p', color: 'w' }, 'e4')],
      ['remove', (c) => void c.remove('e2')],
      ['loadPgn', (c) => c.loadPgn('1. d4 d5')],
      ['setCastlingRights', (c) => void c.setCastlingRights('w', { k: false })],
      ['setTurn', (c) => void c.setTurn('b')],
    ]

    for (const [label, mutate] of mutations) {
      const chess = new Chess()
      const stale = chess.searchMoves()[0]
      mutate(chess)
      const afterMutate = snapshotState(chess)
      expect(
        () => chess.makeSearchMove(stale),
        `expected stale error after ${label}`,
      ).toThrow(/Stale search move/)
      expect(snapshotState(chess)).toEqual(afterMutate)
    }
  })

  test('failed or no-op mutations do not invalidate active search tokens', () => {
    const chess = new Chess()
    const moves = chess.searchMoves()

    expect(() => chess.load('not a valid fen')).toThrow()
    expect(() => chess.move('Qz9')).toThrow()
    expect(chess.put({ type: 'k', color: 'w' }, 'e4')).toBe(false)
    expect(chess.setTurn('w')).toBe(false)

    chess.makeSearchMove(moves[0])
    expect(chess.undoSearchMove()).toBe(moves[0])
  })

  test('mutating public fields on a SearchMove does not change executed move', () => {
    const chess = new Chess()
    const e4 = chess
      .searchMoves()
      .find((m) => m.from === 'e2' && m.to === 'e4')!

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(e4 as any).from = 'a1'
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(e4 as any).to = 'h8'

    chess.makeSearchMove(e4)
    expect(chess.get('e4')).toEqual({ type: 'p', color: 'w' })
    expect(chess.get('e2')).toBeUndefined()
    expect(chess.get('h8')).toEqual({ type: 'r', color: 'b' })
  })

  test('undoSearchMove returns null when empty or invalidated', () => {
    const chess = new Chess()
    expect(chess.undoSearchMove()).toBeNull()

    const moves = chess.searchMoves()
    chess.makeSearchMove(moves[0])
    chess.move('e5')

    /* normal move invalidated the search stack; undoSearchMove must not pop e5 */
    expect(chess.undoSearchMove()).toBeNull()
    expect(chess.history()).toHaveLength(2)
  })
})
