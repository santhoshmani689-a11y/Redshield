class MockDataGenerator {
    constructor(numNodes = 25, numNormalTxs = 40) {
        this.numNodes = numNodes;
        this.numNormalTxs = numNormalTxs;
        this.nodes = [];
        this.transactions = [];
    }

    generate() {
        this.generateNodes();
        this.generateNormalTxs();
        this.injectStructuringPattern();
        this.injectCircularFlow();
        
        return {
            nodes: this.nodes,
            transactions: this.transactions
        };
    }

    generateNodes() {
        for(let i = 0; i < this.numNodes; i++) {
            this.nodes.push({
                id: `ACC-${1000 + i}`,
                type: Math.random() > 0.8 ? 'business' : 'individual',
                riskScore: Math.floor(Math.random() * 20), // Initial low risk
                details: {
                    openedDate: new Date(Date.now() - Math.random() * 100000000000).toLocaleDateString(),
                    balance: Math.floor(Math.random() * 100000)
                }
            });
        }
    }

    generateNormalTxs() {
        for(let i = 0; i < this.numNormalTxs; i++) {
            const source = this.getRandomNode();
            let target = this.getRandomNode();
            while(target.id === source.id) target = this.getRandomNode();
            
            this.transactions.push({
                id: `TX-${Math.floor(Math.random()*1000000)}`,
                source: source.id,
                target: target.id,
                amount: Math.floor(Math.random() * 5000) + 10,
                timestamp: Date.now() - Math.floor(Math.random() * 86400000 * 7), // within last 7 days
                isSuspicious: false
            });
        }
    }

    injectStructuringPattern() {
        // Structuring (Smurfing): multiple transactions just below 10k threshold
        const source = this.nodes[0];
        const target = this.nodes[1];
        
        for(let i=0; i<4; i++) {
            this.transactions.push({
                id: `TX-SMRF-${i}`,
                source: source.id,
                target: target.id,
                amount: 9500 + Math.floor(Math.random() * 400), // Between 9500 and 9900
                timestamp: Date.now() - (i * 3600000), // 1 hour apart
                isSuspicious: true,
                typology: 'Structuring'
            });
        }
    }

    injectCircularFlow() {
        // A -> B -> C -> A
        const a = this.nodes[2].id;
        const b = this.nodes[3].id;
        const c = this.nodes[4].id;
        
        const amt = 50000;
        
        this.transactions.push({ id: 'TX-CIRC-1', source: a, target: b, amount: amt, timestamp: Date.now() - 30000 });
        this.transactions.push({ id: 'TX-CIRC-2', source: b, target: c, amount: amt - 100, timestamp: Date.now() - 20000 });
        this.transactions.push({ id: 'TX-CIRC-3', source: c, target: a, amount: amt - 200, timestamp: Date.now() - 10000 });
    }

    getRandomNode() {
        return this.nodes[Math.floor(Math.random() * this.nodes.length)];
    }
}
