#!/bin/bash

# Compile if needed (optional, assuming npm run build is used during dev)
# npm run build

# Run the CLI tool
node dist/cli/index.js "$@"
