import os
import time
from fastapi import FastAPI, BackgroundTasks
from supabase import create_client, Client
from pydantic import BaseModel
from dotenv import load_dotenv
from fastapi.middleware.cors import CORSMiddleware

load_dotenv(dotenv_path="../server/.env")

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

SUPABASE_URL = os.environ.get("SUPABASE_URL", "https://placeholder.supabase.co")
SUPABASE_KEY = os.environ.get("SUPABASE_KEY", "placeholder_key")

supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

class AnalysisRequest(BaseModel):
    batch_id: str

def trigger_analysis():
    # 1. Fetch transactions
    response = supabase.table("transactions").select("*").execute()
    txs = response.data
    if not txs: return
    
    # Structuring detection logic (ported from analyzer.js)
    pairs = {}
    for tx in txs:
        key = f"{tx['source']}-{tx['target']}"
        if key not in pairs:
            pairs[key] = []
        pairs[key].append(tx)
        
    for key, tx_list in pairs.items():
        high_value = [t for t in tx_list if 8000 < t['amount'] < 10000]
        if len(high_value) >= 3:
            total_amt = sum(t['amount'] for t in high_value)
            alert_id = f"ALT-STRUC-{int(time.time()*1000)}"
            
            # Check if alert already logged (lazy check)
            exists = supabase.table("alerts").select("id").eq("source", high_value[0]['source']).execute()
            if not exists.data:
                supabase.table("alerts").insert({
                    "id": alert_id,
                    "severity": "High",
                    "typology": "Structuring (Smurfing)",
                    "source": high_value[0]['source'],
                    "target": high_value[0]['target'],
                    "amount": total_amt,
                    "description": f"Detected {len(high_value)} sequential transfers slightly below reporting limit."
                }).execute()

@app.post("/analyze")
async def analyze_transactions(background_tasks: BackgroundTasks):
    background_tasks.add_task(trigger_analysis)
    return {"message": "Engine running transaction tree parsing in background"}

@app.get("/")
def health_check():
    return {"status": "AML Engine Active"}
