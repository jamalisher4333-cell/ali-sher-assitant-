# Ali Sher Assistant
University project chatbot: Node.js + Express + MongoDB + Meta AI (Meta Model API).
## Run locally
npm install
cp .env.example .env  (fill MONGODB_URI and MODEL_API_KEY)
npm start
## Deploy on Railway
1. Push this folder to GitHub.
2. railway.app -> New Project -> Deploy from GitHub repo -> select repo.
3. Add MongoDB (Railway Database or MongoDB Atlas free M0) and set MONGODB_URI variable.
4. Set MODEL_API_KEY variable (Meta Model API key from dev.meta.ai).
5. Generate domain in Settings -> Networking.
Without API key/MongoDB the app still runs with built-in fallback answers.
