export const config = {
    cors: {
        allowedOrigins: (process.env.CORS_ALLOWED_ORIGINS?.split(',') || []).filter(Boolean),
    },
    redis: {
        url: process.env.KV_REST_API_URL,
        token: process.env.KV_REST_API_TOKEN,
    },
    client: {
        binance: {
            enabled: process.env.BINANCE_ENABLED ? process.env.BINANCE_ENABLED.toLowerCase() === 'true' : true,
            baseUrl: process.env.BINANCE_BASE_URL || 'https://api.binance.com',
            apiKey: process.env.BINANCE_API_KEY,
            apiSecret: process.env.BINANCE_API_SECRET,
        },
        bybit: {
            enabled: process.env.BYBIT_ENABLED ? process.env.BYBIT_ENABLED.toLowerCase() === 'true' : true,
            baseUrl: process.env.BYBIT_BASE_URL || 'https://api.bybit.com',
            apiKey: process.env.BYBIT_API_KEY,
            apiSecret: process.env.BYBIT_API_SECRET,
        },
        bitget: {
            enabled: process.env.BITGET_ENABLED ? process.env.BITGET_ENABLED.toLowerCase() === 'true' : true,
            baseUrl: process.env.BITGET_BASE_URL || 'https://api.bitget.com',
            apiKey: process.env.BITGET_API_KEY,
            apiSecret: process.env.BITGET_API_SECRET,
            passphrase: process.env.BITGET_PASSPHRASE,
        },
        mexc: {
            enabled: process.env.MEXC_ENABLED ? process.env.MEXC_ENABLED.toLowerCase() === 'true' : true,
            baseUrl: process.env.MEXC_BASE_URL || 'https://www.mexc.com',
        },
        gate: {
            enabled: process.env.GATE_ENABLED ? process.env.GATE_ENABLED.toLowerCase() === 'true' : true,
            baseUrl: process.env.GATE_BASE_URL || 'https://www.gate.com',
        },
        bitfinex: {
            enabled: process.env.BITFINEX_ENABLED ? process.env.BITFINEX_ENABLED.toLowerCase() === 'true' : false,
            baseUrl: process.env.BITFINEX_BASE_URL || 'https://api-pub.bitfinex.com',
        },
        kraken: {
            enabled: process.env.KRAKEN_ENABLED ? process.env.KRAKEN_ENABLED.toLowerCase() === 'true' : false,
            baseUrl: process.env.KRAKEN_BASE_URL || 'https://api.kraken.com',
            apiKey: process.env.KRAKEN_API_KEY,
            apiSecret: process.env.KRAKEN_API_SECRET,
        },
        kucoin: {
            enabled: process.env.KUCOIN_ENABLED ? process.env.KUCOIN_ENABLED.toLowerCase() === 'true' : false,
            baseUrl: process.env.KUCOIN_BASE_URL || 'https://api.kucoin.com',
            apiKey: process.env.KUCOIN_API_KEY,
            apiSecret: process.env.KUCOIN_API_SECRET,
            passphrase: process.env.KUCOIN_PASSPHRASE,
        }
    }
}