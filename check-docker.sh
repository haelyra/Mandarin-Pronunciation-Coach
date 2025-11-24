#!/bin/bash
# Check if Docker is running and start Helix server

export PATH="$HOME/.local/bin:$PATH"

echo "Checking Docker status..."
if docker info >/dev/null 2>&1; then
    echo "✅ Docker is running!"
    echo "Starting HelixDB server..."
    helix push dev
else
    echo "❌ Docker is not running yet."
    echo ""
    echo "Please:"
    echo "1. Install Docker Desktop from: https://www.docker.com/products/docker-desktop/"
    echo "2. Open Docker.app from Applications"
    echo "3. Wait for Docker to start (whale icon in menu bar)"
    echo "4. Run this script again: ./check-docker.sh"
    exit 1
fi

