/**
 * Computes the weight and vBytes of a transaction components.
 * BIP141: Weight = (Base Size * 3) + Total Size
 * vBytes = Weight / 4 (rounded up)
 */
export const WeightUtils = {
    calculateWeight(baseSize: number, totalSize: number): number {
        return baseSize * 3 + totalSize;
    },

    calculateVBytes(weight: number): number {
        return Math.ceil(weight / 4);
    }
};
