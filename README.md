# NFT Gallery Viewer

A multi-chain NFT gallery and metadata viewer on the Alchemy NFT API (Moralis until 2026-11-10), with Gembascan for the Gemba chains, direct RPC fallback, and support for interactive HTML-based NFTs (ERC-721 / ERC-1155).

**Live instance:** [nftviewer.gembait.com](https://nftviewer.gembait.com)

## Overview

NFT Gallery Viewer is a full-stack application for browsing, inspecting, and rendering NFTs across multiple EVM-compatible blockchains. It provides three query modes — wallet address, contract address, or both combined — and renders rich metadata including images, attributes, animation content, and embedded HTML ticket viewers.

The application is designed to handle incomplete or delayed indexer data gracefully. When the NFT API (Alchemy) returns empty or partial results, the system falls back to direct RPC calls against on-chain contracts, fetches token URIs, resolves IPFS metadata, and enriches responses transparently.

## Architecture

```
Client (React 18 + Vite 6)
  |
  |-- REST API (/api/nfts/*)
  v
Server (Express.js, port 4002)
  |
  |-- Alchemy NFT API (primary indexer, public chains)
  |-- Gembascan / Blockscout API (Gemba chains)
  |-- Direct RPC via ethers.js (fallback)
  |-- IPFS Gateway (metadata + media resolution)
  |-- HTML Proxy (/api/nfts/render — patches legacy NFT HTML)
```

## Features

- **Multi-chain support (the menu):** 13 mainnets — Ethereum, Polygon, BNB Chain, Arbitrum, Base, Avalanche, Optimism, Linea, Fantom, Cronos, Gnosis, Moonbeam, **Gemba (821206)** — and 7 testnets — Sepolia, Holesky, Polygon Amoy, BSC Testnet, Arbitrum Sepolia, Base Sepolia, **Gemba Testnet (821207)**. Alchemy serves Ethereum, Polygon, BNB Chain, Arbitrum, Base, Avalanche, Optimism, Gnosis, Sepolia, Amoy, BSC Testnet, Arbitrum Sepolia and Base Sepolia; the Gemba chains come from the GembaScan (Blockscout) API + direct RPC; Linea, Fantom, Cronos, Moonbeam and Holesky are read over RPC only (wallet search needs a contract address there). Localhost (Hardhat) is offered only in `vite dev`.
- **Three query modes:** Wallet Address (WA), Contract Address (CA), or WA+CA combined with server-side filtering
- **Alchemy + RPC dual-source:** Automatic fallback to direct contract calls when Alchemy returns incomplete data
- **Metadata enrichment:** Fetches tokenURI from on-chain contracts when the indexer omits metadata fields (name, image, animation_url)
- **IPFS resolution:** every `ipfs://` link is served by the backend at `/api/ipfs/<cid>/<path>` from the local Kubo API — our own content offline from the main node, third-party NFTs through a separate fetch-only node (`ipfs-fetch`, `127.0.0.1:5002`, no gateway). Images, video and JSON only; `ar://` maps to arweave.net
- **Lightbox detail view:** Full metadata display with attributes, contract links, explorer URLs, and raw JSON export
- **Interactive NFT rendering:** Detects `animation_url` HTML content and renders in embedded iframe with Image/Ticket view toggle
- **HTML proxy endpoint:** Fetches and patches legacy NFT HTML on the fly (navigation bug fixes, QR code injection)
- **Responsive UI:** Dark theme, grid layout with configurable density, mobile-compatible

## Tech Stack

| Layer     | Technology                          |
|-----------|-------------------------------------|
| Frontend  | React 18, Vite 6, CSS custom props |
| Backend   | Node.js, Express.js                |
| Blockchain| ethers.js v6, Alchemy NFT API (REST) |
| Storage   | IPFS (self-hosted node + gateway)   |
| Proxy     | Apache, Cloudflare DNS/SSL          |
| Process   | systemd                             |

## API Endpoints

### `GET /api/chains`
Returns supported chains and chain group definitions.

### `GET /api/nfts/contract/:chain/:address`
Fetches all NFTs for a given contract. Falls back to RPC scanning (ERC-1155 token IDs 1-100, ERC-721 via `tokenByIndex`) when Alchemy returns empty results.

Query parameters: `limit` (default 20), `cursor` (pagination)

### `GET /api/nfts/wallet/:chain/:address`
Fetches all NFTs owned by a wallet. Supports optional `token_addresses` parameter for server-side contract filtering. Enriches results with on-chain metadata when the indexer data is incomplete.

Query parameters: `limit`, `cursor`, `token_addresses` (comma-separated)

### `GET /api/nfts/metadata/:chain/:address/:tokenId`
Fetches metadata for a single NFT by contract address and token ID.

### `GET /api/nfts/render?url=<ipfs_or_http_url>`
Proxy endpoint that fetches NFT HTML content, applies runtime patches (navigation fixes, QR code replacement), and serves the corrected HTML. Used for rendering `animation_url` content in iframes without CORS or X-Frame-Options issues.

## Configuration

Environment variables (`.env`):

```
ALCHEMY_API_KEYS=<key1>,<key2>   # one or more Alchemy keys, rotated on 401/403/429/5xx (or ALCHEMY_API_KEY)
SEPOLIA_RPC=https://sepolia.infura.io/v3/<key>
ETHEREUM_RPC=https://ethereum-rpc.publicnode.com
POLYGON_RPC=https://polygon-rpc.publicnode.com
GEMBA_RPC=https://rpc.gembachain.io
GEMBA_TESTNET_RPC=https://rpc1.gembascan.io
BSC_RPC=https://bsc-rpc.publicnode.com
LOCALHOST_RPC=http://127.0.0.1:8545
PORT=4002
```

IPFS is configured in `server/routes/nfts.js` (`resolveIPFS()`, `ipfsCat()`): `ipfs://` → `/api/ipfs/...`. `IPFS_API_URL` (default `http://127.0.0.1:5001`, read offline) and `IPFS_FETCH_API_URL` (default `http://127.0.0.1:5002`, the fetch-only node). The public gateways (`ipfs.gembaticket.com`, `ipfs.gembait.com`) serve only content pinned on our node (`Gateway.NoFetch`), so third-party content must never be fetched through the main node — it would become public under our domain. `/api/nfts/render` accepts only `ipfs://` or public `https://` URLs and is served with `Content-Security-Policy: sandbox allow-scripts`.

## Installation

```bash
git clone https://github.com/<owner>/nft-viewer.git
cd nft-viewer

# Server
cd server
npm install
cp .env.example .env  # configure API keys and RPC endpoints

# Client
cd ../client
npm install
npm run build

# Start
cd ..
node server/index.js
```

Production deployment with systemd:

```bash
sudo cp nft-viewer.service /etc/systemd/system/
sudo systemctl enable nft-viewer
sudo systemctl start nft-viewer
```

## Share card (Open Graph)

The site is one page (`/`), with one share card: `client/public/og/nftviewer.png` (1200×630).
`npm run build` in `client/` does it automatically:

1. `scripts/generate-og-image.mjs` redraws the card from the page's own `og:title` / `og:description` / `og:url` in `client/index.html` (flat background + palette PNG, ~20–40 KB, so WhatsApp shows the large preview; needs the Inter font, `fonts-inter`, on the build host);
2. `vite build`;
3. `scripts/check-og.mjs` fails the build (exit 1, red banner) if a URL in `dist/sitemap.xml` has no own `og:image`, two pages share one, the image is missing, over 100 KB, not 1200×630, `og:image:type/width/height` do not match the file, `twitter:image` differs, or the URL has no `?v=` cache-buster.

**GEMBA IT brand (2026-12-05):** NFTViewer is a GEMBA IT product. The JSON-LD in `client/index.html` uses the one
canonical company object, the same on every GEMBA IT product —
`{"@type":"Organization","@id":"https://gembait.com/#organization","name":"GEMBA IT","legalName":"GEMBA EOOD","url":"https://gembait.com"}` —
as the Organization block and as `publisher`/`author` of the SoftwareApplication and WebSite; `alternateName: "NFT Viewer"`
(data only — titles/descriptions unchanged). The footer (no-JS text in `index.html` and the app's `site-footer` in
`App.jsx`) says "A GEMBA IT product" → `https://gembait.com/en/products`; `llms.txt` says "A product by GEMBA IT (gembait.com)".
After a change bump `<lastmod>` in `client/public/sitemap.xml`.

When the card changes visibly, bump `?v=` in `og:image` and `twitter:image` in `client/index.html`. A new page needs its own card and a sitemap entry, or the check stops the build.
Production: `cd /nftviewer/client && npm run build` as the owner; `nftviewer-react.service` serves `client/dist` with `serve`, no restart needed.

## RPC Fallback Logic

The RPC fallback activates in two scenarios:

1. **Alchemy returns an error or empty result set** for a known contract — the system scans token IDs directly via `uri()` (ERC-1155) or `tokenURI()` / `tokenByIndex()` (ERC-721).

2. **Alchemy returns NFTs with missing metadata** (null tokenUri, null image, null animation_url) — the enrichment layer queries the contract for the token URI, fetches JSON metadata from IPFS, and backfills missing fields.

This ensures NFTs are visible even when newly minted contracts have not yet been indexed.

## HTML Proxy and Patching

The `/api/nfts/render` endpoint addresses two common issues with on-chain HTML NFTs:

- **Navigation bug:** Some NFT HTML viewers use `classList.add('')` which throws a `SyntaxError` in strict environments, breaking slide navigation. The proxy patches this at serve time.
- **QR code rendering:** CDN-hosted QR libraries (e.g., qrcodejs) may be blocked in iframe contexts. The proxy replaces `<canvas>` elements with static `<img>` tags pointing to `api.qrserver.com`.

This allows legacy immutable IPFS content to render correctly without requiring re-minting.

## Project Structure

```
nft-viewer/
  server/
    index.js            # Express app entry, Alchemy key check
    routes/
      nfts.js           # All API routes, RPC fallback, enrichment, HTML proxy
    config/
      chains.js         # Chain definitions, indexer vs RPC-only chains, explorer URLs
  client/
    src/
      App.jsx           # Main app, query mode logic, chain selector
      App.css            # Global styles, dark theme, CSS variables
      hooks/
        useNFTs.js      # Data fetching hook with pagination
      components/
        NFTCard.jsx     # Grid card component
        Lightbox.jsx    # Detail view with Image/Ticket toggle, iframe rendering
    vite.config.js      # Dev server proxy config
```

## License

MIT
