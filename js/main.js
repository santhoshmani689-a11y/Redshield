let currentGlobalData = null;
let fullScreenGraphViz = null;
let riskChartInstance = null;
let liveStreamInterval = null;
document.addEventListener("DOMContentLoaded", () => {
    initApp();
});

function initApp() {
    // Top-right Refresh button (Dashboard)
    const refreshBtn = document.getElementById("btn-refresh");
    if(refreshBtn) {
        refreshBtn.addEventListener("click", async () => {
            refreshBtn.innerHTML = `<i class="ph ph-spinner ph-spin"></i> Interrogating Database...`;
            try {
                await fetch('http://localhost:3000/api/transactions/seed', { method: 'POST' });
                await fetch('http://localhost:8000/analyze', { method: 'POST' });
            } catch(e) { console.error("FastAPI Engine offline:", e); }
            
            setTimeout(async () => {
                await runAnalysis();
                refreshBtn.innerHTML = `<i class="ph ph-arrows-clockwise"></i> Analyze`;
            }, 1000);
        });
    }

    // Modal closing
    document.querySelector(".close-btn").addEventListener("click", () => {
        document.getElementById("node-modal").classList.add("hidden");
    });

    // --- Tab Switching Logic ---
    const navItems = document.querySelectorAll(".nav-item");
    const views = document.querySelectorAll(".view");

    navItems.forEach(item => {
        item.addEventListener("click", (e) => {
            e.preventDefault();
            const targetId = item.getAttribute("data-target");
            
            navItems.forEach(nav => nav.classList.remove("active"));
            
            // Reapply active strictly to both the mobile and desktop version if they co-exist
            navItems.forEach(nav => {
                if(nav.getAttribute("data-target") === targetId) {
                    nav.classList.add("active");
                }
            });

            views.forEach(view => {
                if(view.id === `view-${targetId}`) {
                    view.classList.remove("hidden");
                } else {
                    view.classList.add("hidden");
                }
            });

            // If switching to flow analytics, render the full screen graph
            if (targetId === "flow" && currentGlobalData) {
                if (!fullScreenGraphViz) {
                    fullScreenGraphViz = new GraphVisualizer("network-graph-full", handleNodeClick);
                }
                setTimeout(() => {
                    fullScreenGraphViz.render(currentGlobalData.nodes, currentGlobalData.transactions);
                }, 50);
            }
        });
    });

    // Global Search Interactions
    const globalSearch = document.getElementById("global-search");
    if(globalSearch) {
        globalSearch.addEventListener("input", (e) => {
            const val = e.target.value.toLowerCase();
            // Just high-level interaction showing it works
            if(val === "trigger") runAnalysis(); 
        });
    }

    // Entities Search filtering
    const entitySearch = document.getElementById("entity-search");
    if(entitySearch) {
        entitySearch.addEventListener("input", (e) => {
            const val = e.target.value.toLowerCase();
            const rows = document.querySelectorAll("#entities-tbody tr");
            rows.forEach(row => {
                const text = row.innerText.toLowerCase();
                row.style.display = text.includes(val) ? "" : "none";
            });
        });
    }

    // Settings save mock
    const saveBtn = document.getElementById("save-settings-btn");
    if(saveBtn) {
        saveBtn.addEventListener("click", () => {
            saveBtn.innerHTML = `<i class="ph ph-check"></i> Saved!`;
            setTimeout(() => { saveBtn.innerHTML = `<i class="ph ph-check"></i> Save Details`; }, 2000);
        });
    }

    // Initialize Hackathon features
    initLiveStream();
    initChart();

    // Initial run
    runAnalysis();
}

async function runAnalysis() {
    try {
        const [nodesRes, txsRes, alertsRes] = await Promise.all([
            fetch('http://localhost:3000/api/entities').catch(()=>null),
            fetch('http://localhost:3000/api/transactions').catch(()=>null),
            fetch('http://localhost:3000/api/alerts').catch(()=>null)
        ]);

        if (!nodesRes || !nodesRes.ok) {
            console.warn("API Offline or invalid Supabase Configuration. Showing empty default.");
            throw new Error("API Offline");
        }

        const nodes = await nodesRes.json();
        const transactions = await txsRes.json();
        const alerts = await alertsRes.json();

        // Catch supabase errors correctly mapped into arrays
        const validNodes = Array.isArray(nodes) ? nodes : [];
        const validTransactions = Array.isArray(transactions) ? transactions : [];
        const validAlerts = Array.isArray(alerts) ? alerts : [];

        currentGlobalData = { nodes: validNodes, transactions: validTransactions, alerts: validAlerts };

        updateKPIs(currentGlobalData);
        updateAlerts(validAlerts);
        updateAllAlerts(validAlerts);
        updateEntities(validNodes);

        const graphViz = new GraphVisualizer("network-graph", handleNodeClick);
        graphViz.render(validNodes, validTransactions);

        if(fullScreenGraphViz && !document.getElementById("view-flow").classList.contains("hidden")) {
            fullScreenGraphViz.render(validNodes, validTransactions);
        }

    } catch(err) {
        console.error("Backend Error Structure:", err);
        document.getElementById("kpi-volume").innerText = "DB ERROR";
        document.getElementById("kpi-volume").style.color = "var(--danger-red)";
    }
}

function updateKPIs(data) {
    const totalVolume = data.transactions.reduce((sum, tx) => sum + tx.amount, 0);
    document.getElementById("kpi-volume").innerText = `₹${totalVolume.toLocaleString()}`;
    document.getElementById("kpi-alerts").innerText = data.nodes.filter(n => n.risk_score >= 80).length;
    document.getElementById("kpi-entities").innerText = data.nodes.length;
    const badge = document.getElementById("alert-badge");
    const badgeDesktop = document.getElementById("alert-badge-desktop");
    
    if(badge) {
        badge.innerText = data.alerts.length;
        badge.style.display = data.alerts.length > 0 ? "block" : "none";
    }
    if(badgeDesktop) {
        badgeDesktop.innerText = data.alerts.length;
        badgeDesktop.style.display = data.alerts.length > 0 ? "block" : "none";
    }
}

function updateAlerts(alerts) {
    const tbody = document.getElementById("alerts-tbody");
    if (!tbody) return;
    tbody.innerHTML = "";

    if (alerts.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--text-muted);">No suspicious activities detected.</td></tr>`;
        return;
    }

    // Show only top 3 for dashboard
    alerts.slice(0, 3).forEach(alert => {
        const severityClass = alert.severity === 'High' ? 'high' : 'medium';
        const tr = document.createElement("tr");

        tr.innerHTML = `
            <td><span class="tag ${severityClass}">${alert.severity}</span></td>
            <td>
                <div style="font-weight: 500;">${alert.typology}</div>
                <div style="font-size: 0.75rem; color: var(--text-muted);">${alert.description}</div>
            </td>
            <td><span class="node-link" onclick="openNodeModal('${alert.source}')">${alert.source}</span></td>
            <td><span class="node-link" onclick="openNodeModal('${alert.target}')">${alert.target}</span></td>
            <td style="font-family: monospace; font-weight: 600; color: var(--danger-red);">₹${alert.amount.toLocaleString()}</td>
        `;

        tbody.appendChild(tr);
    });
}

function updateAllAlerts(alerts) {
    const tbody = document.getElementById("all-alerts-tbody");
    if (!tbody) return;
    tbody.innerHTML = "";

    if (alerts.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: var(--text-muted);">No logs available.</td></tr>`;
        return;
    }

    alerts.forEach(alert => {
        const severityClass = alert.severity === 'High' ? 'high' : 'medium';
        const tr = document.createElement("tr");

        tr.innerHTML = `
            <td style="font-family: monospace; color: var(--text-muted);">${alert.id.slice(0, 14)}...</td>
            <td><span class="tag ${severityClass}">${alert.severity}</span></td>
            <td>
                <div style="font-weight: 500;">${alert.typology}</div>
                <div style="font-size: 0.75rem; color: var(--text-muted);">${alert.description}</div>
            </td>
            <td><span class="node-link" onclick="openNodeModal('${alert.source}')">${alert.source}</span></td>
            <td><span class="node-link" onclick="openNodeModal('${alert.target}')">${alert.target}</span></td>
            <td style="font-family: monospace; font-weight: 600; color: var(--danger-red);">₹${alert.amount.toLocaleString()}</td>
            <td><button class="btn" onclick="reviewAlert('${alert.id}', this)" style="padding: 4px 12px; font-size: 0.75rem; background: var(--accent-blue); color: white; border: none; cursor: pointer;">Review</button></td>
        `;
        tbody.appendChild(tr);
    });
}

function updateEntities(nodes) {
    const tbody = document.getElementById("entities-tbody");
    if (!tbody) return;
    tbody.innerHTML = "";

    // Sort by risk score descending
    const sortedNodes = [...nodes].sort((a,b) => b.risk_score - a.risk_score);

    sortedNodes.forEach(node => {
        let riskColor = '#10B981'; // Green
        let riskText = 'Low Risk';
        if(node.risk_score >= 80) { riskColor = '#EF4444'; riskText = 'High Risk'; }
        else if(node.risk_score >= 40) { riskColor = '#F59E0B'; riskText = 'Medium Risk'; }

        const tr = document.createElement("tr");

        tr.innerHTML = `
            <td><span class="node-link" onclick="openNodeModal('${node.id}')"><i class="ph ph-identification-card"></i> ${node.id}</span></td>
            <td style="text-transform: capitalize;">${node.type}</td>
            <td>
                <div style="display: flex; align-items: center; gap: 8px;">
                    <div style="width: 100px; height: 6px; background: rgba(255,255,255,0.1); border-radius: 4px; overflow: hidden;">
                        <div style="width: ${node.risk_score}%; height: 100%; background: ${riskColor};"></div>
                    </div>
                    <span style="font-size: 0.8rem; font-weight: 600; color: ${riskColor};">${Math.floor(node.risk_score)}</span>
                </div>
            </td>
            <td style="font-family: monospace;">₹${node.balance.toLocaleString()}</td>
            <td>${node.opened_date}</td>
            <td><button class="btn" onclick="openNodeModal('${node.id}')" style="padding: 4px 12px; font-size: 0.75rem; border: 1px solid var(--panel-border); background: transparent; color: white;">View Details</button></td>
        `;
        tbody.appendChild(tr);
    });
}

function openNodeModal(nodeId) {
    if(!currentGlobalData) return;
    const nodeData = currentGlobalData.nodes.find(n => n.id === nodeId);
    if(nodeData) handleNodeClick(nodeData);
}

function handleNodeClick(nodeData) {
    const modal = document.getElementById("node-modal");
    const mTitle = document.getElementById("modal-title");
    const mBody = document.getElementById("modal-body");

    mTitle.innerText = `Entity Profile: ${nodeData.id}`;
    
    let riskColor = '#10B981';
    if(nodeData.risk_score >= 80) riskColor = '#EF4444';
    else if(nodeData.risk_score >= 40) riskColor = '#F59E0B';

    mBody.innerHTML = `
        <div style="margin-top: 16px; display: flex; flex-direction: column; gap: 12px; font-size: 0.95rem;">
            <div style="display: flex; justify-content: space-between; padding-bottom: 8px; border-bottom: 1px solid rgba(255,255,255,0.05);">
                <strong style="color: var(--text-muted);">Account Type:</strong> <span style="text-transform: capitalize;">${nodeData.type}</span>
            </div>
            <div style="display: flex; justify-content: space-between; padding-bottom: 8px; border-bottom: 1px solid rgba(255,255,255,0.05);">
                <strong style="color: var(--text-muted);">Assigned Risk:</strong> <span style="color: ${riskColor}; font-weight: 700;">${Math.floor(nodeData.risk_score)}/100</span>
            </div>
            <div style="display: flex; justify-content: space-between; padding-bottom: 8px; border-bottom: 1px solid rgba(255,255,255,0.05);">
                <strong style="color: var(--text-muted);">Reserve Balance:</strong> <span style="font-family: monospace;">₹${nodeData.balance.toLocaleString()}</span>
            </div>
            <div style="display: flex; justify-content: space-between; padding-bottom: 8px; border-bottom: 1px solid rgba(255,255,255,0.05);">
                <strong style="color: var(--text-muted);">Origin Date:</strong> <span>${nodeData.opened_date}</span>
            </div>
            <button id="modal-ai-ask-btn" class="btn primary" style="margin-top: 10px; width: 100%; box-shadow: 0 0 15px var(--accent-blue-glow);"><i class="ph ph-robot"></i> Ask Intelligence Engine</button>
            ${nodeData.risk_score >= 80 ? `<button id="modal-lockdown-btn" class="btn" style="margin-top: 10px; width: 100%; background: var(--danger-red); color: white; box-shadow: 0 0 15px var(--danger-red-glow);"><i class="ph ph-warning-octagon"></i> INITIATE LOCKDOWN</button>` : ''}
        </div>
    `;

    modal.classList.remove("hidden");
    
    setTimeout(() => {
        const aiBtn = document.getElementById("modal-ai-ask-btn");
        if(aiBtn && window.analyzeEntityWithAI) {
            aiBtn.onclick = () => {
                modal.classList.add("hidden");
                window.analyzeEntityWithAI(nodeData);
            };
        }
    }, 50);
}

function reviewAlert(alertId, btnElement) {
    btnElement.innerHTML = `<i class="ph ph-check-circle"></i> Reviewed`;
    btnElement.style.background = 'var(--success-green)';
    btnElement.style.color = 'white';
    btnElement.style.cursor = 'default';
    btnElement.disabled = true;
    
    const row = btnElement.closest('tr');
    if(row) {
        row.style.opacity = '0.4';
        row.style.transition = 'opacity 0.3s ease-in-out';
    }
}

// --- Hackathon Features ---

function initChart() {
    const ctx = document.getElementById('riskChart');
    if(!ctx) return;
    
    // Gradient fill
    let gradient = ctx.getContext('2d').createLinearGradient(0, 0, 0, 400);
    gradient.addColorStop(0, 'rgba(16, 185, 129, 0.5)'); // Hacker green
    gradient.addColorStop(1, 'rgba(16, 185, 129, 0.0)');

    const data = {
        labels: ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00', 'Now'],
        datasets: [{
            label: 'Network Risk Velocity',
            data: [12, 19, 15, 25, 22, 35, 42],
            borderColor: '#10B981',
            backgroundColor: gradient,
            borderWidth: 2,
            tension: 0.4,
            fill: true,
            pointBackgroundColor: '#10B981',
            pointBorderColor: '#fff',
            pointHoverBackgroundColor: '#fff',
            pointHoverBorderColor: '#10B981'
        }]
    };

    riskChartInstance = new Chart(ctx, {
        type: 'line',
        data: data,
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#94A3B8' } },
                x: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#94A3B8' } }
            },
            plugins: {
                legend: { labels: { color: '#F8FAFC' } }
            }
        }
    });

    // Simulate live chart data
    setInterval(() => {
        if(!riskChartInstance) return;
        const pts = riskChartInstance.data.datasets[0].data;
        pts.shift();
        pts.push(Math.floor(Math.random() * 20) + 30);
        riskChartInstance.update('none');
    }, 5000);
}

function initLiveStream() {
    const stream = document.getElementById("live-feed-stream");
    if(!stream) return;

    if(liveStreamInterval) clearInterval(liveStreamInterval);

    liveStreamInterval = setInterval(() => {
        const timestamp = new Date().toISOString().substring(11, 23);
        const amounts = [1500, 3200, 9500, 10500, 450, 88000];
        const amt = amounts[Math.floor(Math.random() * amounts.length)];
        const isAlert = amt >= 9500;
        
        const line = document.createElement("div");
        line.style.animation = "fadeUp 0.3s ease-out";
        line.innerHTML = `<span style="color:var(--text-muted)">[${timestamp}]</span> 
                          ${isAlert ? '<span style="color:var(--danger-red); font-weight:bold;">[WARN]</span>' : '<span style="color:var(--success-green)">[INFO]</span>'} 
                          Txn processed: ₹${amt.toLocaleString()} via Gateway-${Math.floor(Math.random()*9+1)}`;
        
        stream.appendChild(line);
        if(stream.childNodes.length > 8) stream.removeChild(stream.firstChild);
    }, 1800);
}

window.initiateLockdown = function() {
    const overlay = document.getElementById("lockdown-overlay");
    const progress = document.getElementById("lockdown-progress");
    const textInfo = document.getElementById("lockdown-text");
    
    if(!overlay) return;
    
    overlay.classList.remove("hidden");
    
    let p = 0;
    textInfo.innerText = "Encrypting node pathways... 0%";
    const lockdownInterval = setInterval(() => {
        p += 5;
        progress.style.width = p + "%";
        textInfo.innerText = `Encrypting node pathways... ${p}%`;
        
        if(p >= 100) {
            clearInterval(lockdownInterval);
            textInfo.innerText = "LOCKDOWN COMPLETE. ASSETS FROZEN.";
            textInfo.style.color = "var(--danger-red)";
            textInfo.style.fontWeight = "bold";
            textInfo.style.fontSize = "1.5rem";
            progress.style.background = "#fff";
            
            setTimeout(() => {
                overlay.classList.add("hidden");
                // Reset for next time
                setTimeout(() => {
                    progress.style.width = "0%";
                    progress.style.background = "var(--danger-red)";
                    textInfo.style.color = "var(--text-primary)";
                    textInfo.style.fontSize = "1rem";
                    textInfo.style.fontWeight = "normal";
                }, 1000);
            }, 3000);
        }
    }, 100);
}

// Add event listener binding for lockdown button inside modal
document.addEventListener("click", (e) => {
    if(e.target.id === "modal-lockdown-btn" || e.target.closest("#modal-lockdown-btn")) {
        const modal = document.getElementById("node-modal");
        if(modal) modal.classList.add("hidden");
        window.initiateLockdown();
    }
});
