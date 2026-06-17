const { createPool } = require('../lib/db');
const DecisionTreeService = require('../services/decisionTreeService');
require('dotenv').config();

// Default decision tree data
const defaultDecisionTree = {
    questions: [
        {
            id: 1,
            question: "What is your primary investment goal?",
            options: [
                { id: "income", text: "Generate regular income", nextQuestion: 2 },
                { id: "growth", text: "Capital appreciation", nextQuestion: 3 },
                { id: "hedge", text: "Hedge existing positions", nextQuestion: 4 },
                { id: "speculation", text: "Speculative trading", nextQuestion: 5 }
            ]
        },
        {
            id: 2,
            question: "What's your risk tolerance for income generation?",
            options: [
                { id: "conservative", text: "Conservative - steady, predictable income", result: "covered_calls" },
                { id: "moderate", text: "Moderate - some risk for higher income", result: "cash_secured_puts" },
                { id: "aggressive", text: "Aggressive - maximum income potential", result: "naked_puts" }
            ]
        },
        {
            id: 3,
            question: "How do you view the market direction?",
            options: [
                { id: "bullish", text: "Bullish - expect prices to rise", nextQuestion: 6 },
                { id: "bearish", text: "Bearish - expect prices to fall", nextQuestion: 7 },
                { id: "neutral", text: "Neutral - expect sideways movement", nextQuestion: 8 }
            ]
        },
        {
            id: 4,
            question: "What type of hedge do you need?",
            options: [
                { id: "downside", text: "Protect against downside risk", result: "protective_puts" },
                { id: "upside", text: "Limit upside exposure", result: "covered_calls" },
                { id: "volatility", text: "Hedge against volatility", result: "straddles" }
            ]
        },
        {
            id: 5,
            question: "What's your speculation timeframe?",
            options: [
                { id: "short", text: "Short-term (days to weeks)", result: "day_trading_options" },
                { id: "medium", text: "Medium-term (weeks to months)", result: "swing_trading" },
                { id: "long", text: "Long-term (months to years)", result: "leaps" }
            ]
        },
        {
            id: 6,
            question: "How confident are you in the bullish move?",
            options: [
                { id: "very", text: "Very confident - strong conviction", result: "long_calls" },
                { id: "moderate", text: "Moderately confident", result: "bull_call_spreads" },
                { id: "cautious", text: "Cautiously optimistic", result: "covered_calls" }
            ]
        },
        {
            id: 7,
            question: "How aggressive do you want to be with bearish plays?",
            options: [
                { id: "aggressive", text: "Very aggressive - maximum profit", result: "long_puts" },
                { id: "moderate", text: "Moderate - balanced approach", result: "bear_put_spreads" },
                { id: "conservative", text: "Conservative - limited risk", result: "protective_puts" }
            ]
        },
        {
            id: 8,
            question: "What's your preferred neutral strategy?",
            options: [
                { id: "income", text: "Generate income from sideways movement", result: "iron_condors" },
                { id: "volatility", text: "Profit from volatility changes", result: "straddles" },
                { id: "time", text: "Benefit from time decay", result: "credit_spreads" }
            ]
        }
    ],
    results: {
        covered_calls: {
            title: "Covered Calls Strategy",
            description: "Sell call options against stocks you own. This strategy generates income while providing some downside protection. Best for: Income generation with moderate risk tolerance."
        },
        cash_secured_puts: {
            title: "Cash-Secured Puts Strategy",
            description: "Sell put options with cash set aside to buy the stock if assigned. This strategy can generate income and potentially acquire stocks at lower prices. Best for: Income generation with moderate risk."
        },
        naked_puts: {
            title: "Naked Puts Strategy",
            description: "Sell put options without owning the underlying stock. High income potential but significant risk if the stock falls. Best for: Experienced traders seeking maximum income."
        },
        protective_puts: {
            title: "Protective Puts Strategy",
            description: "Buy put options to protect existing long positions. Provides insurance against downside risk while maintaining upside potential. Best for: Protecting long-term holdings."
        },
        straddles: {
            title: "Long Straddles Strategy",
            description: "Buy both call and put options with the same strike and expiration. Profits from significant moves in either direction. Best for: High volatility expectations."
        },
        day_trading_options: {
            title: "Day Trading Options",
            description: "Buy and sell options within the same trading day. Requires active monitoring and quick decision-making. Best for: Experienced traders with time to monitor markets."
        },
        swing_trading: {
            title: "Swing Trading Options",
            description: "Hold options positions for several days to weeks, capitalizing on short-term price movements. Best for: Traders with moderate time availability."
        },
        leaps: {
            title: "LEAPS (Long-term Options)",
            description: "Buy long-term options (1+ years) for leveraged exposure to stock movements. Best for: Long-term directional plays with limited capital."
        },
        long_calls: {
            title: "Long Calls Strategy",
            description: "Buy call options to profit from upward price movements. Unlimited profit potential with limited risk. Best for: Strong bullish convictions."
        },
        bull_call_spreads: {
            title: "Bull Call Spreads",
            description: "Buy a call and sell a higher strike call. Reduces cost while limiting profit potential. Best for: Moderate bullish expectations."
        },
        long_puts: {
            title: "Long Puts Strategy",
            description: "Buy put options to profit from downward price movements. Best for: Strong bearish convictions with high risk tolerance."
        },
        bear_put_spreads: {
            title: "Bear Put Spreads",
            description: "Buy a put and sell a lower strike put. Reduces cost while limiting profit potential. Best for: Moderate bearish expectations."
        },
        iron_condors: {
            title: "Iron Condors Strategy",
            description: "Sell both a call spread and put spread with the same expiration. Profits from low volatility and time decay. Best for: Neutral market outlook with income focus."
        },
        credit_spreads: {
            title: "Credit Spreads Strategy",
            description: "Sell options and buy options with different strikes to collect premium. Profits from time decay and limited price movement. Best for: Income generation in neutral markets."
        }
    }
};

async function populateDatabase() {
    const pool = createPool();

    const decisionTreeService = new DecisionTreeService(pool);

    try {
        console.log('Connecting to database...');
        
        // Test connection
        await pool.query('SELECT NOW()');
        console.log('Database connected successfully');

        // Check if decision tree already exists
        const existingTree = await decisionTreeService.getDecisionTree(1);
        
        if (existingTree.questions.length > 0) {
            console.log('Decision tree already exists in database. Skipping population.');
            return;
        }

        console.log('Populating database with default decision tree...');
        
        // Save the default decision tree
        const result = await decisionTreeService.saveDecisionTree(1, defaultDecisionTree);
        
        if (result.success) {
            console.log('✅ Default decision tree populated successfully!');
        } else {
            console.error('❌ Failed to populate decision tree');
        }

    } catch (error) {
        console.error('❌ Error populating database:', error);
    } finally {
        await pool.end();
    }
}

// Run the population script
if (require.main === module) {
    populateDatabase();
}

module.exports = { populateDatabase, defaultDecisionTree };

