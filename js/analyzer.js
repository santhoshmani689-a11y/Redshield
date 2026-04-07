class MoneyFlowAnalyzer {
    constructor(data) {
        this.nodes = data.nodes;
        this.transactions = data.transactions;
        this.alerts = [];
    }

    analyze() {
        this.detectStructuring();
        this.detectCircularFlow();
        
        this.updateRiskScores();
        
        return {
            nodes: this.nodes,
            transactions: this.transactions,
            alerts: this.alerts
        };
    }

    detectStructuring() {
        // Find entities splitting transactions to avoid $10,000 reporting threshold
        const pairs = {};
        this.transactions.forEach(tx => {
            const key = `${tx.source}-${tx.target}`;
            if (!pairs[key]) pairs[key] = [];
            pairs[key].push(tx);
        });

        for (const [key, txs] of Object.entries(pairs)) {
            const highValueTxs = txs.filter(t => t.amount > 8000 && t.amount < 10000);
            if (highValueTxs.length >= 3) {
                const totalAmount = highValueTxs.reduce((sum, t) => sum + t.amount, 0);
                this.alerts.push({
                    id: `ALT-STRUC-${Date.now()}`,
                    severity: 'High',
                    typology: 'Structuring (Smurfing)',
                    source: highValueTxs[0].source,
                    target: highValueTxs[0].target,
                    amount: totalAmount,
                    description: `Detected ${highValueTxs.length} sequential transfers slightly below reporting limit.`
                });
            }
        }
    }

    detectCircularFlow() {
        // Simplified A -> B -> C -> A detection
        const graph = {};
        this.transactions.forEach(tx => {
            if(!graph[tx.source]) graph[tx.source] = [];
            graph[tx.source].push({ target: tx.target, amount: tx.amount });
        });

        for (const node of this.nodes) {
            const start = node.id;
            const level1 = graph[start] || [];
            
            for (const edge1 of level1) {
                const level2 = graph[edge1.target] || [];
                
                for (const edge2 of level2) {
                    const level3 = graph[edge2.target] || [];
                    
                    for (const edge3 of level3) {
                        if (edge3.target === start) {
                            const cycleId = [start, edge1.target, edge2.target].sort().join('-');
                            if(!this.alerts.some(a => a.cycleId === cycleId)) {
                                this.alerts.push({
                                    id: `ALT-CIRC-${Date.now()}`,
                                    severity: 'High',
                                    typology: 'Layering: Circular Flow',
                                    source: start,
                                    target: start, 
                                    amount: edge1.amount,
                                    description: `Capital routed through multiple intermediaries before returning to origin.`,
                                    cycleId: cycleId
                                });
                            }
                        }
                    }
                }
            }
        }
    }

    updateRiskScores() {
        // Tag nodes involved in suspicious activities
        this.nodes.forEach(node => {
            const isSuspicious = this.alerts.some(a => a.source === node.id || a.target === node.id);
            if(isSuspicious) {
                node.riskScore = 90 + Math.random() * 10; // 90-100 risk score
            } else {
                // Decay logic or random safe logic
                node.riskScore = Math.floor(Math.random() * 40);
            }
        });
    }
}
