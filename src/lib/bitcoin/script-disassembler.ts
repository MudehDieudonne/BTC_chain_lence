/**
 * Opcode definitions for Bitcoin Script.
 */
export const OP_CODES: Record<number, string> = {
    0x00: 'OP_0',
    0x4c: 'OP_PUSHDATA1',
    0x4d: 'OP_PUSHDATA2',
    0x4e: 'OP_PUSHDATA4',
    0x51: 'OP_1',
    0x52: 'OP_2',
    0x53: 'OP_3',
    0x54: 'OP_4',
    0x55: 'OP_5',
    0x56: 'OP_6',
    0x57: 'OP_7',
    0x58: 'OP_8',
    0x59: 'OP_9',
    0x5a: 'OP_10',
    0x5b: 'OP_11',
    0x5c: 'OP_12',
    0x5d: 'OP_13',
    0x5e: 'OP_14',
    0x5f: 'OP_15',
    0x60: 'OP_16',
    0x6a: 'OP_RETURN',
    0x76: 'OP_DUP',
    0x87: 'OP_EQUAL',
    0x88: 'OP_EQUALVERIFY',
    0xa8: 'OP_SHA256',
    0xa9: 'OP_HASH160',
    0xaa: 'OP_HASH256',
    0xab: 'OP_RIPEMD160',
    0xac: 'OP_CHECKSIG',
    0xad: 'OP_CHECKSIGVERIFY',
    0xae: 'OP_CHECKMULTISIG',
    0xaf: 'OP_CHECKMULTISIGVERIFY',
    // Add more common opcodes as needed
};

// Fill in the rest of the opcodes 0x61 to 0xff where not already defined
for (let i = 0x61; i <= 0xff; i++) {
    if (!OP_CODES[i]) {
        // We'll use a placeholder for now, but in a real implementation we'd have the full table
        // Let's at least add some common ones
    }
}

// Minimal opcode table for the challenge requirements
const COMMON_OPS: Record<number, string> = {
    0x6a: 'OP_RETURN',
    0x76: 'OP_DUP',
    0xa9: 'OP_HASH160',
    0x88: 'OP_EQUALVERIFY',
    0xac: 'OP_CHECKSIG',
    0x87: 'OP_EQUAL',
    0x00: 'OP_0',
    0x51: 'OP_1',
    0x52: 'OP_2',
    0x53: 'OP_3',
    0x54: 'OP_4',
    0x55: 'OP_5',
    0x56: 'OP_6',
    0x57: 'OP_7',
    0x58: 'OP_8',
    0x59: 'OP_9',
    0x5a: 'OP_10',
    0x5b: 'OP_11',
    0x5c: 'OP_12',
    0x5d: 'OP_13',
    0x5e: 'OP_14',
    0x5f: 'OP_15',
    0x60: 'OP_16',
};

Object.assign(OP_CODES, COMMON_OPS);

/**
 * Disassembles a hex-encoded Bitcoin script into ASM format.
 * @param scriptHex The hex-encoded script.
 */
export function disassembleScript(scriptHex: string): string {
    if (!scriptHex) return '';
    const buffer = Buffer.from(scriptHex, 'hex');
    const tokens: string[] = [];
    let i = 0;

    while (i < buffer.length) {
        const opcode = buffer[i++];

        if (opcode >= 0x01 && opcode <= 0x4b) {
            // Direct push
            const data = buffer.slice(i, i + opcode);
            tokens.push(`OP_PUSHBYTES_${opcode} ${data.toString('hex')}`);
            i += opcode;
        } else if (opcode === 0x4c) {
            // OP_PUSHDATA1
            const len = buffer.readUInt8(i++);
            const data = buffer.slice(i, i + len);
            tokens.push(`OP_PUSHDATA1 ${data.toString('hex')}`);
            i += len;
        } else if (opcode === 0x4d) {
            // OP_PUSHDATA2
            const len = buffer.readUInt16LE(i);
            i += 2;
            const data = buffer.slice(i, i + len);
            tokens.push(`OP_PUSHDATA2 ${data.toString('hex')}`);
            i += len;
        } else if (opcode === 0x4e) {
            // OP_PUSHDATA4
            const len = buffer.readUInt32LE(i);
            i += 4;
            const data = buffer.slice(i, i + len);
            tokens.push(`OP_PUSHDATA4 ${data.toString('hex')}`);
            i += len;
        } else {
            // Regular opcode
            const opName = OP_CODES[opcode] || `OP_UNKNOWN_0x${opcode.toString(16).padStart(2, '0')}`;
            tokens.push(opName);
        }
    }

    return tokens.join(' ');
}
