import { describe, expect, it } from 'vitest';
import { encodeQrCode } from '../src/services/qrCode';
import { LAWS } from '../src/data/laws';

describe('Offline QR Code encoder', () => {
  it('encodes every real civic proposal URL into a valid square QR matrix with finder patterns', () => {
    for (const law of LAWS) {
      for (const url of [law.proposalUrl.pt, law.proposalUrl.en]) {
        const qr = encodeQrCode(url);
        expect(qr.size).toBeGreaterThanOrEqual(21);
        expect((qr.size - 17) % 4).toBe(0);
        expect(qr.modules).toHaveLength(qr.size);
        for (const row of qr.modules) expect(row).toHaveLength(qr.size);
        // Top-left, top-right, and bottom-left finder corners must be dark
        expect(qr.modules[0][0]).toBe(true);
        expect(qr.modules[3][3]).toBe(true);
        expect(qr.modules[0][qr.size - 1]).toBe(true);
        expect(qr.modules[qr.size - 1][0]).toBe(true);
      }
    }
  });
});
