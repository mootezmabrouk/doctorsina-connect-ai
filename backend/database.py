"""
Database engine and session setup.
Uses PostgreSQL in prod/dev, but DATABASE_URL can be swapped (e.g. sqlite for local quick tests).
"""
import os
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql+psycopg2://doctorsina:doctorsina@localhost:5432/doctorsina_connectors",
)

# For local dev without Postgres running, allow a sqlite fallback via env var
if os.getenv("USE_SQLITE") == "1":
    DATABASE_URL = "sqlite:///./connectors_dev.db"
    engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
else:
    engine = create_engine(DATABASE_URL, pool_pre_ping=True)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()