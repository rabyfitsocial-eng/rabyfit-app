# RABYFIT

KI-Fitness-App für iOS und Android mit Fokus auf Athletik für American Football und Kampfsport.
Gebaut mit Expo (SDK 58), React Native, TypeScript und Expo Router.

## Was schon drin ist

- **Onboarding** in 9 Schritten: Ziel, Level, Trainingstage, Ort und Equipment, Körperdaten, Sportart, Einwilligung nach Art. 9 DSGVO, Plan-Vorschau
- **Trainingsplan** aus geprüften Bausteinen (`src/lib/planGenerator.ts`, `src/lib/exercises.ts`), inklusive Athletik-Tag für Football oder Kampfsport
- **Heute**: Training des Tages, Wochenübersicht, Serie, Ernährungsziele, Coach-Tipp
- **Training**: Plan, aktives Workout mit Satz-Logger (letzte Werte vorausgefüllt) und Pausentimer
- **Neu (+)**: Gewicht und Wasser eintragen; Foto-Scan und Barcode als Platzhalter
- **Ernährung**: Kalorienzähler mit Mahlzeiten, Suche (7.137 Lebensmittel aus dem BLS 4.0), Barcode (Open Food Facts), Tagesziel, Wasser, Wochenübersicht nach Mahlzeiten mit Liste der gegessenen Lebensmittel. Tagebuch nur auf dem Handy
- **Schlaf** (im Recovery-Bereich): Uhrzeiten oder Dauer, Wachphasen, Qualität, Mittagsschlaf und weitere Phasen, Verlauf für Woche, Monat und Jahr. Nur auf dem Handy. Schnittstelle für spätere Quellen: `src/lib/sleepSources.ts`
- **Fortschritt**: Gewichtskurve, Anzahl Trainings, Volumen, Bestleistungen, Verlauf
- **KI-Coach**: Chat mit Vorschlägen; läuft im Demo-Modus, bis Supabase verbunden ist
- **Profil**: Sprache (DE/EN), Hell/Dunkel/System, Daten löschen
- Design: Graphit mit Neon-Lime (#C6FF3D), Dark und Light Mode

Alle Daten liegen vorerst nur auf dem Gerät (AsyncStorage).

## Starten

```bash
npm install
npx expo start
```

Dann den QR-Code mit der App **Expo Go** (iPhone/Android) scannen. Im Browser: `npx expo start --web`.

## Prüfen

```bash
npx tsc --noEmit
```

## Backend (später, kostenlos startbar)

1. Supabase-Projekt anlegen, **Region EU (Frankfurt)**.
2. `supabase/migrations/0001_init.sql` ausführen (Tabellen mit Row Level Security).
3. `.env.example` nach `.env` kopieren und URL und Anon-Key eintragen.
4. Claude-API-Schlüssel nur als Server-Secret hinterlegen und Coach-Funktion deployen:
   ```bash
   supabase secrets set ANTHROPIC_API_KEY=...
   supabase functions deploy coach
   supabase functions deploy meal-photo
   ```
   Das Modell lässt sich über die Secrets `CLAUDE_MODEL` (Coach) und `MEAL_PHOTO_MODEL` (Essensfotos) wechseln.
   Kostenbremse für Fotos: `MEAL_PHOTO_DAILY_LIMIT` je Nutzer (10) und `MEAL_PHOTO_TOTAL_LIMIT` für alle zusammen (50) pro Tag, dazu Migration `0007_meal_photo_limit.sql`.

## Ordnerstruktur

```
src/app/            Screens (Expo Router: jede Datei ist ein Screen)
src/app/(tabs)/     Heute, Training, Neu, Ernährung, Fortschritt
src/components/     UI-Bausteine (Karten, Buttons, Ringe, Diagramm)
src/i18n/           Texte Deutsch und Englisch
src/lib/            Planer, Übungen, Statistiken, Coach, Supabase
src/state/          App-Zustand, Theme, Sprache
src/theme/          Farben, Abstände, Schrift
supabase/           Datenbank-Schema und Edge Function für den KI-Coach
```

## Nächste Schritte

- Supabase verbinden (Login mit Apple/Google/E-Mail, Daten synchronisieren)
- KI für Essensfotos einschalten (gebaut, zeigt ohne Supabase nur ein Beispiel)
- Übungsvideos und Muskelkarte
- Abo mit RevenueCat und 7 Tage gratis
- App-Icon und Splashscreen im eigenen Markenlook
- Builds für TestFlight und Google Play über EAS

Hinweis: RABYFIT ist kein Medizinprodukt.
