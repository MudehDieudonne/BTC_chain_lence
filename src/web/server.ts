import express from 'express';
import path from 'path';
import multer from 'multer';
import { analyzeTransaction } from '../lib/bitcoin/analyzer.js';
import { analyzeBlocks } from '../lib/bitcoin/block-analyzer.js';
import { getXorKey, xorDecode } from '../lib/bitcoin/xor-utils.js';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = process.env.PORT || 3000;

// Setup multer for file uploads
const upload = multer({ storage: multer.memoryStorage() });

app.use(express.json({ limit: '50mb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/health', (req, res) => {
    res.json({ ok: true });
});

app.post('/api/analyze/tx', (req, res) => {
    try {
        const { hex } = req.body;
        if (!hex) return res.status(400).json({ error: 'Hex string required' });
        const report = analyzeTransaction(hex);
        res.json(report);
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/analyze/block', upload.fields([
    { name: 'blk', maxCount: 1 },
    { name: 'rev', maxCount: 1 },
    { name: 'xor', maxCount: 1 }
]), async (req, res) => {
    try {
        const files = req.files as { [fieldname: string]: Express.Multer.File[] };
        if (!files.blk || !files.rev) {
            return res.status(400).json({ error: 'Both blk and rev files are required' });
        }

        const xorKey = files.xor ? getXorKey(files.xor[0].buffer) : Buffer.alloc(0);
        const blkBuffer = xorDecode(files.blk[0].buffer, xorKey);
        const revBuffer = xorDecode(files.rev[0].buffer, xorKey);

        const reports = await analyzeBlocks(blkBuffer, revBuffer);
        res.json(reports);
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

app.listen(port, () => {
    console.log(`Web Visualizer running at http://localhost:${port}`);
});
