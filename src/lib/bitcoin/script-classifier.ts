import { disassembleScript } from './script-disassembler.js';

export type ScriptType = 'p2pkh' | 'p2sh' | 'p2wpkh' | 'p2wsh' | 'p2tr' | 'op_return' | 'unknown' | 'p2sh-p2wpkh' | 'p2sh-p2wsh' | 'p2tr_keypath' | 'p2tr_scriptpath';

/**
 * Classifies a scriptPubKey hex into its standard script type.
 * @param scriptPubKeyHex The hex-encoded scriptPubKey.
 */
export function classifyOutput(scriptPubKeyHex: string): ScriptType {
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
        return 'p2pkh';
    }

    // P2SH: OP_HASH160 <20 bytes> OP_EQUAL
    if (
        buffer.length === 23 &&
        buffer[0] === 0xa9 &&
        buffer[1] === 0x14 &&
        buffer[22] === 0x87
    ) {
        return 'p2sh';
    }

    // SegWit (P2WPKH, P2WSH, P2TR)
    // OP_n <data>
    if (buffer.length >= 4 && buffer[0] >= 0x00 && buffer[0] <= 0x60 && buffer[1] === buffer.length - 2) {
        const version = buffer[0] === 0x00 ? 0 : buffer[0] - 0x50;
        const dataLen = buffer[1];

        if (version === 0) {
            if (dataLen === 0x14) return 'p2wpkh';
            if (dataLen === 0x20) return 'p2wsh';
        } else if (version === 1) {
            if (dataLen === 0x20) return 'p2tr';
        }
    }

    // OP_RETURN
    if (buffer[0] === 0x6a) {
        return 'op_return';
    }

    return 'unknown';
}

/**
 * Information extracted from an OP_RETURN output.
 */
export interface OpReturnInfo {
    dataHex: string;
    dataUtf8: string | null;
    protocol: string;
}

/**
 * Parses OP_RETURN data and identifies common protocols.
 * @param scriptPubKeyHex The hex-encoded scriptPubKey.
 */
export function parseOpReturn(scriptPubKeyHex: string): OpReturnInfo {
    const buffer = Buffer.from(scriptPubKeyHex, 'hex');
    let dataHex = '';
    let i = 1; // skip OP_RETURN

    while (i < buffer.length) {
        const opcode = buffer[i++];
        let len = 0;
        if (opcode >= 0x01 && opcode <= 0x4b) {
            len = opcode;
        } else if (opcode === 0x4c) {
            len = buffer.readUInt8(i++);
        } else if (opcode === 0x4d) {
            len = buffer.readUInt16LE(i);
            i += 2;
        } else if (opcode === 0x4e) {
            len = buffer.readUInt32LE(i);
            i += 4;
        } else {
            continue; // Skip non-push opcodes in OP_RETURN (though they shouldn't really be there)
        }
        dataHex += buffer.slice(i, i + len).toString('hex');
        i += len;
    }

    let dataUtf8: string | null = null;
    try {
        const dataBuffer = Buffer.from(dataHex, 'hex');
        const decoded = dataBuffer.toString('utf8');
        // Check if it's actually valid UTF-8 (not containing replacement characters if possible, or just verify)
        // A simple way is to re-encode and check
        if (Buffer.from(decoded, 'utf8').equals(dataBuffer)) {
            dataUtf8 = decoded;
        }
    } catch (e) {
        dataUtf8 = null;
    }

    let protocol = 'unknown';
    if (dataHex.startsWith('6f6d6e69')) {
        protocol = 'omni';
    } else if (dataHex.startsWith('0109f91102')) {
        protocol = 'opentimestamps';
    }

    return { dataHex, dataUtf8, protocol };
}

/**
 * Classifies an input's spend type based on its scriptSig, witness, and prevout scriptPubKey.
 */
export function classifyInput(vin: { script_sig_hex: string, witness: string[] }, prevoutScriptPubKeyHex: string): ScriptType {
    const prevoutType = classifyOutput(prevoutScriptPubKeyHex);
    const scriptSigBuffer = Buffer.from(vin.script_sig_hex, 'hex');

    // P2PKH
    if (prevoutType === 'p2pkh') return 'p2pkh';

    // P2SH variants (Nested SegWit)
    if (prevoutType === 'p2sh') {
        // Check scriptSig for P2SH-P2WPKH or P2SH-P2WSH
        // For nested SegWit, scriptSig contains a push of the redeemScript which is 0014... or 0020...
        if (scriptSigBuffer.length > 0) {
            const redeemScript = scriptSigBuffer.slice(1); // assuming a single push
            if (redeemScript.length === 22 && redeemScript[0] === 0x00 && redeemScript[1] === 0x14) return 'p2sh-p2wpkh';
            if (redeemScript.length === 34 && redeemScript[0] === 0x00 && redeemScript[1] === 0x20) return 'p2sh-p2wsh';
        }
    }

    // P2WPKH/P2WSH
    if (prevoutType === 'p2wpkh') return 'p2wpkh';
    if (prevoutType === 'p2wsh') return 'p2wsh';

    // P2TR
    if (prevoutType === 'p2tr') {
        if (vin.witness.length === 1) return 'p2tr_keypath';
        if (vin.witness.length >= 2) {
            const lastItem = vin.witness[vin.witness.length - 1];
            if (lastItem && (lastItem.startsWith('c0') || lastItem.startsWith('c1'))) {
                return 'p2tr_scriptpath';
            }
        }
        return 'p2tr_keypath'; // Default to keypath if unclear
    }

    return 'unknown';
}
