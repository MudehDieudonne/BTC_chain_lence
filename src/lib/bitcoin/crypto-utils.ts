import * as crypto from 'crypto';

/**
 * SHA256 hash function.
 */
export function sha256(data: Buffer): Buffer {
    return crypto.createHash('sha256').update(data).digest();
}

/**
 * RIPEMD160 hash function.
 */
export function ripemd160(data: Buffer): Buffer {
    return crypto.createHash('ripemd160').update(data).digest();
}

/**
 * Double SHA256 (Hash256). Used for TXIDs and Merkle Roots.
 */
export function hash256(data: Buffer): Buffer {
    return sha256(sha256(data));
}

/**
 * SHA256 followed by RIPEMD160 (Hash160). Used for addresses.
 */
export function hash160(data: Buffer): Buffer {
    return ripemd160(sha256(data));
}
