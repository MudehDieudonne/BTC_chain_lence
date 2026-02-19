/**
 * BufferReader is a helper class for reading data from a Buffer sequentially.
 * It tracks the current offset and provides methods for reading common Bitcoin data types.
 */
export class BufferReader {
    private offset: number = 0;
    private buffer: Buffer;

    constructor(buffer: Buffer) {
        this.buffer = buffer;
    }

    /**
     * Reads a fixed number of bytes from the buffer.
     * @param length The number of bytes to read.
     */
    readSlice(length: number): Buffer {
        if (this.offset + length > this.buffer.length) {
            throw new Error(`Buffer overflow: tried to read ${length} bytes at offset ${this.offset}`);
        }
        const slice = this.buffer.slice(this.offset, this.offset + length);
        this.offset += length;
        return slice;
    }

    /**
     * Reads a 32-bit unsigned integer (little-endian).
     */
    readUInt32(): number {
        const val = this.buffer.readUInt32LE(this.offset);
        this.offset += 4;
        return val;
    }

    /**
     * Reads a 64-bit unsigned integer (little-endian) as a BigInt.
     */
    readUInt64(): bigint {
        const val = this.buffer.readBigUInt64LE(this.offset);
        this.offset += 8;
        return val;
    }

    /**
     * Reads a single byte.
     */
    readUInt8(): number {
        const val = this.buffer.readUInt8(this.offset);
        this.offset += 1;
        return val;
    }

    /**
     * Reads a Variable Length Integer (VarInt) as defined in the Bitcoin protocol.
     * @see https://en.bitcoin.it/wiki/Protocol_documentation#Variable_length_integer
     */
    readVarInt(): bigint {
        const first = this.readUInt8();
        if (first < 0xfd) {
            return BigInt(first);
        } else if (first === 0xfd) {
            const val = this.buffer.readUInt16LE(this.offset);
            this.offset += 2;
            return BigInt(val);
        } else if (first === 0xfe) {
            const val = this.buffer.readUInt32LE(this.offset);
            this.offset += 4;
            return BigInt(val);
        } else {
            const val = this.buffer.readBigUInt64LE(this.offset);
            this.offset += 8;
            return val;
        }
    }

    /**
     * Returns the remaining number of bytes in the buffer.
     */
    remaining(): number {
        return this.buffer.length - this.offset;
    }

    /**
     * Returns the current offset in the buffer.
     */
    getOffset(): number {
        return this.offset;
    }

    /**
     * Sets the current offset in the buffer.
     * @param offset The new offset.
     */
    seek(offset: number): void {
        if (offset < 0 || offset > this.buffer.length) {
            throw new Error(`Invalid seek offset: ${offset}`);
        }
        this.offset = offset;
    }

    /**
     * Returns the remaining part of the buffer.
     */
    remainingBuffer(): Buffer {
        return this.buffer.slice(this.offset);
    }

    /**
     * Returns the full buffer.
     */
    getBuffer(): Buffer {
        return this.buffer;
    }
}

/**
 * Converts a hex string to a Buffer.
 * @param hex The hex string to convert.
 */
export function hexToBuffer(hex: string): Buffer {
    return Buffer.from(hex, 'hex');
}

/**
 * Converts a Buffer to a hex string.
 * @param buffer The buffer to convert.
 */
export function bufferToHex(buffer: Buffer): string {
    return buffer.toString('hex');
}

/**
 * Reverses the byte order of a hex string (useful for TXIDs and block hashes).
 * @param hex The hex string to reverse.
 */
export function reverseHex(hex: string): string {
    const buffer = hexToBuffer(hex);
    return buffer.reverse().toString('hex');
}
