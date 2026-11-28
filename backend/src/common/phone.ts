import { BadRequestException } from '@nestjs/common';

/**
 * Normalizes an Indian mobile number to E.164 (+91XXXXXXXXXX).
 * Accepts "9876543210", "09876543210", "919876543210", "+91 98765-43210".
 */
export function normalizeIndianPhone(input: string): string {
  const digits = (input ?? '').replace(/\D/g, '');
  let local = digits;
  if (digits.length === 12 && digits.startsWith('91')) local = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith('0')) local = digits.slice(1);

  if (!/^[6-9]\d{9}$/.test(local)) {
    throw new BadRequestException('Enter a valid 10-digit Indian mobile number');
  }
  return `+91${local}`;
}
