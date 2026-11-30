export const ORDER_CLAIM_LABELS = {
  OPEN: "Открыта",
  IN_REVIEW: "На рассмотрении",
  RESOLVED: "Решена",
  REJECTED: "Отклонена",
} as const;

export type OrderClaimStatus = keyof typeof ORDER_CLAIM_LABELS;

export function isOrderClaimStatus(value: string): value is OrderClaimStatus {
  return Object.hasOwn(ORDER_CLAIM_LABELS, value);
}

export const MAX_CLAIM_PHOTOS = 5;
export const MAX_CLAIM_PHOTO_BYTES = 5 * 1024 * 1024;
export const MAX_CLAIM_TEXT_LENGTH = 2000;
