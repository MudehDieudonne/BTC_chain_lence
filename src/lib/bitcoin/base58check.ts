import { hash256 } from './crypto-utils.js';

const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

/**
 * Base58Check encoding and decoding.
 */
export const Base58Check = {
    encode(payload: Buffer): string {
        const checksum = hash256(payload).slice(0, 4);
        const data = Buffer.concat([payload, checksum]);

        let x = BigInt('0x' + data.toString('hex'));
        const output: string[] = [];
        const base = BigInt(58);

        while (x > 0n) {
            const mod = Number(x % base);
            x = x / base;
            output.push(ALPHABET[mod]);
        }

        // Add leading 1s for leading 0 bytes
        for (let i = 0; i < data.length && data[i] === 0; i++) {
            output.push(ALPHABET[0]);
        }

        return output.reverse().join('');
    }
};
