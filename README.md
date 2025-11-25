# Email Client Application

A full-stack email client application built with React frontend and Spring Boot backend, integrated with Nylas API for Gmail and Office 365 support.

## Features

- 📧 View emails from Gmail and Office 365
- ✏️ Create new emails
- 🔄 Edit existing emails
- 🗑️ Delete emails
- 🔐 OAuth authentication via Nylas

## Prerequisites

- Java 17 or higher
- Node.js 16 or higher
- Maven 3.6 or higher
- Nylas account with API credentials

## Project Structure

```
Nylas_Project/
├── backend/          # Spring Boot backend
│   ├── src/
│   │   └── main/
│   │       ├── java/com/emailclient/
│   │       └── resources/
│   └── pom.xml
└── frontend/         # React frontend
    ├── src/
    │   ├── components/
    │   ├── services/
    │   └── App.jsx
    └── package.json
```

## Setup Instructions

### Backend Setup

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```

2. Configure Nylas credentials in `src/main/resources/application.properties`:
   - The API key and client secret are already configured with default values
   - For production, use environment variables:
     - `NYLAS_API_KEY`
     - `NYLAS_CLIENT_SECRET`

3. Build and run the backend:
   ```bash
   mvn clean install
   mvn spring-boot:run
   ```

   The backend will start on `http://localhost:8080`

### Frontend Setup

1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the development server:
   ```bash
   npm start
   ```

   The frontend will start on `http://localhost:3000`

## Nylas Configuration

### Required Settings

1. **Client ID**: `af71088a-6141-48e8-84e9-0f31ebff564f`
2. **Client Secret**: Configured in application.properties
3. **API Key**: Configured in application.properties
4. **Redirect URI**: `http://localhost:3000/auth/callback`

### Nylas Dashboard Setup

Make sure to add the redirect URI in your Nylas application settings:
- Go to your Nylas dashboard
- Navigate to your application settings
- Add `http://localhost:3000/auth/callback` to the allowed redirect URIs

## Usage

1. Start both backend and frontend servers
2. Open `http://localhost:3000` in your browser
3. Click "Connect Gmail" or "Connect Office 365"
4. Complete the OAuth flow
5. Start managing your emails!

## API Endpoints

### Authentication
- `GET /api/auth/connect/{provider}` - Get OAuth URL
- `POST /api/auth/callback` - Handle OAuth callback

### Emails
- `GET /api/emails/{grantId}` - Get all emails
- `GET /api/emails/{grantId}/{messageId}` - Get specific email
- `POST /api/emails/{grantId}` - Create new email
- `PUT /api/emails/{grantId}/{messageId}` - Update email
- `DELETE /api/emails/{grantId}/{messageId}` - Delete email

## Environment Variables

### Backend
- `NYLAS_API_KEY` - Your Nylas API key
- `NYLAS_CLIENT_SECRET` - Your Nylas client secret

### Frontend
- `REACT_APP_API_URL` - Backend API URL (default: `http://localhost:8080/api`)

## Troubleshooting

### OAuth Issues
- Ensure the redirect URI matches exactly in Nylas dashboard
- Check that CORS is properly configured
- Verify client ID and secret are correct

### API Errors
- Check Nylas API key is valid
- Verify grant ID is stored correctly
- Check network connectivity to Nylas API

## Development

### Backend
- Main application: `com.emailclient.EmailClientApplication`
- Controllers: `com.emailclient.controller`
- Services: `com.emailclient.service`
- Models: `com.emailclient.model`

### Frontend
- Main component: `src/App.jsx`
- Components: `src/components/`
- Services: `src/services/`

## License

This project is for educational purposes.

