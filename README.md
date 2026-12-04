<<<<<<< HEAD
# digital-marketplace
=======
# Coastal Catch — Fish Marketplace

A responsive local marketplace prototype that connects fishers directly with customers. It uses Flask and SQLite, stores uploaded images and audio as files, and keeps the Tulu audio-only flow separate from Kannada-English messaging.

## What works

- Fisher and customer registration, login, logout, role-aware dashboard, and password hashing.
- Fish listings with optional photographs, quantity, price, catch period (morning/afternoon/evening), and availability-until time. Mixed Fish is accepted as a listing name.
- Marketplace search by fish name and maximum price.
- Customer orders with a database transaction that prevents overselling. Quantity is reserved at order placement and returned if the fisher cancels.
- Voice-only catch listings can be published with a recording and a required catch photo when speech recognition or field entry fails. They are marked clearly and customers contact the fisher; they cannot be ordered until structured fish, quantity, and price details are available.
- Fisher order confirmation, completion, and cancellation.
- Text conversations and original audio uploads, stored in SQLite metadata and separate upload folders.
- Tulu audio recording, preview, upload, retrieval, and playback. The Tulu path does not transcribe or translate recordings.
- Optional browser speech recognition for message dictation and voice-based listing entry. The listing form fills only recognized fish names, quantities, and prices it can identify; all fields remain editable and submission is manual.
- Optional LibreTranslate integration for typed messages. Translation failures are surfaced, and the original message is retained.
- Responsive mobile, tablet, and desktop layouts.

## Technologies

Python 3.10+, Flask, SQLite, vanilla JavaScript, HTML, CSS, browser MediaRecorder and Web Speech APIs, optional LibreTranslate.

## Project layout

```text
backend/app.py                 Flask routes, validation, database and upload handling
frontend/templates/            Jinja pages
frontend/static/               Responsive CSS and browser features
uploads/fish_images/           Listing photos (ignored by Git)
uploads/original_audio/        Kannada-English mode original recordings
uploads/translated_audio/      Reserved for translated audio assets
uploads/tulu_audio/            Original Tulu recordings
instance/                      SQLite database (ignored by Git)
requirements.txt
.env.example
```

## Run locally

From the project folder in PowerShell:

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
$env:SECRET_KEY = "replace-this-with-a-long-random-value"
python backend\app.py
```

Open <http://127.0.0.1:5000>. The database and upload directories are created automatically at first run. Add your translation key and region to `.env` before starting the server. To use a different database or upload location, set `DATABASE_PATH` or `UPLOAD_FOLDER` in `.env`.

## Optional translation setup

For optional Kannada-English message translation and an English translation preview in Add Fish voice entry, create an Azure Translator resource and set `AZURE_TRANSLATOR_KEY` and `AZURE_TRANSLATOR_REGION`; the default endpoint is `https://api.cognitive.microsofttranslator.com`. Azure lists Kannada (`kn`) as a supported source and target language. Voice field extraction itself uses the original Kannada transcript and built-in vocabulary, so it does not require Azure. Keep keys in environment variables; do not put them in source code.

LibreTranslate can be set with `LIBRETRANSLATE_URL` and optional `LIBRETRANSLATE_API_KEY`, but the server must have Kannada models installed. Kannada is not in the standard published LibreTranslate language list, so a generic LibreTranslate URL may still return an unsupported-language error. If no provider is configured or translation fails, the original text remains visible and the app reports the failure; it does not claim a translation succeeded.

## Voice features and browser support

Microphone features require a secure browser context: localhost works for local development; deployed sites need HTTPS and explicit microphone permission. For speech-to-text, use Chrome or Edge, allow microphone access from the browser address bar, and keep an internet connection because Web Speech recognition is browser-provided. Select Kannada or English before dictating. The Add Fish form displays the live transcript and fills recognized fish names, kg quantity, rupee price, today/tomorrow availability, and a spoken clock time when it can identify them. English fish names and common Kannada names are supported; review and edit every field before publishing. An English/Kannada interface toggle is available in the top navigation (translation coverage is partial).

The prototype stores translated message text when LibreTranslate is configured. Translated text can be spoken with the browser speech synthesis voice when available; a separate translated audio file is not generated by the current backend, and translated-audio storage is reserved for a future speech provider integration. Voice recordings are not automatically transcribed or translated on the backend. Tulu messages stay audio-only throughout.

## Security and demo notes

- Passwords use Werkzeug's password hashing; role checks protect fisher and customer actions.
- Upload names are randomized, extensions are allow-listed, and Flask limits requests to 12 MB.
- Listing photos are public. Original and Tulu recordings require the authenticated sender or recipient.
- Use a strong random `SECRET_KEY` outside local demos. Do not expose Flask's development server on a public network.
- Keep `instance/`, `.env`, and uploaded user content out of Git. This is an educational prototype, not a production deployment: add CSRF protection, rate limiting, production hosting, database migrations, and a managed speech/translation provider before public use.

## Four-member module guide

- Marketplace and listings: `/marketplace`, `/listings/new`, and listing routes in `backend/app.py`.
- Authentication and dashboards: `/register`, `/login`, `/dashboard`.
- Kannada-English messaging and optional translation: `/api/messages/text`, `/api/messages/audio`, and `frontend/static/app.js`.
- Tulu audio-only communication: `/api/messages/tulu` and the Tulu recording controls in the messages page.

### Speech recognition and Kannada words

Voice entry uses the browser Web Speech API (SpeechRecognition, or webkitSpeechRecognition in Chromium browsers) and requests the kn-IN locale for Kannada or en-IN for English. The browser/vendor supplies the recognition service; this project does not train or host an ML model. The app then maps recognized fish aliases and number words into form values. The initial Kannada vocabulary includes common names for sardines, mackerel, pomfret, prawns, kingfish, and mixed fish, plus common spoken numbers and units. Recognition quality depends on the browser service, microphone, accent, and network. Add local-market spellings/aliases to the 
ames list and number terms to wordNumbers in 
rontend/static/app.js; those dictionaries normalize known speech results but do not teach the browser to hear new sounds.

Add Fish voice entry does not require a translation service for field extraction. It maps recognized English/Kannada fish names, quantities, prices, catch periods, and availability times directly; when Azure is configured, it also shows an English translation preview. Review the transcript and fields before publishing.

Add Fish voice workflow: choose Kannada or English, speak, review the transcript, then click Submit voice & fill fields. If recognition fails or fields are incomplete, record a voice note and choose Voice-only listing (or submit with incomplete fields and a recording). The original recording is saved and played on the listing. Voice-only listings have no order form because quantity and price are unknown; customers contact the fisher. Tulu can be selected as an audio-only recording language and is never transcribed or translated.
>>>>>>> c7d4260 (adding the app)
