export interface Transaction {
    txid: string;
    wtxid: string | null;
    version: number;
    locktime: number;
    segwit: boolean;
    vin: Vin[];
    vout: Vout[];
    size_bytes: number;
    weight: number;
    vbytes: number;
}

export interface Vin {
    txid: string;
    vout: number;
    sequence: number;
    script_sig_hex: string;
    script_asm?: string;
    witness: string[];
    script_type?: string;
    address?: string | null;
    prevout?: {
        value_sats: number;
        script_pubkey_hex: string;
    };
    relative_timelock?: {
        enabled: boolean;
        type?: 'blocks' | 'time';
        value?: number;
    };
    witness_script_asm?: string;
}

export interface Vout {
    n: number;
    value_sats: number;
    script_pubkey_hex: string;
    script_asm: string;
    script_type: string;
    address: string | null;
    op_return_data_hex?: string;
    op_return_data_utf8?: string | null;
    op_return_protocol?: string;
}

export interface BlockHeader {
    version: number;
    prev_block_hash: string;
    merkle_root: string;
    merkle_root_valid: boolean;
    timestamp: number;
    bits: string;
    nonce: number;
    block_hash: string;
}

export interface BlockReport {
    ok: boolean;
    mode: 'block';
    block_header: BlockHeader;
    tx_count: number;
    coinbase: {
        bip34_height: number;
        coinbase_script_hex: string;
        total_output_sats: number;
    };
    transactions: TransactionReport[];
    block_stats: {
        total_fees_sats: number;
        total_weight: number;
        avg_fee_rate_sat_vb: number;
        script_type_summary: Record<string, number>;
    };
}

export interface TransactionReport extends Transaction {
    ok: boolean;
    network: string;
    total_input_sats: number;
    total_output_sats: number;
    fee_sats: number;
    fee_rate_sat_vb: number;
    rbf_signaling: boolean;
    locktime_type: 'none' | 'block_height' | 'unix_timestamp';
    locktime_value: number;
    segwit_savings: {
        witness_bytes: number;
        non_witness_bytes: number;
        total_bytes: number;
        weight_actual: number;
        weight_if_legacy: number;
        savings_pct: number;
    } | null;
    warnings: Array<{ code: string }>;
}

export interface ErrorReport {
    ok: false;
    error: {
        code: string;
        message: string;
    };
}
