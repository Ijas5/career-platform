# CareerPath – AI-Powered Career Development Platform

CareerPath is a full-stack career development platform designed to help users create professional resumes, receive AI-powered career assistance, match resumes with job descriptions, and book career consultation sessions.

## Features

### 1. Authentication
- User registration and login
- JWT-based authentication
- Password hashing
- Protected user profile

### 2. Resume Builder
- Create, edit, and manage resumes
- Rich-text resume editor
- Modern and ATS-friendly resume templates
- Resume preview and PDF printing

### 3. AI Career Assistant
- AI-powered career guidance
- Professional summary generation
- Resume experience improvement
- Project description generation

### 4. AI Resume Matcher
- Match resumes against job descriptions
- Resume similarity scoring
- Matched and missing skills identification
- Personalized improvement suggestions

### 5. Career Consultation
- View available consultation slots
- Book consultation sessions
- Prevent duplicate and overlapping bookings
- Mock payment integration
- Google Calendar event creation
- Google Meet link generation
- Email confirmation

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | Next.js, React, TypeScript, Tailwind CSS |
| Backend | Node.js, Express.js, TypeScript |
| Database | MongoDB, Mongoose |
| AI Integration | Google Gemini API |
| Machine Learning | Python, FastAPI, scikit-learn |
| Authentication | JWT, bcrypt |
| Calendar | Google Calendar API |
| Email | Nodemailer |
| Payment | Mock payment mode; Stripe integration code included |

## Project Structure

```text
career-platform/
│
├── backend/
│   └── src/
│       ├── controllers/
│       ├── models/
│       ├── routes/
│       ├── middleware/
│       └── services/
│
├── frontend/
│   ├── app/
│   ├── components/
│   └── lib/
│
├── ml-service/
│   ├── main.py
│   └── venv/
│
├── docs/
├── .gitignore
└── README.md
```

## Prerequisites

- Node.js and npm
- Python 3
- MongoDB
- Google Gemini API key for AI features
- Google Calendar OAuth credentials for calendar integration
- Gmail SMTP credentials for email notifications

## Installation and Setup

### 1. Clone the repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd career-platform
```

### 2. Backend Setup

```bash
cd backend
npm install
```

Create a `.env` file in the backend directory and configure the required environment variables:

```env
PORT=5000
CLIENT_URL=http://localhost:3000
FRONTEND_URL=http://localhost:3000

MONGODB_URI=mongodb://127.0.0.1:27017/career_platform
JWT_SECRET=your_jwt_secret

ML_SERVICE_URL=http://127.0.0.1:8000

GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=your_configured_gemini_model

PAYMENT_MODE=mock
```

Configure Google Calendar OAuth, SMTP, and Stripe credentials separately when using those integrations.

Start the backend:

```bash
npm run dev
```

Backend URL: `http://localhost:5000`

### 3. Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
```

Create `.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api
```

Start the frontend:

```bash
npm run dev
```

Frontend URL: `http://localhost:3000`

### 4. Machine Learning Service Setup

Open another terminal:

```bash
cd ml-service
python -m venv venv
```

Activate the virtual environment on Windows:

```bash
venv\Scripts\activate
```

Install the required Python dependencies:

```bash
pip install -r requirements.txt
```

Start the ML service:

```bash
uvicorn main:app --reload --port 8000
```

ML service URL: `http://localhost:8000`

## Running the Application

Start all three services in separate terminals:

| Service | Port |
|---|---:|
| Next.js Frontend | 3000 |
| Express Backend | 5000 |
| FastAPI ML Service | 8000 |

## Payment Integration

The application currently uses mock payment mode for testing the consultation booking workflow.

Stripe Checkout and webhook integration code is included, but live Stripe payment processing requires credentials and separate configuration/testing.

## Security

- JWT authentication
- Password hashing using bcrypt
- Protected API endpoints
- Environment-based configuration
- Environment files excluded from Git

**Never commit API keys, passwords, OAuth tokens, or environment files to the repository.**

## Future Improvements

- Enable and test live Stripe payments
- Expand automated backend and ML tests
- Improve AI-based career recommendations
- Add more resume templates
- Deploy frontend, backend, and ML services

## Author

Developed as a full-stack AI-powered career development platform.
