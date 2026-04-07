require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');

const app = express();
app.use(cors());
app.use(express.json());

const supabaseUrl = process.env.SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseKey = process.env.SUPABASE_KEY || 'placeholder_key';
const supabase = createClient(supabaseUrl, supabaseKey);

// GET /api/entities
app.get('/api/entities', async (req, res) => {
    const { data, error } = await supabase.from('entities').select('*');
    if (error) return res.status(500).json({ error: error.message });
    res.json(data);
});

// GET /api/transactions
app.get('/api/transactions', async (req, res) => {
    const { data, error } = await supabase.from('transactions').select('*');
    if (error) return res.status(500).json({ error: error.message });
    res.json(data);
});

// GET /api/alerts
app.get('/api/alerts', async (req, res) => {
    const { data, error } = await supabase.from('alerts').select('*');
    if (error) return res.status(500).json({ error: error.message });
    res.json(data);
});

// POST /api/transactions/seed (Utility to inject fake data since mockData.js is disabled)
app.post('/api/transactions/seed', async (req, res) => {
    const nodes = [];
    for(let i=0; i<35; i++) {
        nodes.push({
            id: `ACC-${Math.floor(Math.random() * 9000) + 1000}`,
            type: Math.random() > 0.8 ? 'business' : 'individual',
            risk_score: Math.floor(Math.random() * 20),
            balance: Math.floor(Math.random() * 100000),
            opened_date: new Date(Date.now() - Math.random() * 100000000000).toLocaleDateString()
        });
    }
    
    // Generate normal txs
    const txs = [];
    for(let i=0; i<50; i++) {
        let source = nodes[Math.floor(Math.random() * nodes.length)].id;
        let target = nodes[Math.floor(Math.random() * nodes.length)].id;
        while(source === target) target = nodes[Math.floor(Math.random() * nodes.length)].id;
        txs.push({
            id: `TX-${Math.floor(Math.random()*1000000)}`,
            source: source,
            target: target,
            amount: Math.floor(Math.random() * 5000) + 10,
            timestamp: Date.now() - Math.floor(Math.random() * 86400000 * 7),
            is_suspicious: false,
            typology: 'Normal'
        });
    }

    // Structuring Mock Injection
    const s1 = nodes[0].id; const t1 = nodes[1].id;
    for(let i=0; i<4; i++) {
        txs.push({
            id: `TX-SMRF-${Date.now()}-${i}`,
            source: s1, target: t1,
            amount: 9500 + Math.floor(Math.random() * 400),
            timestamp: Date.now() - (i * 3600000),
            is_suspicious: true, typology: 'Structuring'
        });
    }

    // Check if tables exist by trying to insert nodes
    const nodeRes = await supabase.from('entities').upsert(nodes);
    if(nodeRes.error) {
        return res.status(500).json({ error: "TABLES_MISSING", details: nodeRes.error.message });
    }
    await supabase.from('transactions').upsert(txs);
    
    res.json({ message: "Seeded DB", nodesCount: nodes.length, txsCount: txs.length });
});

// POST /api/ai/analyze (Mock AI Engine)
app.post('/api/ai/analyze', async (req, res) => {
    const { query, context } = req.body;
    
    // Simulate AI thinking delay
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    let aiResponse = "I've analyzed the network context.";
    
    if (query && query.toLowerCase().includes("smurfing") || (context && context.typology === "Structuring")) {
        aiResponse = `⚠️ **AI Intelligence Alert:** I detect patterns consistent with **Structuring / Smurfing**. The entity is breaking down large transactions into smaller segments just below the 10k reporting threshold.`;
    } else if (context && context.id) {
        aiResponse = `**Entity Analysis for ${context.id}:** This node has an assigned risk score of ${context.risk_score || 'Unknown'}. Its transaction velocity has increased by 400% in the last 24 hours. Recommendation: Enhanced Due Diligence.`;
    } else {
        const responses = [
            "The network topology exhibits significant clustering around rapid-transit nodes. Watch for localized burst transactions.",
            "I've cross-referenced this activity with global typologies. The flow velocity is highly anomalous. Proceed with caution.",
            "Network baseline appears steady, but the historical baseline suggests a creeping risk vector."
        ];
        aiResponse = responses[Math.floor(Math.random() * responses.length)];
    }
    
    res.json({ analysis: aiResponse });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Node CRUD API running on http://localhost:${PORT}`);
});
