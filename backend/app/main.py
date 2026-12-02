from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.db.initialize import initialize_database


@asynccontextmanager
async def lifespan(_: FastAPI):
    initialize_database()
    yield


app = FastAPI(title="Nepal Payroll API", lifespan=lifespan)


@app.get("/health")
def health():
    return {"status": "ok"}
