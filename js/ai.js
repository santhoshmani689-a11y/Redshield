let aiHistory = [];

document.addEventListener("DOMContentLoaded", () => {
    const aiTrigger = document.getElementById("ai-trigger");
    const aiPanel = document.getElementById("ai-copilot-panel");
    const aiClose = document.getElementById("ai-close");
    const aiInput = document.getElementById("ai-input");
    const aiSend = document.getElementById("ai-send");
    const aiMessages = document.getElementById("ai-messages");

    if(!aiTrigger) return;

    // Toggle Modal
    aiTrigger.addEventListener("click", () => {
        aiPanel.classList.toggle("hidden");
        if(!aiPanel.classList.contains("hidden")) aiInput.focus();
    });

    aiClose.addEventListener("click", () => {
        aiPanel.classList.add("hidden");
    });

    // Send Message
    const sendMessage = async () => {
        const text = aiInput.value.trim();
        if(!text) return;
        
        appendMessage("user", text);
        aiInput.value = "";
        
        await fetchAIResponse(text);
    };

    aiSend.addEventListener("click", sendMessage);
    aiInput.addEventListener("keydown", (e) => {
        if(e.key === "Enter") sendMessage();
    });
});

async function fetchAIResponse(query, context = null) {
    const aiMessages = document.getElementById("ai-messages");
    
    // Add typing indicator
    const typingId = "typing-" + Date.now();
    const typingHTML = `
        <div id="${typingId}" class="ai-message system ai-typing">
            <span></span><span></span><span></span>
        </div>
    `;
    aiMessages.insertAdjacentHTML("beforeend", typingHTML);
    aiMessages.scrollTop = aiMessages.scrollHeight;

    try {
        const res = await fetch('http://localhost:3000/api/ai/analyze', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ query, context })
        });
        const data = await res.json();
        
        // Remove typing indicator
        const typingEl = document.getElementById(typingId);
        if(typingEl) typingEl.remove();

        appendMessage("system", data.analysis);
        
        // Gen UI: Programmatic Graph Control by AI
        if (context && context.id && window.fullScreenGraphViz) {
            window.fullScreenGraphViz.spotlightNode(context.id);
        }

    } catch(err) {
        console.error("AI Engine Offline", err);
        const typingEl = document.getElementById(typingId);
        if(typingEl) typingEl.remove();
        appendMessage("system", "⚠️ System Error: Unable to reach Neural Core.");
    }
}

function appendMessage(sender, htmlText) {
    const aiMessages = document.getElementById("ai-messages");
    const div = document.createElement("div");
    div.className = `ai-message ${sender}`;
    // very basic markdown to html conversion for bold
    div.innerHTML = htmlText.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
    aiMessages.appendChild(div);
    aiMessages.scrollTop = aiMessages.scrollHeight;
}

// Global hook so node clicks can trigger AI
window.analyzeEntityWithAI = function(nodeContext) {
    const aiPanel = document.getElementById("ai-copilot-panel");
    if(aiPanel.classList.contains("hidden")) {
        aiPanel.classList.remove("hidden");
    }
    
    const promptText = `Analyze entity ${nodeContext.id} for risk.`;
    appendMessage("user", promptText);
    fetchAIResponse(promptText, nodeContext);
};
