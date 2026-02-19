import { Transaction, TransactionReport, Vin } from '../../types/index.js';
import { parseTransaction } from './transaction-parser.js';
import { classifyOutput, parseOpReturn, classifyInput } from './script-classifier.js';
import { disassembleScript } from './script-disassembler.js';
import { deriveAddress } from './address-utils.js';
import { isRBFSignaling, getLocktimeType, parseRelativeTimelock } from './timelock-utils.js';

/**
 * Analyzes a raw transaction and produces a comprehensive report.
 * @param rawTxHex Hex-encoded raw transaction.
 * @param prevouts Optional spent output data for fee calculation.
 */
export function analyzeTransaction(rawTxHex: string, prevouts: any[] = []): TransactionReport {
    const buffer = Buffer.from(rawTxHex, 'hex');
    const tx = parseTransaction(buffer);

    let totalInputSats = 0;

    // Enrich VINs
    for (const vin of tx.vin) {
        const prevout = prevouts.find(p => p.txid === vin.txid && p.vout === vin.vout);
        if (prevout) {
            vin.prevout = {
                value_sats: prevout.value_sats,
                script_pubkey_hex: prevout.script_pubkey_hex
            };
            totalInputSats += prevout.value_sats;
            vin.address = deriveAddress(prevout.script_pubkey_hex) || undefined;
            vin.script_type = classifyInput(vin, prevout.script_pubkey_hex);
        }

        vin.script_asm = disassembleScript(vin.script_sig_hex);
        vin.relative_timelock = parseRelativeTimelock(vin.sequence);

        // For P2WSH/P2SH-P2WSH, disassemble the witness script if present
        if (vin.witness && vin.witness.length > 0 && (vin.script_type === 'p2wsh' || vin.script_type === 'p2sh-p2wsh')) {
            const witnessScript = vin.witness[vin.witness.length - 1];
            if (witnessScript) {
                vin.witness_script_asm = disassembleScript(witnessScript);
            }
        }
    }

    // Enrich VOUTs
    let totalOutputSats = 0;
    for (const vout of tx.vout) {
        totalOutputSats += vout.value_sats;
        vout.script_asm = disassembleScript(vout.script_pubkey_hex);
        vout.script_type = classifyOutput(vout.script_pubkey_hex);
        vout.address = deriveAddress(vout.script_pubkey_hex);

        if (vout.script_type === 'op_return') {
            const opReturn = parseOpReturn(vout.script_pubkey_hex);
            vout.op_return_data_hex = opReturn.dataHex;
            vout.op_return_data_utf8 = opReturn.dataUtf8;
            vout.op_return_protocol = opReturn.protocol;
        }
    }

    const feeSats = totalInputSats > 0 ? totalInputSats - totalOutputSats : 0;
    const feeRate = tx.vbytes > 0 ? feeSats / tx.vbytes : 0;
    const rbf = isRBFSignaling(tx.vin);

    const warnings: Array<{ code: string }> = [];
    if (feeSats > 1000000 || feeRate > 200) warnings.push({ code: 'HIGH_FEE' });
    if (tx.vout.some(v => v.script_type !== 'op_return' && v.value_sats < 546)) warnings.push({ code: 'DUST_OUTPUT' });
    if (tx.vout.some(v => v.script_type === 'unknown')) warnings.push({ code: 'UNKNOWN_OUTPUT_SCRIPT' });
    if (rbf) warnings.push({ code: 'RBF_SIGNALING' });

    let segwitSavings = null;
    if (tx.segwit && tx.wtxid) {
        // Total bytes is tx.size_bytes
        // weight is tx.weight
        // weight_if_legacy: base_size * 4 (roughly, but we need the exact legacy size if we stripped witness)
        // Actually BIP141 discount calculation:
        // savings = 1 - (weight / (total_size * 4))
        // But the spec asks for weight_if_legacy
        const legacySize = computeLegacySize(tx);
        const weightIfLegacy = legacySize * 4;
        const nw = (tx.weight - tx.size_bytes) / 3;
        segwitSavings = {
            total_bytes: tx.size_bytes,
            weight_actual: tx.weight,
            weight_if_legacy: weightIfLegacy,
            savings_pct: Number(((1 - tx.weight / weightIfLegacy) * 100).toFixed(2)),
            non_witness_bytes: nw,
            witness_bytes: tx.size_bytes - nw
        };
    }

    return {
        ...tx,
        ok: true,
        network: 'mainnet',
        total_input_sats: totalInputSats,
        total_output_sats: totalOutputSats,
        fee_sats: feeSats,
        fee_rate_sat_vb: Number(feeRate.toFixed(2)),
        rbf_signaling: rbf,
        locktime_type: getLocktimeType(tx.locktime),
        locktime_value: tx.locktime,
        segwit_savings: segwitSavings,
        warnings
    };
}

function computeLegacySize(tx: Transaction): number {
    // Size = version(4) + vinCount + vins + voutCount + vouts + locktime(4)
    // Each vin in legacy: txid(32) + vout(4) + scriptSigLen + scriptSig + sequence(4)
    // Each vout in legacy: value(8) + scriptPubKeyLen + scriptPubKey
    let size = 8; // version + locktime
    size += varIntSize(tx.vin.length);
    for (const vin of tx.vin) {
        size += 32 + 4 + 4 + varIntSize(vin.script_sig_hex.length / 2) + (vin.script_sig_hex.length / 2);
    }
    size += varIntSize(tx.vout.length);
    for (const vout of tx.vout) {
        size += 8 + varIntSize(vout.script_pubkey_hex.length / 2) + (vout.script_pubkey_hex.length / 2);
    }
    return size;
}

function varIntSize(val: number): number {
    if (val < 0xfd) return 1;
    if (val <= 0xffff) return 3;
    if (val <= 0xffffffff) return 5;
    return 9;
}
