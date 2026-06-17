/**
 * =============================================================================
 * NODEJSOPTIONS-BACKEND - MAIN SERVER (ENTRY POINT)
 * =============================================================================
 *
 * MochHost Node.js app: nodejsoptions-backend (AAL technical analysis).
 * Deploy separately from pythonoptions-backend (options scanner at /optionstrader).
 * See docs/ARCHITECTURE_DEPLOYMENT.md and docs/MOCHAHOST_INSTALL.md.
 *
 * Scope: AAL TA — charts, market direction, MySQL options-db (cron AAL fetch),
 * fundamentals, decision tree, backtest. Not: combinations/profitability search (Python).
 *
 * This is the "heart" of the Node application. Every HTTP request from the browser
 * hits this file first. Express (a Node.js web framework) routes each URL
 * to the correct handler.
 *
 * REQUEST FLOW:
 *   1. User visits http://localhost:3000/dashboard
 *   2. Express matches route GET /dashboard
 *   3. Server sends dashboard.html file
 *   4. Browser loads page, page makes API calls (e.g. /api/options/AAPL)
 *   5. Server handles API, queries DB or external APIs, returns JSON
 *
 * LEARNING: Start here to understand how a Node.js backend is structured.
 * =============================================================================
 */

const express = require('express');      // Web framework - handles routing, middleware, HTTP
const { createPool } = require('./lib/db');
const cors = require('cors');           // Allows browser to call our API from different domain
const helmet = require('helmet');       // Security headers (XSS, etc.)
const DecisionTreeService = require('./services/decisionTreeService');
const marketDataService = require('./services/marketDataService');
const tradeGeneratorService = require('./services/tradeGeneratorService');
const dataIngestionService = require('./services/dataIngestionService');
const fundamentalsDbService = require('./services/fundamentalsDbService');
const optionsDbService = require('./services/optionsDbService');
const { credentialsService } = require('./services/credentialsService');
const backtestingService = require('./services/backtestingService');
require('dotenv').config();             // Loads .env file into process.env (DB credentials, etc.)

const app = express();
const PORT = process.env.PORT || 3000;

// ========== MIDDLEWARE ==========
// Middleware runs on EVERY request before the route handler.
// Order matters: they execute top to bottom.
app.use(helmet({
  contentSecurityPolicy: false, // Disable CSP for development
}));
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

// Database connection pool (PostgreSQL or MySQL via lib/db)
const pool = createPool();

// Initialize services
const decisionTreeService = new DecisionTreeService(pool);
const fundamentalsDb = fundamentalsDbService(pool);
const optionsDb = optionsDbService(pool);
const credentialsDb = credentialsService(pool);

// Test database connection
pool.query('SELECT NOW() AS now')
  .then(() => console.log('Database connected successfully'))
  .catch((err) => console.error('Database connection error:', err));

// Basic routes
app.get('/', (req, res) => {
  res.redirect('/options-db');
});

app.get('/options-db', (req, res) => {
  res.sendFile(__dirname + '/public/options-db.html');
});

app.get('/dashboard', (req, res) => {
  res.sendFile(__dirname + '/public/dashboard.html');
});

app.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// Decision tree routes
app.get('/decision-tree', (req, res) => {
  res.sendFile(__dirname + '/public/decision-tree.html');
});

app.get('/trade-ideas', (req, res) => {
  res.sendFile(__dirname + '/public/trade-ideas.html');
});

app.get('/fundamentals', (req, res) => {
  res.sendFile(__dirname + '/public/fundamentals.html');
});

app.get('/credentials', (req, res) => {
  res.sendFile(__dirname + '/public/credentials.html');
});

app.get('/backtest', (req, res) => {
  res.sendFile(__dirname + '/public/backtest.html');
});

// ===== CREDENTIALS VAULT API =====
app.get('/api/credentials', async (req, res) => {
  try {
    const list = await credentialsDb.getAll();
    res.json({ success: true, data: list });
  } catch (error) {
    console.error('Error fetching credentials:', error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/credentials/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const reveal = req.query.reveal === 'true';
    const item = await credentialsDb.getById(id, reveal);
    if (!item) return res.status(404).json({ error: 'Not found' });
    res.json({ success: true, data: item });
  } catch (error) {
    console.error('Error fetching credential:', error);
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/credentials', async (req, res) => {
  try {
    const item = await credentialsDb.create(req.body);
    res.json({ success: true, data: item });
  } catch (error) {
    console.error('Error creating credential:', error);
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/credentials/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const item = await credentialsDb.update(id, req.body);
    if (!item) return res.status(404).json({ error: 'Not found' });
    res.json({ success: true, data: item });
  } catch (error) {
    console.error('Error updating credential:', error);
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/credentials/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const item = await credentialsDb.delete(id);
    if (!item) return res.status(404).json({ error: 'Not found' });
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting credential:', error);
    res.status(500).json({ error: error.message });
  }
});

// ===== DATA INGESTION (external API → raw storage → parse to structured tables) =====
app.post('/api/ingest/:symbol', async (req, res) => {
  try {
    const { symbol } = req.params;
    const result = await dataIngestionService.ingestAll(symbol);
    res.json({ success: true, ...result });
  } catch (error) {
    console.error('Error ingesting data:', error);
    res.status(500).json({ error: error.message });
  }
});

// Re-parse raw data into structured tables (no API call - uses existing raw_api_data)
app.post('/api/reparse/:symbol', async (req, res) => {
  try {
    const { symbol } = req.params;
    const result = await dataIngestionService.reparseFromRaw(symbol);
    res.json({ success: true, ...result });
  } catch (error) {
    console.error('Error reparsing:', error);
    res.status(500).json({ error: error.message });
  }
});

// ===== FUNDAMENTALS API (read from database only) =====
app.get('/api/fundamentals/:symbol', async (req, res) => {
  try {
    const { symbol } = req.params;
    const days = parseInt(req.query.days, 10) || 365;
    const data = await fundamentalsDb.getAllForSymbol(symbol);
    res.json({ success: true, data });
  } catch (error) {
    console.error('Error fetching fundamentals:', error);
    res.status(500).json({ error: error.message });
  }
});

// ===== OPTIONS DATABASE API (read from DB only) =====
app.get('/api/options-db', async (req, res) => {
  try {
    const symbol = (req.query.symbol || '').toUpperCase();
    if (!symbol) return res.status(400).json({ error: 'symbol query parameter is required' });
    const days = parseInt(req.query.days, 10) || 28;
    const data = await optionsDb.getChain(symbol, days);
    const ingestion = await optionsDb.getIngestionStatus(symbol);
    res.json({ success: true, data: { ...data, ingestion } });
  } catch (error) {
    console.error('Error fetching options from DB:', error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/options-db/:symbol', async (req, res) => {
  try {
    const { symbol } = req.params;
    const days = parseInt(req.query.days, 10) || 28;
    const data = await optionsDb.getChain(symbol, days);
    const ingestion = await optionsDb.getIngestionStatus(symbol);
    res.json({ success: true, data: { ...data, ingestion } });
  } catch (error) {
    console.error('Error fetching options from DB:', error);
    res.status(500).json({ error: error.message });
  }
});

// ===== MARKET DATA API (from optionstrader merge) =====
app.get('/api/options/:symbol', async (req, res) => {
  try {
    const { symbol } = req.params;
    const limit = parseInt(req.query.limit, 10) || 15;
    const data = await marketDataService.getOptions(symbol, limit);
    res.json(data);
  } catch (error) {
    console.error('Error fetching options:', error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/price/:symbol', async (req, res) => {
  try {
    const { symbol } = req.params;
    const data = await marketDataService.getPrice(symbol);
    res.json(data);
  } catch (error) {
    console.error('Error fetching price:', error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/trade-ideas/:symbol', async (req, res) => {
  try {
    const { symbol } = req.params;
    const limit = parseInt(req.query.limit, 10) || 3;
    const data = await tradeGeneratorService.generateTradeIdeas(symbol, limit);
    res.json(data);
  } catch (error) {
    console.error('Error generating trade ideas:', error);
    res.status(500).json({ error: error.message });
  }
});

// ===== BACKTEST API =====
app.post('/api/backtest', async (req, res) => {
  try {
    const data = await backtestingService.runBacktest({ ...req.body, pool });
    res.json({ success: true, data });
  } catch (error) {
    console.error('Error running backtest:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ===== DECISION TREE API ENDPOINTS =====

// Get complete decision tree structure
app.get('/api/decision-tree', async (req, res) => {
  try {
    const treeId = req.query.treeId || 1;
    const decisionTree = await decisionTreeService.getDecisionTree(treeId);
    res.json({ success: true, data: decisionTree });
  } catch (error) {
    console.error('Error getting decision tree:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to get decision tree' 
    });
  }
});

// Save complete decision tree structure
app.post('/api/decision-tree', async (req, res) => {
  try {
    const { treeId = 1, decisionTree } = req.body;
    const result = await decisionTreeService.saveDecisionTree(treeId, decisionTree);
    res.json(result);
  } catch (error) {
    console.error('Error saving decision tree:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to save decision tree' 
    });
  }
});

// Add a new question
app.post('/api/decision-tree/questions', async (req, res) => {
  try {
    console.log('Received request to add question:', req.body);
    const { treeId = 1, question } = req.body;
    
    if (!question || !question.question) {
      console.error('Invalid question data:', question);
      return res.status(400).json({
        success: false,
        message: 'Invalid question data: Question text is required'
      });
    }
    
    console.log('Attempting to add question:', { treeId, question });
    const result = await decisionTreeService.addQuestion(treeId, question);
    console.log('Question added successfully:', result);
    res.json(result);
  } catch (error) {
    console.error('Error adding question:', error);
    console.error('Error stack:', error.stack);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to add question: ' + error.message 
    });
  }
});

// Update question order
app.put('/api/decision-tree/questions/:questionId/order', async (req, res) => {
  try {
    console.log('Received question order update request:', {
      params: req.params,
      body: req.body
    });

    const { treeId = 1, displayOrder } = req.body;
    const { questionId } = req.params;

    const result = await decisionTreeService.updateQuestionOrder(treeId, parseInt(questionId), displayOrder);
    res.json(result);
  } catch (error) {
    console.error('Error updating question order:', error);
    console.error('Error stack:', error.stack);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to update question order: ' + error.message 
    });
  }
});

// Update a question
app.put('/api/decision-tree/questions/:questionId', async (req, res) => {
  try {
    console.log('Received question update request:', {
      params: req.params,
      body: req.body
    });

    const { treeId = 1, question } = req.body;
    const { questionId } = req.params;

    if (!question || !question.question) {
      console.error('Invalid question data:', question);
      return res.status(400).json({
        success: false,
        message: 'Invalid question data: Question text is required'
      });
    }

    console.log('Updating question:', {
      treeId,
      questionId: parseInt(questionId),
      question
    });

    const result = await decisionTreeService.updateQuestion(treeId, parseInt(questionId), question);
    console.log('Question update result:', result);

    res.json(result);
  } catch (error) {
    console.error('Error updating question:', error);
    console.error('Error stack:', error.stack);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to update question: ' + error.message 
    });
  }
});

// Delete a question
app.delete('/api/decision-tree/questions/:questionId', async (req, res) => {
  try {
    const { treeId = 1 } = req.query;
    const { questionId } = req.params;
    const result = await decisionTreeService.deleteQuestion(treeId, parseInt(questionId));
    res.json(result);
  } catch (error) {
    console.error('Error deleting question:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to delete question' 
    });
  }
});

// Add an option to a question
app.post('/api/decision-tree/questions/:questionId/options', async (req, res) => {
  try {
    const { treeId = 1, option } = req.body;
    const { questionId } = req.params;
    const result = await decisionTreeService.addOption(treeId, parseInt(questionId), option);
    res.json(result);
  } catch (error) {
    console.error('Error adding option:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to add option' 
    });
  }
});

// Update an option
app.put('/api/decision-tree/questions/:questionId/options/:optionId', async (req, res) => {
  try {
    const { treeId = 1, option } = req.body;
    const { questionId, optionId } = req.params;
    const result = await decisionTreeService.updateOption(treeId, parseInt(questionId), optionId, option);
    res.json(result);
  } catch (error) {
    console.error('Error updating option:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to update option' 
    });
  }
});

// Delete an option
app.delete('/api/decision-tree/questions/:questionId/options/:optionId', async (req, res) => {
  try {
    const { treeId = 1 } = req.query;
    const { questionId, optionId } = req.params;
    const result = await decisionTreeService.deleteOption(treeId, parseInt(questionId), optionId);
    res.json(result);
  } catch (error) {
    console.error('Error deleting option:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to delete option' 
    });
  }
});

// Save decision tree session results
app.post('/api/decision-tree/sessions', async (req, res) => {
  try {
    const { treeId = 1, sessionId, answers, finalResult } = req.body;
    const result = await decisionTreeService.saveSessionResults(treeId, sessionId, answers, finalResult);
    res.json(result);
  } catch (error) {
    console.error('Error saving session results:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to save session results' 
    });
  }
});

// Get session results
app.get('/api/decision-tree/sessions/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const results = await decisionTreeService.getSessionResults(sessionId);
    res.json({ success: true, data: results });
  } catch (error) {
    console.error('Error getting session results:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to get session results' 
    });
  }
});

// Get all session results for a tree
app.get('/api/decision-tree/sessions', async (req, res) => {
  try {
    const { treeId = 1, limit = 100 } = req.query;
    const results = await decisionTreeService.getAllSessionResults(treeId, parseInt(limit));
    res.json({ success: true, data: results });
  } catch (error) {
    console.error('Error getting all session results:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to get session results' 
    });
  }
});

// Legacy endpoint for backward compatibility
app.post('/api/save-decision-tree-results', async (req, res) => {
  try {
    const { answers, result, timestamp } = req.body;
    const sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const dbResult = await decisionTreeService.saveSessionResults(1, sessionId, answers, result);
    
    res.json({ 
      success: true, 
      message: 'Decision tree results saved successfully',
      id: dbResult.id,
      sessionId: sessionId
    });
  } catch (error) {
    console.error('Error saving decision tree results:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to save decision tree results' 
    });
  }
});

// Legacy endpoint for backward compatibility
app.get('/api/decision-tree-results', async (req, res) => {
  try {
    const results = await decisionTreeService.getAllSessionResults(1, 100);
    res.json({
      success: true,
      results: results.map(row => ({
        id: row.id,
        result: row.final_result,
        timestamp: row.completed_at,
        answers: row.answers,
        sessionId: row.session_id
      }))
    });
  } catch (error) {
    console.error('Error fetching decision tree results:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch decision tree results' 
    });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
  console.log(`Visit http://localhost:${PORT} to test the API`);
});

module.exports = app;

