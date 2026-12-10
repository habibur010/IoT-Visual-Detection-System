import uvicorn
import sys
import os

# Insert workspace root to path to resolve backend import correctly
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

if __name__ == "__main__":
    host = os.environ.get("HOST", "127.0.0.1")
    port = int(os.environ.get("PORT", "8000"))
    reload_enabled = os.environ.get("RELOAD", "true").lower() == "true"
    uvicorn.run("backend.app.main:app", host=host, port=port, reload=reload_enabled)
