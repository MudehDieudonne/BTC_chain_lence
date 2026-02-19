const ALPHABET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';

/**
 * Bech32 / Bech32m encoding and decoding.
 * Based on BIP173 and BIP350.
 */
export const Bech32 = {
    encodingConst(version: number): number {
        return version === 0 ? 1 : 0x2bc830a3;
    },

    polymod(values: number[]): number {
        const GENERATOR = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
        let chk = 1;
        for (const v of values) {
            const top = chk >> 25;
            chk = ((chk & 0x1ffffff) << 5) ^ v;
            for (let i = 0; i < 5; i++) {
                if ((top >> i) & 1) {
                    chk ^= GENERATOR[i];
                }
            }
        }
        return chk;
    },

    hrpExpand(hrp: string): number[] {
        const res: number[] = [];
        for (let i = 0; i < hrp.length; i++) {
            res.push(hrp.charCodeAt(i) >> 5);
        }
        res.push(0);
        for (let i = 0; i < hrp.length; i++) {
            res.push(hrp.charCodeAt(i) & 31);
        }
        return res;
    },

    createChecksum(hrp: string, data: number[], version: number): number[] {
        const values = this.hrpExpand(hrp).concat(data).concat([0, 0, 0, 0, 0, 0]);
        const mod = this.polymod(values) ^ this.encodingConst(version);
        const res: number[] = [];
        for (let i = 0; i < 6; i++) {
            res.push((mod >> (5 * (5 - i))) & 31);
        }
        return res;
    },

    encode(hrp: string, data: number[], version: number): string {
        const combined = data.concat(this.createChecksum(hrp, data, version));
        let res = hrp + '1';
        for (const v of combined) {
            res += ALPHABET[v];
        }
        return res;
    },

    convertBits(data: number[], from: number, to: number, pad: boolean): number[] | null {
        let acc = 0;
        let bits = 0;
        const res: number[] = [];
        const maxv = (1 << to) - 1;
        for (const v of data) {
            if (v < 0 || v >> from !== 0) return null;
            acc = (acc << from) | v;
            bits += from;
            while (bits >= to) {
                bits -= to;
                res.push((acc >> bits) & maxv);
            }
        }
        if (pad) {
            if (bits > 0) {
                res.push((acc << (to - bits)) & maxv);
            }
        } else if (bits >= from || (acc << (to - bits)) & maxv) {
            return null;
        }
        return res;
    },

    toBech32(hrp: string, version: number, program: Buffer): string {
        const data = [version].concat(this.convertBits(Array.from(program), 8, 5, true)!);
        return this.encode(hrp, data, version);
    }
};
