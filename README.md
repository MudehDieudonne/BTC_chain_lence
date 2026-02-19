# Chain Lens

Chain Lens is a high-performance Bitcoin transaction analyzer and visualizer. It provides both a CLI tool for technical analysis and a web-based visualizer for human-friendly explanations.

## Features

- **Transaction Parsing**: Comprehensive support for Legacy and SegWit (BIP141) transactions.
- **Script Analysis**: Disassembly (ASM) and classification of common script types (P2PKH, P2SH, P2WPKH, P2WSH, P2TR).
- **Block Parsing**: Support for parsing raw Bitcoin Core `blk*.dat` files and `rev*.dat` undo files.
- **Visual Flow**: A web interface that visually breaks down inputs, outputs, fees, and protocol details for non-technical users.
- **Protocol Insights**: Detection of RBF signaling, timelocks, and SegWit savings.

## Usage

### CLI Analyzer

The CLI tool reads a fixture JSON or raw block files and outputs a detailed machine-readable JSON report.

```bash
# Analyze a single transaction fixture
./cli.sh fixtures/transactions/tx_p2wpkh.json

# Analyze a block file
./cli.sh --block blk00000.dat rev00000.dat xor.dat
```

### Web Visualizer

The web visualizer provides an interactive experience for exploring transaction data.

```bash
./web.sh
```

Browse to `http://localhost:3000` (or specified `PORT`).

## Development

This project is built with **Node.js** and **TypeScript**.

### Installation

```bash
npm install
```

### Building

```bash
npm run build
```

## Internal Documentation

- `educational_notes.md`: Technical deep-dives into Bitcoin protocol concepts (not committed to repo).
- Code is documented using JSDoc/TSDoc for clear understanding of internal logic.

## License

MIT
