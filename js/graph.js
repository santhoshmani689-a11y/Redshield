class GraphVisualizer {
    constructor(containerId, onNodeClick) {
        this.container = document.getElementById(containerId);
        this.network = null;
        this.onNodeClick = onNodeClick;
    }

    render(nodesData, edgesData) {
        const parsedNodes = nodesData.map(node => {
            let color = '#3B82F6'; // safe (blue accent)
            if (node.risk_score >= 80) color = '#EF4444'; // danger (red glow)
            else if (node.risk_score >= 40) color = '#F59E0B'; // warning (orange)

            return {
                id: node.id,
                label: node.id,
                title: `Type: ${node.type}<br>Risk Score: ${Math.floor(node.risk_score || 0)}`,
                color: {
                    background: color,
                    border: 'rgba(255,255,255,0.7)',
                    highlight: { background: '#fff', border: color, hover: { background: color, border: '#fff' } }
                },
                font: { color: '#F8FAFC', face: 'Inter' },
                shape: 'dot',
                size: node.risk_score >= 80 ? 22 : 14,
                shadow: {
                    enabled: node.risk_score >= 80,
                    color: node.risk_score >= 80 ? 'rgba(239, 68, 68, 0.6)' : 'rgba(0,0,0,0.5)',
                    size: 15,
                    x: 0,
                    y: 0
                },
                borderWidth: 2
            };
        });

        const parsedEdges = edgesData.map(edge => {
            const isSuspicious = edge.amount > 8000;
            return {
                from: edge.source,
                to: edge.target,
                title: `Amount: ₹${edge.amount.toLocaleString()}`,
                color: {
                    color: isSuspicious ? 'rgba(239, 68, 68, 0.8)' : 'rgba(148, 163, 184, 0.3)',
                    highlight: isSuspicious ? '#EF4444' : '#3B82F6',
                    hover: isSuspicious ? '#EF4444' : '#3B82F6'
                },
                width: isSuspicious ? 2.5 : 1,
                arrows: {
                    to: { enabled: true, scaleFactor: 0.8 }
                }
            }
        });

        this.nodesDataset = new vis.DataSet(parsedNodes);
        this.edgesDataset = new vis.DataSet(parsedEdges);
        
        const data = {
            nodes: this.nodesDataset,
            edges: this.edgesDataset
        };

        const options = {
            nodes: {
                borderWidthSelected: 4,
            },
            edges: {
                smooth: {
                    type: 'continuous'
                }
            },
            physics: {
                barnesHut: { 
                    gravitationalConstant: -26000, 
                    centralGravity: 0.1,
                    springLength: 120,
                    springConstant: 0.04
                },
                stabilization: { iterations: 150 }
            },
            interaction: {
                hover: true,
                tooltipDelay: 200,
                zoomView: true,
                dragView: true
            }
        };

        if(this.network) {
            this.network.destroy();
        }

        this.network = new vis.Network(this.container, data, options);

        this.network.on("click", (params) => {
            if (params.nodes.length > 0 && this.onNodeClick) {
                const nodeId = params.nodes[0];
                const nodeData = nodesData.find(n => n.id === nodeId);
                this.onNodeClick(nodeData);
            }
        });
    }

    spotlightNode(nodeId) {
        if (!this.network || !this.nodesDataset) return;
        
        const allNodes = this.nodesDataset.get({ returnType: "Object" });
        const allEdges = this.edgesDataset.get({ returnType: "Object" });
        
        // Find connected components
        const connectedEdges = this.network.getConnectedEdges(nodeId);
        let connectedNodes = [];
        try { connectedNodes = this.network.getConnectedNodes(nodeId); } catch(e){}
        
        for (let id in allNodes) {
            if (id === nodeId) {
                allNodes[id].color = { background: '#EF4444', border: '#fff' };
                allNodes[id].shadow = { enabled: true, color: 'rgba(239, 68, 68, 1)', size: 30 };
                allNodes[id].size = 30;
                allNodes[id].opacity = 1;
            } else if (connectedNodes.includes(id)) {
                allNodes[id].opacity = 1;
            } else {
                allNodes[id].opacity = 0.1;
            }
        }
        
        for (let id in allEdges) {
            if (connectedEdges.includes(id)) {
                allEdges[id].color = { color: '#EF4444' };
                allEdges[id].width = 4;
            } else {
                allEdges[id].color = { color: 'rgba(255, 255, 255, 0.03)' };
            }
        }
        
        this.nodesDataset.update(Object.values(allNodes));
        this.edgesDataset.update(Object.values(allEdges));
        
        this.network.focus(nodeId, {
            scale: 1.2,
            animation: {
                duration: 1000,
                easingFunction: 'easeInOutQuad'
            }
        });
    }
}
