export interface Letter {
  id: string;
  createdAt: number;
  opensAt: number;
  body?: string;
}

export const letterLimit = 5000;

export function validLetter(body: string, opensAt: number, now: number) {
  return (
    body.trim().length > 0 &&
    body.length <= letterLimit &&
    Number.isSafeInteger(opensAt) &&
    opensAt <= 8_640_000_000_000_000 &&
    opensAt > now
  );
}
