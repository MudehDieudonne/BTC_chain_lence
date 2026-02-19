import { Vin } from '../../types/index.js';

/**
 * Utility for detecting RBF (Replace-By-Fee) signaling.
 * BIP125: A transaction is considered to signal RBF if any of its inputs 
 * have an nSequence value less than 0xffffffff - 1.
 * @param vin List of transaction inputs.
 */
export function isRBFSignaling(vin: Vin[]): boolean {
    for (const input of vin) {
        if (input.sequence < 0xfffffffe) {
            return true;
        }
    }
    return false;
}

/**
 * Detects the type of absolute locktime based on nLockTime value.
 * @param locktime The nLockTime value.
 */
export function getLocktimeType(locktime: number): 'none' | 'block_height' | 'unix_timestamp' {
    if (locktime === 0) return 'none';
    if (locktime < 500000000) return 'block_height';
    return 'unix_timestamp';
}

/**
 * Parses relative timelocks (BIP68) from nSequence.
 * @param sequence The nSequence value of an input.
 */
export function parseRelativeTimelock(sequence: number): { enabled: boolean; type?: 'blocks' | 'time'; value?: number } {
    // If bit 31 is set, relative timelock is disabled
    if (sequence & (1 << 31)) {
        return { enabled: false };
    }

    // Bit 22 determines the type (0 = blocks, 1 = 512-second intervals)
    const isTimeBased = (sequence & (1 << 22)) !== 0;
    const value = sequence & 0xffff; // Lower 16 bits

    if (isTimeBased) {
        return {
            enabled: true,
            type: 'time',
            value: value * 512
        };
    } else {
        return {
            enabled: true,
            type: 'blocks',
            value: value
        };
    }
}
