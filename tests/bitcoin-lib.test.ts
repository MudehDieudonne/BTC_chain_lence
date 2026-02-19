import { describe, it, expect } from 'vitest';
import { parseTransaction } from '../src/lib/bitcoin/transaction-parser.js';
import { deriveAddress } from '../src/lib/bitcoin/address-utils.js';
import { classifyOutput } from '../src/lib/bitcoin/script-classifier.js';
import txFixtures from '../fixtures/transactions.json';

describe('Bitcoin Library', () => {
    it('should parse a legacy P2PKH transaction correctly', () => {
        const tx = parseTransaction(Buffer.from(txFixtures.p2pkh, 'hex'));
        expect(tx.segwit).toBe(false);
        expect(tx.vin.length).toBe(1);
        expect(tx.vout.length).toBe(2);

        const vout = tx.vout[0];
        expect(classifyOutput(vout.script_pubkey_hex)).toBe('p2pkh');
        expect(deriveAddress(vout.script_pubkey_hex)).toBe('15FN1r3grUCRZuCHDYjxW4eeNKGrn1FZaN');
    });

    it('should parse a SegWit P2WPKH transaction correctly', () => {
        const tx = parseTransaction(Buffer.from(txFixtures.p2wpkh, 'hex'));
        expect(tx.segwit).toBe(true);
        expect(tx.vin.length).toBe(1);
        expect(tx.vin[0].witness.length).toBe(2);

        const vout = tx.vout[0];
        expect(classifyOutput(vout.script_pubkey_hex)).toBe('p2wpkh');
    });
});
