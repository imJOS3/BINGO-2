/**
 * Consolation raffle tickets: one free ticket so nobody is left out, plus one
 * per mark placed on a called number. A player eliminated for a false bingo
 * in the last minute gets none.
 */
export interface RaffleEntry {
  tickets: number;
}

export const ticketsFor = ({
  eliminated,
  marks,
}: {
  eliminated: boolean;
  marks: number;
}): number => (eliminated ? 0 : marks + 1);

/** Weighted draw by tickets. `random` is injectable for tests. */
export const drawWinner = <T extends RaffleEntry>(
  participants: T[],
  random: () => number = Math.random
): T | null => {
  const total = participants.reduce((sum, p) => sum + p.tickets, 0);
  if (!total) return null;

  let roll = random() * total;
  for (const participant of participants) {
    roll -= participant.tickets;
    if (roll < 0) return participant;
  }
  return participants[participants.length - 1];
};
