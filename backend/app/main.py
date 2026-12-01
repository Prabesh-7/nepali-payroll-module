from fastapi import FastAPI

app = FastAPI(title="Nepal Payroll API")


@app.get("/health")
def health():
    return {"status": "ok"}
