# Hayes Auto – laskutusportaali

Valmis responsiivinen web-sovellus Hayes Auton FiveM-mekaanikoille. Ulkoasu on tumma musta/sininen ja käyttöliittymä toimii tietokoneella sekä puhelimella.

## Sisältö
- Discord OAuth -kirjautuminen Supabasen kautta
- Käyttöoikeushakemus ja ylläpitäjän hyväksyntä/hylkäys
- Pelihahmon nimi tallennetaan profiiliin kerran ja lisätään automaattisesti laskutuksiin
- Laskutushistoria, haku, viikkokohtainen laskuttajalista ja yhteissummat
- Supabase Row Level Security -käyttöoikeussäännöt

## Tarvitset
- GitHub-tilin
- Supabase-tilin
- Discord Developer -sovelluksen
- Cloudflare Pages -tilin (julkaisu)

## A. Luo Supabase-tietokanta
1. Luo projekti osoitteessa https://supabase.com/.
2. Avaa projektin **SQL Editor**.
3. Kopioi ja aja tiedosto `supabase/schema.sql`.
4. Avaa **Project Settings → API** ja kopioi Project URL sekä `anon` / publishable key.

## B. Ota Discord-kirjautuminen käyttöön
1. Avaa https://discord.com/developers/applications ja luo Hayes Auto -sovellus.
2. Avaa **OAuth2** ja kopioi Client ID ja Client Secret.
3. Supabasessa: **Authentication → Providers → Discord**, ota käyttöön ja lisää Client ID sekä Client Secret.
4. Supabasessa: **Authentication → URL Configuration**:
   - Site URL: julkaistun sivuston osoite (kehityksessä esim. `http://localhost:5173`)
   - Redirect URLs: lisää Supabasen näyttämä callback URL sekä julkaistun sivuston osoite.
5. Discordin OAuth2 Redirects -kohtaan lisää täsmälleen Supabasen Discord-providerin callback URL (muotoa `https://PROJECT.supabase.co/auth/v1/callback`).
6. Tallenna asetukset.

## C. Lisää sovelluksen ympäristömuuttujat
1. Kopioi `.env.example` tiedostoksi `.env`.
2. Lisää siihen Supabasen Project URL ja anon/publishable key:
   ```
   VITE_SUPABASE_URL=https://PROJECT.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_KEY
   ```
3. Älä koskaan lisää `service_role`-avainta selaimessa käytettävään sovellukseen.

## D. Testaa paikallisesti
Asenna Node.js LTS: https://nodejs.org/
Avaa projektikansio terminaalissa ja aja:
```
npm install
npm run dev
```
Avaa terminaalin ilmoittama paikallinen osoite.

## E. Tee ensimmäisestä ylläpitäjä
1. Kirjaudu sovellukseen ensimmäisen kerran omalla Discordillasi.
2. Supabase → Table Editor → `profiles`. Etsi oma käyttäjäsi ja kopioi `id` (UUID).
3. SQL Editorissa aja:
   ```
   update public.profiles set role='admin', application_status='approved'
   where id='LIITÄ-OMA-UUID-TÄHÄN';
   ```
4. Kirjaudu ulos ja takaisin sisään. Nyt näet Hakemukset-välilehden ja voit hyväksyä muita käyttäjiä.

## F. Julkaise ilmaiseksi Cloudflare Pagesiin
Helpoin tapa:
1. Lataa projekti GitHubiin uutena yksityisenä repositoriona.
2. Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git.
3. Valitse GitHub-repo.
4. Build command: `npm run build`
5. Build output directory: `dist`
6. Lisää projektin asetuksiin ympäristömuuttujat:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
7. Deploy. Cloudflare antaa julkisen `*.pages.dev`-osoitteen.
8. Lisää tämä osoite Supabasen Authentication → URL Configuration -kohtaan Site URL- ja Redirect URLs -asetuksiin.

## Huomioitavaa ennen käyttöönottoa
- Palveluiden ilmaisversioihin liittyy käyttö-, tallennus- ja mahdollisia käyttämättömyysrajoituksia. Täysin rajatonta ilmaista hostingia/tietokantaa ei voi luvata.
- Tämän version hyväksytty työntekijä näkee kaikkien laskutukset. Työntekijä voi lisätä vain omia laskutuksiaan. Ylläpitäjä voi muokata ja poistaa laskutuksia.
- Ylläpitäjäksi nostaminen tehdään aluksi Supabasen hallintapaneelissa. Älä anna ylläpitäjän oikeuksia muille kuin luotetuille henkilöille.
- Tämä on ensimmäinen toimiva pohja. Testaa hyväksyntä, hylkäys ja laskutukset testikäyttäjillä ennen varsinaista käyttöä.
