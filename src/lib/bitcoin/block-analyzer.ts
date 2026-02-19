import { BufferReader, bufferToHex, reverseHex } from './parser-utils.js';
import { parseBlockHeader, extractBIP34Height } from './block-parser.js';
import { computeMerkleRoot } from './merkle-utils.js';
import { analyzeTransactionWithReader } from './analyzer.js';
import { decompressAmount, decompressScript } from './undo-parser.js';
import { BlockReport, TransactionReport } from '../../types/index.js';
import { xorDecode } from './xor-utils.js';

/**
 * Analyzes raw Bitcoin block data (`blk*.dat`) and undo data (`rev*.dat`).
 * @param blkBuffer Decoded block data.
 * @param revBuffer Decoded undo data.
 */
export async function analyzeBlocks(blkBuffer: Buffer, revBuffer: Buffer): Promise<BlockReport[]> {
    const blkReader = new BufferReader(blkBuffer);
    const revReader = new BufferReader(revBuffer);

    const reports: BlockReport[] = [];

    while (blkReader.remaining() > 0) {
        // Bitcoin blk files contain: [Network Magic (4)][Block Size (4)][Raw Block]
        if (blkReader.remaining() < 8) break;
        const magic = blkReader.readUInt32();
        if (magic === 0) break; // End of file padding

        const blockSize = blkReader.readUInt32();
        if (blkReader.remaining() < blockSize) break;
        const rawBlock = blkReader.readSlice(blockSize);

        reports.push(await analyzeSingleBlock(rawBlock, revReader));
    }

    return reports;
}

async function analyzeSingleBlock(rawBlock: Buffer, revReader: BufferReader): Promise<BlockReport> {
    const headerBuffer = rawBlock.slice(0, 80);
    const blockHeader = parseBlockHeader(headerBuffer);

    const txReader = new BufferReader(rawBlock.slice(80));
    const txCount = Number(txReader.readVarInt());

    const transactions: TransactionReport[] = [];
    const txids: Buffer[] = [];

    // rev data starts with VarInt count of transactions that have undo data (non-coinbase)
    const revTxCount = Number(revReader.readVarInt());

    // Script type summary for block_stats
    const scriptTypeSummary: Record<string, number> = {};

    let totalFees = 0;
    let totalWeight = 0;

    for (let i = 0; i < txCount; i++) {
        const isCoinbase = i === 0;
        let prevouts: any[] = [];

        // If not coinbase, parse undo data for this tx's inputs
        if (!isCoinbase) {
            const inputCount = Number(revReader.readVarInt());
            for (let j = 0; j < inputCount; j++) {
                const nHeightAndCoinbase = Number(revReader.readVarInt());
                const amountCompressed = revReader.readVarInt();
                const scriptPubKey = decompressScript(revReader);

                prevouts.push({
                    value_sats: Number(decompressAmount(amountCompressed)),
                    script_pubkey_hex: scriptPubKey.toString('hex')
                });
            }
        }

        // Now parse the tx from the block's current offset
        const txReport = analyzeTransactionWithReader(txReader, isCoinbase ? [] : prevouts);
        transactions.push(txReport);
        txids.push(Buffer.from(reverseHex(txReport.txid), 'hex'));

        totalWeight += txReport.weight;
        if (!isCoinbase) {
            totalFees += txReport.fee_sats;
        }

        // Update script type summary
        for (const vout of txReport.vout) {
            const type = vout.script_type;
            scriptTypeSummary[type] = (scriptTypeSummary[type] || 0) + 1;
        }
    }

    // Verify Merkle Root
    const computedMerkleRoot = reverseHex(computeMerkleRoot(txids).toString('hex'));
    blockHeader.merkle_root_valid = (computedMerkleRoot === blockHeader.merkle_root);

    const coinbase = transactions[0]!;
    const bip34Height = extractBIP34Height(coinbase.vin[0]!.script_sig_hex);

    return {
        ok: true,
        mode: 'block',
        block_header: blockHeader,
        tx_count: txCount,
        coinbase: {
            bip34_height: bip34Height,
            coinbase_script_hex: coinbase.vin[0]!.script_sig_hex,
            total_output_sats: coinbase.total_output_sats
        },
        transactions,
        block_stats: {
            total_fees_sats: totalFees,
            total_weight: totalWeight,
            avg_fee_rate_sat_vb: Number((totalFees / (totalWeight / 4)).toFixed(1)) || 0,
            script_type_summary: scriptTypeSummary
        }
    };
}
