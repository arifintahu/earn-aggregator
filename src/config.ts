export const config = {
    binance: {
        enabled: process.env.BINANCE_ENABLED?.toLowerCase() === 'true',
        baseUrl: process.env.BINANCE_BASE_URL || 'https://api.binance.com',
        apiKey: process.env.BINANCE_API_KEY,
        apiSecret: process.env.BINANCE_API_SECRET,
    },
    bybit: {
        enabled: process.env.BYBIT_ENABLED?.toLowerCase() === 'true',
        baseUrl: process.env.BYBIT_BASE_URL || 'https://api.bytick.com',
        apiKey: process.env.BYBIT_API_KEY,
        apiSecret: process.env.BYBIT_API_SECRET,
    }
}