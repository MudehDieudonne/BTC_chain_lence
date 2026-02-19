import { BufferReader, bufferToHex, reverseHex } from './parser-utils.js';
import { hash256 } from './crypto-utils.js';
import { Transaction, Vin, Vout } from '../../types/index.js';

/**
 * Parses a raw Bitcoin transaction from a Buffer.
 * Supports both Legacy and SegWit formats.
 * @param buffer The raw transaction bytes.
 */
export function parseTransaction(buffer: Buffer): Transaction {
    const reader = new BufferReader(buffer);
    const version = reader.readUInt32();

    // Check for SegWit marker and flag
    let segwit = false;
    const currentOffset = reader.getOffset();
    const marker = reader.readUInt8();
    const flag = reader.readUInt8();

    if (marker === 0x00 && flag === 0x01) {
        segwit = true;
    } else {
        // Not SegWit, reset offset
        // Actually we need to be careful, reader.getOffset() was before marker/flag
        // So we just seek back to where marker was
        // But BufferReader doesn't have seek, let's add it or just recreate
        const newReader = new BufferReader(buffer);
        newReader.readUInt32(); // skip version
        // Now newReader is at the same point as reader would be if we didn't read marker/flag
        return parseLegacyTransaction(newReader, buffer, version);
    }

    return parseSegWitTransaction(reader, buffer, version);
}

function parseLegacyTransaction(reader: BufferReader, rawBuffer: Buffer, version: number): Transaction {
    const vinCount = Number(reader.readVarInt());
    const vin: Vin[] = [];
    for (let i = 0; i < vinCount; i++) {
        vin.push(parseVin(reader));
    }

    const voutCount = Number(reader.readVarInt());
    const vout: Vout[] = [];
    for (let i = 0; i < voutCount; i++) {
        vout.push(parseVout(reader, i));
    }

    const locktime = reader.readUInt32();

    // For legacy transactions, TXID is double-sha256 of the raw bytes
    const txid = reverseHex(hash256(rawBuffer).toString('hex'));

    return {
        txid,
        wtxid: null,
        version,
        locktime,
        segwit: false,
        vin,
        vout,
        size_bytes: rawBuffer.length,
        weight: rawBuffer.length * 4,
        vbytes: rawBuffer.length,
    };
}

function parseSegWitTransaction(reader: BufferReader, rawBuffer: Buffer, version: number): Transaction {
    const vinCount = Number(reader.readVarInt());
    const vin: Vin[] = [];
    for (let i = 0; i < vinCount; i++) {
        vin.push(parseVin(reader));
    }

    const voutCount = Number(reader.readVarInt());
    const vout: Vout[] = [];
    for (let i = 0; i < voutCount; i++) {
        vout.push(parseVout(reader, i));
    }

    // Witness data
    for (let i = 0; i < vinCount; i++) {
        const witnessItemsCount = Number(reader.readVarInt());
        const witnessItems: string[] = [];
        for (let j = 0; j < witnessItemsCount; j++) {
            const itemLen = Number(reader.readVarInt());
            witnessItems.push(bufferToHex(reader.readSlice(itemLen)));
        }
        vin[i].witness = witnessItems;
    }

    const locktime = reader.readUInt32();

    // TXID for SegWit is double-sha256 of [version][vin][vout][locktime] (WITHOUT marker, flag, and witness)
    const txid = computeTxid(version, vin, vout, locktime);
    // WTXID is double-sha256 of the full raw bytes
    const wtxid = reverseHex(hash256(rawBuffer).toString('hex'));

    // Calculate weight and vbytes
    const baseSize = computeBaseSize(version, vin, vout, locktime);
    const totalSize = rawBuffer.length;
    const weight = baseSize * 3 + totalSize;
    const vbytes = Math.ceil(weight / 4);

    return {
        txid,
        wtxid,
        version,
        locktime,
        segwit: true,
        vin,
        vout,
        size_bytes: totalSize,
        weight,
        vbytes,
    };
}

function parseVin(reader: BufferReader): Vin {
    const txid = reverseHex(bufferToHex(reader.readSlice(32)));
    const vout = reader.readUInt32();
    const scriptSigLen = Number(reader.readVarInt());
    const scriptSigHex = bufferToHex(reader.readSlice(scriptSigLen));
    const sequence = reader.readUInt32();

    return {
        txid,
        vout,
        sequence,
        script_sig_hex: scriptSigHex,
        witness: [],
    };
}

function parseVout(reader: BufferReader, n: number): Vout {
    const value_sats = Number(reader.readUInt64());
    const scriptPubKeyLen = Number(reader.readVarInt());
    const scriptPubKeyHex = bufferToHex(reader.readSlice(scriptPubKeyLen));

    return {
        n,
        value_sats,
        script_pubkey_hex: scriptPubKeyHex,
        script_asm: '', // To be filled by disassembler
        script_type: 'unknown', // To be filled by classifier
        address: null, // To be filled by classifier
    };
}

function computeTxid(version: number, vin: Vin[], vout: Vout[], locktime: number): string {
    const buffer = serializeLegacy(version, vin, vout, locktime);
    return reverseHex(hash256(buffer).toString('hex'));
}

function computeBaseSize(version: number, vin: Vin[], vout: Vout[], locktime: number): number {
    return serializeLegacy(version, vin, vout, locktime).length;
}

function serializeLegacy(version: number, vin: Vin[], vout: Vout[], locktime: number): Buffer {
    const buffers: Buffer[] = [];

    const v = Buffer.alloc(4);
    v.writeUInt32LE(version);
    buffers.push(v);

    buffers.push(writeVarInt(vin.length));
    for (const input of vin) {
        buffers.push(Buffer.from(reverseHex(input.txid), 'hex'));
        const vo = Buffer.alloc(4);
        vo.writeUInt32LE(input.vout);
        buffers.push(vo);
        const ss = Buffer.from(input.script_sig_hex, 'hex');
        buffers.push(writeVarInt(ss.length));
        buffers.push(ss);
        const seq = Buffer.alloc(4);
        seq.writeUInt32LE(input.sequence);
        buffers.push(seq);
    }

    buffers.push(writeVarInt(vout.length));
    for (const output of vout) {
        const val = Buffer.alloc(8);
        val.writeBigUInt64LE(BigInt(output.value_sats));
        buffers.push(val);
        const spk = Buffer.from(output.script_pubkey_hex, 'hex');
        buffers.push(writeVarInt(spk.length));
        buffers.push(spk);
    }

    const lt = Buffer.alloc(4);
    lt.writeUInt32LE(locktime);
    buffers.push(lt);

    return Buffer.concat(buffers);
}

function writeVarInt(val: number): Buffer {
    if (val < 0xfd) {
        const b = Buffer.alloc(1);
        b.writeUInt8(val);
        return b;
    } else if (val <= 0xffff) {
        const b = Buffer.alloc(3);
        b.writeUInt8(0xfd);
        b.writeUInt16LE(val, 1);
        return b;
    } else if (val <= 0xffffffff) {
        const b = Buffer.alloc(5);
        b.writeUInt8(0xfe);
        b.writeUInt32LE(val, 1);
        return b;
    } else {
        const b = Buffer.alloc(9);
        b.writeUInt8(0xff);
        b.writeBigUInt64LE(BigInt(val), 1);
        return b;
    }
}
