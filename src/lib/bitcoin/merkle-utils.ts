import { hash256 } from './crypto-utils.js';

/**
 * Computes the Merkle Root of a list of transaction IDs.
 * @param txids Array of 32-byte Buffers (le).
 */
export function computeMerkleRoot(txids: Buffer[]): Buffer {
    if (txids.length === 0) return Buffer.alloc(32);

    let currentLevel = txids;

    while (currentLevel.length > 1) {
        const nextLevel: Buffer[] = [];
        for (let i = 0; i < currentLevel.length; i += 2) {
            const left = currentLevel[i]!;
            const right = (i + 1 < currentLevel.length) ? currentLevel[i + 1]! : left;
            nextLevel.push(hash256(Buffer.concat([left, right])));
        }
        currentLevel = nextLevel;
    }

    return currentLevel[0]!;
}
