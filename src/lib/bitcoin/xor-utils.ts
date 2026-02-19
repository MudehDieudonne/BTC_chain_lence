/**
 * XOR decodes a buffer using a given key.
 * Bitcoin Core obfuscates blk*.dat and rev*.dat files with an XOR key.
 * @param data The buffer to decode.
 * @param key The XOR key.
 */
export function xorDecode(data: Buffer, key: Buffer): Buffer {
    if (!key || key.length === 0 || key.every(b => b === 0)) {
        return data;
    }

    const result = Buffer.alloc(data.length);
    for (let i = 0; i < data.length; i++) {
        result[i] = data[i] ^ key[i % key.length];
    }
    return result;
}

/**
 * Reads the XOR key from the provided xor.dat file.
 * @param buffer The content of xor.dat.
 */
export function getXorKey(buffer: Buffer): Buffer {
    return buffer;
}
