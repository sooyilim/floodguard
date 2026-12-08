# Flood Management App Server

This is the backend server for the Flood Management App.

## Setup

1. Install dependencies:

```
npm install
```

2. Start the server:

```
node --env-file=../.env server.js
```

The server will run on http://localhost:3000 by default.

## API Endpoints

- GET /states - Get all states
- GET /states/:stateId/cities - Get cities for a specific state
- GET /contacts - Get all contacts (filtered by category)
- GET /states/:stateId/contacts - Get contacts for a specific state
- GET /states/:stateId/cities/:cityId/contacts - Get contacts for a specific city

## Note

This server uses ES modules (import/export syntax). The package.json has `"type": "module"` to support this.
