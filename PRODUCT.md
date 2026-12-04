# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Everyone the site serves matters the same; no single audience takes priority:

- Students of EPJA N° 753 (Rawson, Chubut): young people and adults back at school, often doing semi-in-person classes, who use the classroom (`#aula`), profile, self-assessments and downloadable certificates.
- Entrepreneurs and third-sector organizations of the Valle Inferior del Río Chubut (VIRCH) who take short courses and show their work in the Vitrina territorial (list and map).
- The general public, who read open material like the Diario de Finanzas without signing in.
- Prof. Carina Luna herself, who runs the admin panels (courses, EPJA students, modules, resources, certificates).

## Product Purpose

profeluna.ar is Prof. Carina Luna's training site: "Que el saber sea bien común." It offers free courses and teaching materials for EPJA students and for people and organizations in the social economy, so they can learn at their own pace, from their phone, with a certificate of approval. Success means students and learners finish their path and organizations in the territory get visible.

## Positioning

Teaching grounded in the social, community and solidarity economy (Economía Social, Comunitaria y Solidaria, ESCyS) and in andragogy: learning starts from each adult's life story and from the real territory of Rawson and the VIRCH. Courses are free; only the certificate carries a contribution, which feeds a solidarity revolving fund (fondo rotativo solidario) that finances women's ventures and third-sector organizations and is returned to fund the next project.

## Operating Context

- Students follow fichas didácticas, activities and practical work that complement in-person or semi-in-person classes, then take self-assessments and download a certificate.
- Organizations communicate what they do in the Vitrina, without intermediaries.
- Open readings (Diario de Finanzas · Curso express) are "Finanzas al toque" booklets: eight short plates each with real Argentine numbers, read in an embedded flip-book viewer.

## Capabilities and Constraints

- Vue 3 single-page app with hash routes (`#inicio`, `#vitrina`, `#mapa`, `#finanzas`, `#sobre-mi`, `#login`, `#aula`, `#perfil`, `#admin`, `#admin-epja`, `#certificado-epja?...`), built with Vite; Express API under `/api`; deployed as one Vercel project at profeluna.ar.
- Standalone static pages also live in `frontend/public/` (course pages, booklets).
- Must stay easy to use on phones, including cheap phones on slow connections.

## Brand Commitments

- Keep the current look: palette verde #40624E, terracota #BE5A3C, ocre #DEA23B, salvia #DDE7DA, crema #F6F1E7, tinta #2A2723; Fraunces for headings and Work Sans for text; the laurel garland and the Profe Luna logo mark.
- Voice of the social economy: community and shared knowledge come first; no customers, no profit framing.
- Rioplatense Spanish with "vos", close and plain ("al toque", "la plata").

## Evidence on Hand

- Real photo of Carina (`frontend/public/assets/carina.png`), logo (`frontend/public/favicon.png`), laurel (`frontend/public/assets/laurel-garland.svg`).
- Real academic bio and work lines (on `#sobre-mi`).
- Three Finanzas al toque booklets (`frontend/public/finanzas/`).
- Organizations in the Vitrina come from the API; Accionar (Rawson) is the fallback example.
- No testimonials, student numbers or outcome statistics exist; do not invent them.

## Product Principles

1. Knowledge as a common good: free and open by default; the only charge is the certificate contribution, and it goes back to the territory.
2. Start from the learner's life: the experience they bring is the starting point, not the destination.
3. Territory first: Rawson, the VIRCH and Chubut are the subject matter, not decoration.
4. Plain and reachable: works on any phone, in words anyone can follow.
