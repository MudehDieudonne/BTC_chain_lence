import { Base58Check } from './base58check.js';
import { Bech32 } from './bech32.js';

/**
 * Derives a Bitcoin mainnet address from a scriptPubKey.
 * @param scriptPubKeyHex The hex-encoded scriptPubKey.
 */
export function deriveAddress(scriptPubKeyHex: string): string | null {
    const buffer = Buffer.from(scriptPubKeyHex, 'hex');

    // P2PKH: OP_DUP OP_HASH160 <20 bytes> OP_EQUALVERIFY OP_CHECKSIG
    if (
        buffer.length === 25 &&
        buffer[0] === 0x76 &&
        buffer[1] === 0xa9 &&
        buffer[2] === 0x14 &&
        buffer[23] === 0x88 &&
        buffer[24] === 0xac
    ) {
        const hash = buffer.slice(3, 23);
        const payload = Buffer.concat([Buffer.from([0x00]), hash]); // 0x00 prefix for mainnet P2PKH
        return Base58Check.encode(payload);
    }

    // P2SH: OP_HASH160 <20 bytes> OP_EQUAL
    if (
        buffer.length === 23 &&
        buffer[0] === 0xa9 &&
        buffer[1] === 0x14 &&
        buffer[22] === 0x87
    ) {
        const hash = buffer.slice(2, 22);
        const payload = Buffer.concat([Buffer.from([0x05]), hash]); // 0x05 prefix for mainnet P2SH
        return Base58Check.encode(payload);
    }

    // SegWit (P2WPKH, P2WSH, P2TR)
    // OP_n <data>
    if (buffer.length >= 4 && buffer[0] >= 0x00 && buffer[0] <= 0x60 && buffer[1] === buffer.length - 2) {
        const version = buffer[0] === 0x00 ? 0 : buffer[0] - 0x50;
        const program = buffer.slice(2);

        if (version === 0) {
            if (program.length === 20 || program.length === 32) {
                return Bech32.toBech32('bc', 0, program);
            }
        } else if (version === 1) {
            if (program.length === 32) {
                return Bech32.toBech32('bc', 1, program);
            }
        }
    }

    return null;
}
