import fs from 'fs';
import path from 'path';
import { analyzeTransaction } from '../lib/bitcoin/analyzer.js';
import { analyzeBlocks } from '../lib/bitcoin/block-analyzer.js';
import { getXorKey, xorDecode } from '../lib/bitcoin/xor-utils.js';

async function main() {
    const args = process.argv.slice(2);

    if (args.length === 0) {
        console.log('Usage:');
        console.log('  Single Tx: cli.sh <hex_string>');
        console.log('  Block Data: cli.sh --block <blk_path> <rev_path> [xor_path]');
        process.exit(1);
    }

    const outDir = path.join(process.cwd(), 'out');
    if (!fs.existsSync(outDir)) {
        fs.mkdirSync(outDir, { recursive: true });
    }

    try {
        if (args[0] === '--block') {
            const blkPath = args[1];
            const revPath = args[2];
            const xorPath = args[3];

            if (!blkPath || !revPath) {
                console.error('Error: Block analysis requires both blk and rev file paths.');
                process.exit(1);
            }

            const xorKey = xorPath ? getXorKey(fs.readFileSync(xorPath)) : Buffer.alloc(0);
            const blkBuffer = xorDecode(fs.readFileSync(blkPath), xorKey);
            const revBuffer = xorDecode(fs.readFileSync(revPath), xorKey);

            console.log(`Analyzing blocks from ${path.basename(blkPath)}...`);
            const reports = await analyzeBlocks(blkBuffer, revBuffer);

            for (const report of reports) {
                const fileName = `block_${report.block_header.block_hash}.json`;
                fs.writeFileSync(path.join(outDir, fileName), JSON.stringify(report, null, 2));
                console.log(`Report generated: out/${fileName}`);
            }
        } else {
            const hex = args[0];
            console.log('Analyzing transaction...');
            const report = analyzeTransaction(hex);

            const fileName = `tx_${report.txid}.json`;
            fs.writeFileSync(path.join(outDir, fileName), JSON.stringify(report, null, 2));
            console.log(`Report generated: out/${fileName}`);
        }
    } catch (error: any) {
        console.error('Analysis failed:', error.message);
        process.exit(1);
    }
}

main();
