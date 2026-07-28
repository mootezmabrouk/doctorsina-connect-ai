# DoctorSina Connect AI - Module 1

This project is a full-stack data integration platform for managing connectors, import/export jobs, synchronization flows, and data quality checks.

It currently includes:
- a FastAPI backend for connectors and data workflows
- a Next.js frontend for managing the platform
- PostgreSQL for persistence
- RabbitMQ for asynchronous processing

## Project Overview

The application is designed to help users:
- create and manage connectors
- configure import and export jobs
- run data synchronization processes
- review patients, duplicates, and quality issues
- process OCR documents and consent records
- audit system activity

## Current Architecture

### Backend
The backend is built with FastAPI and organized into the following main areas:
- `backend/main.py` - application entry point and router registration
- `backend/routers/` - API endpoints for connectors, imports, exports, sync, mapping, patients, duplicates, quality, OCR, consent, and audit
- `backend/services/` - business logic for scheduling, validation, synchronization, OCR, and exports/imports
- `backend/models/` - SQLAlchemy models
- `backend/schemas/` - request/response schemas

### Frontend
The frontend is built with Next.js and provides pages for:
- connectors management
- import jobs
- export jobs
- creation forms for new workflows

## Tech Stack

### Backend
- Python
- FastAPI
- SQLAlchemy
- PostgreSQL
- RabbitMQ
- Pydantic
- APScheduler

### Frontend
- Next.js
- React
- TypeScript
- Tailwind CSS

## Prerequisites

Make sure you have the following installed:
- Python 3.10+ (recommended)
- Node.js 18+
- PostgreSQL
- RabbitMQ
- Docker Desktop (optional, for local services)

## Backend Setup

1. Open the backend folder:
   ```bash
   cd backend
   ```

2. Create and activate a virtual environment:
   ```bash
   python -m venv .venv
   .venv\Scripts\activate
   ```

3. Install Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```

4. Start the required services:
   - PostgreSQL
   - RabbitMQ

   You can use Docker Compose from the backend folder:
   ```bash
   docker compose up -d db rabbitmq
   ```

5. Run the backend API:
   ```bash
   uvicorn main:app --reload
   ```

The API will be available at:
- http://localhost:8000
- health check: http://localhost:8000/health

## Frontend Setup

1. Open the frontend folder:
   ```bash
   cd frontend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the development server:
   ```bash
   npm run dev
   ```

The frontend will be available at:
- http://localhost:3000

## Running Tests

Backend tests can be run with:
```bash
pytest
```

## Main Features

### Connectors
Manage external connectors, enable/disable them, test connections, and view connector status.

### Imports
Create import jobs, trigger runs, monitor execution history, and review imported records.

### Exports
Create export jobs, trigger exports, monitor run status, and download or store exported files.

### Sync and Mapping
Support synchronization workflows and mapping logic between source and target data structures.

### Data Quality and Duplicates
Track duplicate records, quality issues, and patient-related data states.

### OCR and Consent
Handle OCR-based document processing and consent-related workflows.

### Audit
Track important system events and audit logs.

## Repository Structure

```text
backend/
  models/          # SQLAlchemy models
  routers/         # FastAPI endpoints
  services/        # business logic
  schemas/         # Pydantic schemas
  tests/           # backend tests

frontend/
  app/             # Next.js app pages and routes
  public/          # static assets
```

## Notes

This repository is still evolving, and the current README reflects the state of the project up to this point. Future updates should expand the documentation as new features are added.
