import { useEffect, useRef, useState } from 'react';
import { Spade } from 'lucide-react';
import { useCasinoWallet } from '../../context/CasinoWalletContext';
import { MIN_BET, createSeed, formatCoins, pickUnique } from '../../utils/casinoFair';
import { BetField, GameHistory, SeedChip } from './CasinoUi';

type BlackjackPhase = 'idle' | 'playing' | 'dealer' | 'done';
type Outcome = 'blackjack' | 'win' | 'push' | 'lose' | 'bust';

interface BJCard {
  rank: string;
  suit: string;
  red: boolean;
}

interface LastRound {
  outcome: Outcome;
  multiplier: number;
  profit: number;
}

const SUITS = [
  { symbol: '♠', red: false },
  { symbol: '♥', red: true },
  { symbol: '♦', red: true },
  { symbol: '♣', red: false },
];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

function indexToCard(index: number): BJCard {
  const suit = SUITS[Math.floor(index / 13) % 4];
  const rank = RANKS[index % 13];
  return { rank, suit: suit.symbol, red: suit.red };
}

function handValue(cards: BJCard[]): number {
  let total = 0;
  let aces = 0;
  for (const card of cards) {
    if (card.rank === 'A') {
      aces += 1;
      total += 11;
    } else if (card.rank === 'J' || card.rank === 'Q' || card.rank === 'K') {
      total += 10;
    } else {
      total += Number(card.rank);
    }
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return total;
}

function outcomeLabel(outcome: Outcome): string {
  switch (outcome) {
    case 'blackjack':
      return 'Blackjack!';
    case 'win':
      return 'You win!';
    case 'push':
      return 'Push';
    case 'bust':
      return 'Bust';
    default:
      return 'Dealer wins';
  }
}

function PlayingCard({ card, hidden, index }: { card: BJCard; hidden?: boolean; index: number }) {
  const tilt = index % 2 === 0 ? '-2deg' : '2deg';
  if (hidden) {
    return (
      <div
        className="relative w-[58px] h-[84px] sm:w-[68px] sm:h-[98px] rounded-xl border border-[#C084FC]/60 bg-[linear-gradient(135deg,#3B1477_0%,#1E0B45_45%,#7C3AED_100%)] shadow-[0_8px_22px_-8px_rgba(0,0,0,0.8)] flex items-center justify-center overflow-hidden shrink-0"
        style={{ transform: `rotate(${tilt})` }}
        aria-label="Face-down card"
      >
        <div className="absolute inset-[5px] rounded-lg border border-[#FFD34D]/30" />
        <span className="casino-display text-lg text-[#FFD34D]/80">L</span>
      </div>
    );
  }
  return (
    <div
      className="relative w-[58px] h-[84px] sm:w-[68px] sm:h-[98px] rounded-xl bg-gradient-to-br from-white to-[#EDE9F7] border border-white/60 shadow-[0_8px_22px_-8px_rgba(0,0,0,0.75)] px-1.5 py-1 flex flex-col justify-between shrink-0"
      style={{ transform: `rotate(${tilt})` }}
    >
      <span
        className={`font-display text-sm sm:text-base font-extrabold leading-none ${
          card.red ? 'text-[#DC2626]' : 'text-[#1E1B2E]'
        }`}
      >
        {card.rank}
      </span>
      <span
        className={`text-xl sm:text-2xl leading-none self-center ${
          card.red ? 'text-[#DC2626]' : 'text-[#1E1B2E]'
        }`}
      >
        {card.suit}
      </span>
      <span
        className={`font-display text-sm sm:text-base font-extrabold leading-none self-end rotate-180 ${
          card.red ? 'text-[#DC2626]' : 'text-[#1E1B2E]'
        }`}
      >
        {card.rank}
      </span>
    </div>
  );
}

export function BlackjackGame() {
  const { balance, placeBet, settleBet } = useCasinoWallet();
  const [bet, setBet] = useState(50);
  const [phase, setPhase] = useState<BlackjackPhase>('idle');
  const [player, setPlayer] = useState<BJCard[]>([]);
  const [dealer, setDealer] = useState<BJCard[]>([]);
  const [seed, setSeed] = useState('');
  const [lastRound, setLastRound] = useState<LastRound | null>(null);
  const deckRef = useRef<BJCard[]>([]);
  const cursorRef = useRef(0);
  const activeRef = useRef<{ bet: number; settled: boolean } | null>(null);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => {
      clearTimers();
      const active = activeRef.current;
      if (active && !active.settled) {
        active.settled = true;
        settleBet('blackjack', active.bet, 0, 0);
      }
    };
  }, [settleBet]);

  const canBet = balance >= MIN_BET;
  const hasValidBet = bet >= MIN_BET && bet <= balance;
  const playing = phase === 'playing';
  const busy = phase === 'playing' || phase === 'dealer';

  function finish(finalPlayer: BJCard[], finalDealer: BJCard[], amount: number, forced?: LastRound) {
    let round = forced;
    if (!round) {
      const p = handValue(finalPlayer);
      const d = handValue(finalDealer);
      let outcome: Outcome;
      let multiplier: number;
      if (p > 21) {
        outcome = 'bust';
        multiplier = 0;
      } else if (d > 21 || p > d) {
        outcome = 'win';
        multiplier = 2;
      } else if (p === d) {
        outcome = 'push';
        multiplier = 1;
      } else {
        outcome = 'lose';
        multiplier = 0;
      }
      const payout = Math.floor(amount * multiplier);
      round = { outcome, multiplier, profit: payout - amount };
    }
    const payout = amount + round.profit;
    activeRef.current = { bet: amount, settled: true };
    settleBet('blackjack', amount, round.outcome === 'blackjack' ? 2.5 : round.multiplier, payout);
    setLastRound(round);
    setPhase('done');
  }

  function dealerPlay(finalPlayer: BJCard[], amount: number) {
    setPhase('dealer');
    const dealerHand = [...dealer];
    const drawn: BJCard[] = [];
    while (handValue(dealerHand) < 17 && cursorRef.current < deckRef.current.length) {
      const card = deckRef.current[cursorRef.current];
      cursorRef.current += 1;
      dealerHand.push(card);
      drawn.push(card);
    }
    const shown = [...dealer];
    drawn.forEach((card, index) => {
      const id = window.setTimeout(() => {
        shown.push(card);
        setDealer([...shown]);
      }, 550 * (index + 1));
      timersRef.current.push(id);
    });
    const settleDelay = 550 * (drawn.length + 1);
    const id = window.setTimeout(() => {
      finish(finalPlayer, dealerHand, amount);
    }, settleDelay);
    timersRef.current.push(id);
  }

  function deal() {
    const amount = Math.floor(bet);
    if (busy || amount < MIN_BET || amount > balance) return;
    if (!placeBet(amount)) return;
    const nextSeed = createSeed();
    const deck = pickUnique(`${nextSeed}:blackjack`, 52, 52).map(indexToCard);
    deckRef.current = deck;
    cursorRef.current = 4;
    const nextPlayer = [deck[0], deck[2]];
    const nextDealer = [deck[1], deck[3]];
    activeRef.current = { bet: amount, settled: false };
    clearTimers();
    setSeed(nextSeed);
    setLastRound(null);
    setPlayer(nextPlayer);
    setDealer(nextDealer);
    const playerBJ = handValue(nextPlayer) === 21;
    const dealerBJ = handValue(nextDealer) === 21;
    if (playerBJ || dealerBJ) {
      setPhase('dealer');
      const id = window.setTimeout(() => {
        if (playerBJ && dealerBJ) {
          finish(nextPlayer, nextDealer, amount, { outcome: 'push', multiplier: 1, profit: 0 });
        } else if (playerBJ) {
          finish(nextPlayer, nextDealer, amount, {
            outcome: 'blackjack',
            multiplier: 2.5,
            profit: Math.floor(amount * 2.5) - amount,
          });
        } else {
          finish(nextPlayer, nextDealer, amount, { outcome: 'lose', multiplier: 0, profit: -amount });
        }
      }, 900);
      timersRef.current.push(id);
      return;
    }
    setPhase('playing');
  }

  function hit() {
    if (phase !== 'playing') return;
    const active = activeRef.current;
    if (!active) return;
    const card = deckRef.current[cursorRef.current];
    cursorRef.current += 1;
    const nextPlayer = [...player, card];
    setPlayer(nextPlayer);
    const total = handValue(nextPlayer);
    if (total > 21) {
      finish(nextPlayer, dealer, active.bet, { outcome: 'bust', multiplier: 0, profit: -active.bet });
    } else if (total === 21) {
      dealerPlay(nextPlayer, active.bet);
    }
  }

  function stand() {
    if (phase !== 'playing') return;
    const active = activeRef.current;
    if (!active) return;
    dealerPlay(player, active.bet);
  }

  const playerTotal = handValue(player);
  const dealerTotal = handValue(dealer);
  const dealerScore =
    phase === 'playing' || (phase === 'idle' && dealer.length === 0)
      ? dealer.length > 0
        ? handValue([dealer[0]])
        : 0
      : dealerTotal;

  let bannerTitle: string;
  let bannerText: string;
  let bannerTone = 'border-[#A855F7]/20 bg-[#090418]/60 text-[#B9ADDC]';
  if (phase === 'idle' || player.length === 0) {
    bannerTitle = 'Place your bet';
    bannerText = 'Blackjack pays 3:2. Dealer stands on all 17.';
  } else if (phase === 'playing') {
    bannerTitle = `Your hand: ${playerTotal}`;
    bannerText = 'Hit to draw another card, or Stand to let the dealer play.';
  } else if (phase === 'dealer') {
    bannerTitle = 'Dealer is playing…';
    bannerText = 'Dealer draws to 17.';
  } else if (lastRound) {
    if (lastRound.outcome === 'blackjack') {
      bannerTitle = 'Blackjack — 3:2 payout!';
      bannerText = `+${formatCoins(lastRound.profit)} coins`;
      bannerTone = 'border-[#FFD34D]/35 bg-[#FFD34D]/[0.07] text-[#FFE27A]';
    } else if (lastRound.outcome === 'win') {
      bannerTitle = 'You win!';
      bannerText = `+${formatCoins(lastRound.profit)} coins`;
      bannerTone = 'border-[#FFD34D]/35 bg-[#FFD34D]/[0.07] text-[#FFE27A]';
    } else if (lastRound.outcome === 'push') {
      bannerTitle = 'Push — bet returned';
      bannerText = `Your ${formatCoins(bet)} coin bet is back in your wallet.`;
    } else {
      bannerTitle = outcomeLabel(lastRound.outcome);
      bannerText = `Lost ${formatCoins(-lastRound.profit)} coins. Deal again?`;
      bannerTone = 'border-[#FF6B8A]/25 bg-[#FF6B8A]/10 text-[#FFA6B8]';
    }
  } else {
    bannerTitle = '';
    bannerText = '';
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
      <section className="glass-surface rounded-3xl overflow-hidden relative">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 pt-4">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#F59E0B] to-[#7C3AED] text-white flex items-center justify-center shrink-0">
              <Spade className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-[#F7F3FF] leading-tight">Blackjack</p>
              <p className="text-[11px] text-[#9A89C2] truncate">Single deck · dealer stands on 17</p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <span className="block text-[9px] font-mono uppercase tracking-[0.16em] text-[#8E7DB6]">
              Blackjack pays
            </span>
            <span className="font-display text-2xl sm:text-3xl font-extrabold tabular-nums leading-none text-[#FFD34D]">
              3:2
            </span>
          </div>
        </div>

        <div className="px-3 sm:px-5 py-4">
          <div className="relative rounded-2xl border border-[#A855F7]/20 bg-[radial-gradient(120%_90%_at_50%_0%,#2A1258_0%,#120726_55%,#070313_100%)] p-4 sm:p-6 overflow-hidden min-h-[360px] flex flex-col justify-between gap-5">
            <div className="pointer-events-none absolute inset-0 opacity-[0.06] bg-[repeating-linear-gradient(45deg,#fff_0_1px,transparent_1px_14px)]" />
            <div className="relative flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#B9ADDC]">
                  Dealer
                </p>
                <div className="flex gap-1.5 mt-2 min-h-[84px] sm:min-h-[98px] items-center">
                  {dealer.length === 0 ? (
                    <span className="text-xs text-[#8E7DB6]">Waiting for the deal…</span>
                  ) : (
                    dealer.map((card, index) => (
                      <PlayingCard
                        key={`${card.rank}${card.suit}-${index}`}
                        card={card}
                        index={index}
                        hidden={index === 1 && phase === 'playing'}
                      />
                    ))
                  )}
                </div>
              </div>
              {dealer.length > 0 && (
                <span className="rounded-full border border-[#C084FC]/40 bg-[#7C3AED]/20 px-3 py-1 font-display text-sm font-bold text-[#F7F3FF] tabular-nums shrink-0">
                  {phase === 'playing' ? `${dealerScore} + ?` : dealerScore}
                </span>
              )}
            </div>

            <div className="relative flex items-center gap-3">
              <span className="h-px flex-1 bg-gradient-to-r from-transparent via-[#C084FC]/40 to-transparent" />
              <span className="text-[9px] font-mono uppercase tracking-[0.22em] text-[#8E7DB6]">
                Blackjack pays 3:2 · Dealer must stand on 17
              </span>
              <span className="h-px flex-1 bg-gradient-to-r from-transparent via-[#C084FC]/40 to-transparent" />
            </div>

            <div className="relative flex items-end justify-between gap-3">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#B9ADDC]">
                  You
                </p>
                <div className="flex gap-1.5 mt-2 min-h-[84px] sm:min-h-[98px] items-center">
                  {player.length === 0 ? (
                    <span className="text-xs text-[#8E7DB6]">Place a bet and deal in.</span>
                  ) : (
                    player.map((card, index) => (
                      <PlayingCard
                        key={`${card.rank}${card.suit}-${index}`}
                        card={card}
                        index={index}
                      />
                    ))
                  )}
                </div>
              </div>
              {player.length > 0 && (
                <span
                  className={`rounded-full border px-3 py-1 font-display text-sm font-bold tabular-nums shrink-0 ${
                    playerTotal > 21
                      ? 'border-[#FF6B8A]/50 bg-[#FF6B8A]/15 text-[#FFA6B8]'
                      : 'border-[#FFD34D]/50 bg-[#FFD34D]/10 text-[#FFE27A]'
                  }`}
                >
                  {playerTotal}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="px-4 sm:px-5 pb-4 space-y-3">
          <div className={`rounded-2xl border px-4 py-3 ${bannerTone}`}>
            <p className="font-display text-sm font-bold">{bannerTitle}</p>
            <p className="text-xs sm:text-sm opacity-85 mt-0.5">{bannerText}</p>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#8E7DB6]">
              52-card deck · shuffled per round · local seed
            </span>
            <SeedChip seed={seed} />
          </div>
        </div>
      </section>

      <aside className="glass-surface rounded-3xl p-4 sm:p-5 space-y-4 h-fit">
        <div>
          <h2 className="font-display font-bold text-lg text-[#F7F3FF]">Place your bet</h2>
          <p className="text-xs text-[#9A89C2]">
            Beat the dealer without going over 21 — a natural blackjack pays 3:2.
          </p>
        </div>
        <BetField value={bet} onChange={setBet} balance={balance} disabled={busy} />
        {phase === 'playing' ? (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={hit}
              className="glass-cobalt min-h-[52px] rounded-full px-5 font-display font-bold text-base text-white cursor-pointer"
            >
              Hit
            </button>
            <button
              type="button"
              onClick={stand}
              className="glass-gold min-h-[52px] rounded-full px-5 font-display font-bold text-base cursor-pointer"
            >
              Stand
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={deal}
            disabled={busy || !hasValidBet || !canBet}
            className="glass-cobalt w-full min-h-[52px] rounded-full px-5 font-display font-bold text-base text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            {phase === 'dealer' ? 'Playing…' : phase === 'done' ? 'Deal Again' : 'Deal Cards'}
          </button>
        )}
        {!hasValidBet && (
          <p className="text-[11px] text-[#FF9BB0]">
            {balance < MIN_BET
              ? 'Not enough coins — open your wallet for a free top-up.'
              : `Bet must be between ${MIN_BET} and ${formatCoins(balance)} coins.`}
          </p>
        )}
        <div className="grid grid-cols-3 gap-1.5">
          {[
            { label: 'Blackjack', value: '3:2' },
            { label: 'Win', value: '1:1' },
            { label: 'Push', value: 'Return' },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-[#A855F7]/20 bg-[#0B0520]/70 px-2 py-2 text-center"
            >
              <p className="text-[9px] font-mono uppercase tracking-[0.12em] text-[#8E7DB6]">
                {item.label}
              </p>
              <p className="font-mono text-xs font-bold text-[#E9D5FF] mt-0.5">{item.value}</p>
            </div>
          ))}
        </div>
        <GameHistory game="blackjack" />
      </aside>
    </div>
  );
}
