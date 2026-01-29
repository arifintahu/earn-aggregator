export const config = {
    binance: {
        enabled: process.env.BINANCE_ENABLED?.toLowerCase() === 'true',
        apiKey: process.env.BINANCE_API_KEY,
        apiSecret: process.env.BINANCE_API_SECRET,
    }
}