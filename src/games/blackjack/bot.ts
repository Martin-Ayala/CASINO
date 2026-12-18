import {
  canDoubleHand,
  canSplitHand,
  cardNumericValue,
  evaluateCards,
} from "./engine";
import type { BlackjackHand, Card, PlayerSeat } from "./types";

/**
 * Simple Vegas Basic Strategy decision for AI friend bots in Solo/Practice mode.
 */
export function decideBotAction(
  hand: BlackjackHand,
  seat: PlayerSeat,
  dealerUpCard: Card | undefined
): "hit" | "stand" | "double" | "split" {
  const dealerVal = dealerUpCard ? cardNumericValue(dealerUpCard.rank) : 10;
  const evalRes = evaluateCards(hand.cards, { isSplitHand: hand.isSplit });

  // Split pairs of Aces or 8s
  if (canSplitHand(hand, seat)) {
    const rank = hand.cards[0].rank;
    if (rank === "A" || rank === "8") return "split";
    if (rank === "9" && dealerVal !== 7 && dealerVal < 10) return "split";
  }

  // Soft totals
  if (evalRes.isSoft) {
    if (evalRes.total >= 19) return "stand";
    if (evalRes.total === 18) {
      if (dealerVal >= 3 && dealerVal <= 6 && canDoubleHand(hand, seat)) {
        return "double";
      }
      if (dealerVal >= 9) return "hit";
      return "stand";
    }
    if (
      evalRes.total >= 15 &&
      evalRes.total <= 17 &&
      dealerVal >= 4 &&
      dealerVal <= 6 &&
      canDoubleHand(hand, seat)
    ) {
      return "double";
    }
    return "hit";
  }

  // Hard totals
  if (evalRes.total >= 17) return "stand";
  if (evalRes.total >= 13 && evalRes.total <= 16) {
    return dealerVal <= 6 ? "stand" : "hit";
  }
  if (evalRes.total === 12) {
    return dealerVal >= 4 && dealerVal <= 6 ? "stand" : "hit";
  }
  if (evalRes.total === 11 && canDoubleHand(hand, seat)) {
    return "double";
  }
  if (evalRes.total === 10 && dealerVal <= 9 && canDoubleHand(hand, seat)) {
    return "double";
  }
  return "hit";
}
