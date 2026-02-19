const elements = {
    navTx: document.getElementById('nav-tx'),
    navBlock: document.getElementById('nav-block'),
    txContainer: document.getElementById('tx-input-container'),
    blockContainer: document.getElementById('block-input-container'),
    btnAnalyzeTx: document.getElementById('btn-analyze-tx'),
    btnAnalyzeBlock: document.getElementById('btn-analyze-block'),
    txHex: document.getElementById('tx-hex'),
    blkFile: document.getElementById('blk-file'),
    revFile: document.getElementById('rev-file'),
    xorFile: document.getElementById('xor-file'),
    loader: document.getElementById('loader'),
    results: document.getElementById('results-section')
};

// Toggle navigation
elements.navTx.addEventListener('click', (e) => {
    e.preventDefault();
    elements.navTx.classList.add('active');
    elements.navBlock.classList.remove('active');
    elements.txContainer.classList.remove('hidden');
    elements.blockContainer.classList.add('hidden');
});

elements.navBlock.addEventListener('click', (e) => {
    e.preventDefault();
    elements.navBlock.classList.add('active');
    elements.navTx.classList.remove('active');
    elements.blockContainer.classList.remove('hidden');
    elements.txContainer.classList.add('hidden');
});

// Analyze Transaction
elements.btnAnalyzeTx.addEventListener('click', async () => {
    const hex = elements.txHex.value.trim();
    if (!hex) return alert('Please paste a hex string');

    showLoader(true);
    try {
        const response = await fetch('/api/analyze/tx', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ hex })
        });
        const data = await response.json();
        renderTxReport(data);
    } catch (err) {
        alert('Analysis failed: ' + err.message);
    } finally {
        showLoader(false);
    }
});

// Analyze Block
elements.btnAnalyzeBlock.addEventListener('click', async () => {
    const blk = elements.blkFile.files[0];
    const rev = elements.revFile.files[0];
    const xor = elements.xorFile.files[0];

    if (!blk || !rev) return alert('Please select both blk and rev files');

    const formData = new FormData();
    formData.append('blk', blk);
    formData.append('rev', rev);
    if (xor) formData.append('xor', xor);

    showLoader(true);
    try {
        const response = await fetch('/api/analyze/block', {
            method: 'POST',
            body: formData
        });
        const data = await response.json();
        renderBlockReports(data);
    } catch (err) {
        alert('Analysis failed: ' + err.message);
    } finally {
        showLoader(false);
    }
});

function showLoader(show) {
    if (show) {
        elements.loader.classList.remove('hidden');
        elements.results.classList.add('hidden');
    } else {
        elements.loader.classList.add('hidden');
        elements.results.classList.remove('hidden');
    }
}

function renderTxReport(report) {
    elements.results.innerHTML = `
        <div class="report-container fade-in">
            <div class="card">
                <h3>Transaction Overview</h3>
                <div class="stats-grid">
                    <div class="stat-item">
                        <div class="stat-label">TXID</div>
                        <div class="stat-value" style="font-size: 0.9rem; font-family: monospace;">${report.txid}</div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-label">Size / Weight</div>
                        <div class="stat-value">${report.size_bytes} B / ${report.weight} WU</div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-label">Fee / Rate</div>
                        <div class="stat-value">${report.fee_sats} sats (${report.fee_rate_sat_vb} sat/vB)</div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-label">Version / Locktime</div>
                        <div class="stat-value">v${report.version} / ${report.locktime}</div>
                    </div>
                </div>
            </div>

            <div class="flow-container">
                <div class="flow-column">
                    <h4>Inputs (${report.vin.length})</h4>
                    ${report.vin.map(vin => `
                        <div class="io-card">
                            <div class="address">${vin.address || 'Unknown Address'}</div>
                            <div class="value">${vin.prevout ? (vin.prevout.value_sats / 1e8).toFixed(8) : '?'} BTC</div>
                            <div class="type">${vin.script_type || 'Legacy'}</div>
                        </div>
                    `).join('')}
                </div>
                <div class="center-arrow">→</div>
                <div class="flow-column">
                    <h4>Outputs (${report.vout.length})</h4>
                    ${report.vout.map(vout => `
                        <div class="io-card output">
                            <div class="address">${vout.address || (vout.script_type === 'op_return' ? 'OP_RETURN' : 'Unknown')}</div>
                            <div class="value">${(vout.value_sats / 1e8).toFixed(8)} BTC</div>
                            <div class="type">${vout.script_type}</div>
                        </div>
                    `).join('')}
                </div>
            </div>
            
            ${report.warnings.length > 0 ? `
                <div class="card" style="border-left-color: var(--warning);">
                    <h4 style="color: var(--warning);">Warnings</h4>
                    <ul style="margin-left: 1.5rem; margin-top: 0.5rem; color: var(--text-secondary);">
                        ${report.warnings.map(w => `<li>${w.code}</li>`).join('')}
                    </ul>
                </div>
            ` : ''}
        </div>
    `;
}

function renderBlockReports(reports) {
    elements.results.innerHTML = `
        <div class="report-container fade-in">
            ${reports.map(report => `
                <div class="card" style="margin-bottom: 2rem;">
                    <h3>Block ${report.block_header.block_hash.substring(0, 16)}...</h3>
                    <div class="stats-grid">
                        <div class="stat-item">
                            <div class="stat-label">TX Count</div>
                            <div class="stat-value">${report.tx_count}</div>
                        </div>
                        <div class="stat-item">
                            <div class="stat-label">Total Weight</div>
                            <div class="stat-value">${report.block_stats.total_weight}</div>
                        </div>
                        <div class="stat-item">
                            <div class="stat-label">Total Fees</div>
                            <div class="stat-value">${report.block_stats.total_fees_sats} sats</div>
                        </div>
                        <div class="stat-item">
                            <div class="stat-label">Avg Fee Rate</div>
                            <div class="stat-value">${report.block_stats.avg_fee_rate_sat_vb} sat/vB</div>
                        </div>
                    </div>
                    <button class="btn-primary" style="margin-top: 1.5rem; padding: 0.5rem 1rem; font-size: 0.8rem;" onclick="console.log(${JSON.stringify(report)})">View Detailed Logs</button>
                </div>
            `).join('')}
        </div>
    `;
}
