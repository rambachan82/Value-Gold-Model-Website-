# VALUE GOLD – Real-Time Gold Price Analysis & Smart Buying Recommendation System

## Setup & Running Locally
1. Export your hero bullion image from Figma and save it as `assets/images/bullion-hero.jpg`.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Copy `.env.example` to `.env` and add your Metal API key (`METAL_API_KEY`):
   ```bash
   cp .env.example .env
   ```
   * Free keys are available from [MetalpriceAPI](https://metalpriceapi.com) or [GoldAPI.io](https://www.goldapi.io).
   * USD/INR exchange rates automatically use the free keyless Frankfurter (ECB) API unless you provide an `FX_API_KEY`.
4. Start the local server:
   ```bash
   npm start
   ```
5. Open `http://localhost:3000` in your browser.
