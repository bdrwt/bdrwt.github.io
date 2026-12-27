# Baggavalli Doddasomappa Rural Welfare Trust (`baggavallitrust.org`)

Official website for the **Baggavalli Doddasomappa Rural Welfare Trust (BDRWT)** — supporting students and the local Government High School in Baggavalli through education, experiential learning, infrastructure, scholarships, health camps, and community activities.

## Key Features

- **Activities-First Hero**: Automatically spotlights the most recent featured school activity (e.g., *Annual Day Function 2026*) with a switcher for up to 3 featured events.
- **Activities & Photo Stories**: Category-filterable journal with deep-linkable story modals (`#activity/<slug>`), WhatsApp sharing, and a fullscreen keyboard-accessible photo lightbox.
- **Contact to Donate**: Selectable support causes, WhatsApp & phone quick-contact buttons, copyable email, toggleable Bank/UPI transfer details, and a smart donation inquiry form (works immediately via WhatsApp/Email handoff or connects to Formspree/Web3Forms).
- **Browser-Based CMS (Pages CMS)**: Non-technical trustees can publish new activities with photo galleries and edit trust/contact settings directly in the browser via `.pages.yml` — zero build step required on GitHub Pages.

## Managing Content as a Trustee (No Coding Needed)

1. Visit **`https://baggavallitrust.org/admin/`** (or open [Pages CMS directly](https://app.pagescms.org/bdrwt/bdrwt.github.io/main)).
2. Sign in with a GitHub account that has collaborator access to `bdrwt/bdrwt.github.io`.
3. Choose what to update:
   - **School Activities & Posts** (`data/activities.json`): Add new events, upload cover & gallery photos (saved to `assets/images/uploads/`), and toggle **Feature in Homepage Hero**.
   - **Site, Contact & Donation Settings** (`data/site.json`): Update email, phone, WhatsApp number, school address, trust registration / 80G notes, impact highlights, optional Formspree URL, and Bank/UPI transfer details.
4. Click **Save** — GitHub Pages automatically publishes the updated site within ~1 minute.

## Project Structure

```text
├── .pages.yml                  # Pages CMS schema for activities, Instagram, site & donation config
├── index.html                  # Homepage (Mission Hero, Latest 3 stories, Our Work sideways cards, Impact, Story snapshot, Instagram, Voices & Supporters)
├── work.html                   # Dedicated Our Work page (High School, Primary School & Village Empowerment)
├── activities.html             # Dedicated Stories & Activities archive page
├── story.html                  # About the Trust (Full Story, Two Generations, Leadership, Voices & Governance)
├── donate.html                 # Dedicated Support Us / Contact to Donate page & Supporters recognition
├── admin/
│   └── index.html              # Friendly Trustee CMS Portal & instructions
├── css/
│   └── styles.css              # Minimal Anthropic-inspired design system
├── js/
│   ├── markdown.js             # Lightweight XSS-safe Markdown renderer for activity stories
│   └── app.js                  # Multi-page dynamic controller (hero, filters, lightbox, Instagram & form)
├── data/
│   ├── activities.json         # School activity posts & photo galleries (editable via CMS)
│   └── site.json               # Contact, donation, Instagram & transparency config (editable via CMS)
├── assets/images/
│   ├── activities/             # Sample activity photographs (replace via CMS)
│   └── uploads/                # Media folder where Pages CMS uploads new photos
├── baggavallitrust.jpg         # Trust crest logo
├── villageclass.jpg            # Rural school photograph
└── CNAME                       # Custom domain: baggavallitrust.org
```

## Running Locally

Because the site loads JSON data via `fetch()`, preview it using any local static web server (instead of opening `index.html` directly via `file://`):

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000` in your browser.
