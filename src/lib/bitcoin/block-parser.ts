import { BufferReader, bufferToHex, reverseHex } from './parser-utils.js';
import { hash256 } from './crypto-utils.js';
import { BlockHeader } from '../../types/index.js';
import { computeMerkleRoot } from './merkle-utils.js';
import { parseTransaction } from './transaction-parser.js';

/**
 * Parses an 80-byte Bitcoin block header.
 * @param buffer The 80-byte header buffer.
 */
export function parseBlockHeader(buffer: Buffer): BlockHeader {
    const reader = new BufferReader(buffer);
    const version = reader.readUInt32();
    const prevBlockHash = reverseHex(bufferToHex(reader.readSlice(32)));
    const merkleRoot = reverseHex(bufferToHex(reader.readSlice(32)));
    const timestamp = reader.readUInt32();
    const bits = bufferToHex(reader.readSlice(4)); // Standard to show bits as hex
    const nonce = reader.readUInt32();

    const blockHash = reverseHex(hash256(buffer).toString('hex'));

    return {
        version,
        prev_block_hash: prevBlockHash,
        merkle_root: merkleRoot,
        merkle_root_valid: false, // Updated after tx parsing
        timestamp,
        bits,
        nonce,
        block_hash: blockHash
    };
}

/**
 * Extracts the BIP34 block height from a coinbase scriptSig.
 * @param scriptSigHex The hex-encoded scriptSig of the coinbase input.
 */
export function extractBIP34Height(scriptSigHex: string): number {
    const buffer = Buffer.from(scriptSigHex, 'hex');
    if (buffer.length === 0) return 0;

    const len = buffer[0]!;
    if (len === 0 || len > 4) return 0;

    const heightBuffer = buffer.slice(1, 1 + len);
    let height = 0;
    for (let i = 0; i < heightBuffer.length; i++) {
        height |= (heightBuffer[i]! << (8 * i));
    }
    return height;
}
