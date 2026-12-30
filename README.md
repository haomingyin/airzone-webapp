# airzone-webapp

This is a web app for controlling an Airzone air conditioning system from a phone, without the Airzone app or an Apple developer account.

It is a single static HTML file with no backend of its own. It talks to the [Airzone Local API](https://developers.airzonecloud.com/docs/local-api/) straight from the browser and keeps its settings in the browser's local storage. English and Chinese, light and dark, built for iPhone screens.

## What it does

- **Rooms**: on or off, current temperature, humidity, target temperature, and whether the room is actively cooling or heating. Power switch and target temperature per room. Beside each target is the range it can be set within, which follows the AC mode (for example 18–30° in Cool and 15–30° in Heat).
- **User mode**: Stop, Comfort, Eco, Night, Away, Vacation (Airzone's `user_mode`). Stop turns the whole system off.
- **AC mode**: the modes the system offers, such as Auto, Cool, Heat, Dry. It is shared by all rooms of a system.
- **Fan speed**: Low, Medium, High, or whatever speeds the system offers (Airzone's `speed`, set through the zone that lists `speed_values`, normally the master zone). Hidden when the system offers no choice.
- **Sync heart**: an empty grey heart that fills with red until the next sync is due, every 10 seconds while the app is on screen (3 to 60 seconds, chosen in Settings). It beats once when the sync succeeds and starts again from empty. It stays grey while the AC can't be reached. Tap it to refresh every room at once: the heart pulses until the answer is in, the wait for the next sync starts over, and a failed refresh says why.
- **Feedback on every change**: the control you used shows a spinner beside its label while the change is on its way, then a green tick with a ring, or a red cross with a shake if it failed. A failed change goes back to the old value and says why.
- **Timers**: a 30, 60 or 90 minute timer per room (Airzone's sleep timer; the room turns itself off when it runs out), plus one control that sets it on every room that is on.
- **Profiles**: named AC server addresses, for example one for home Wi-Fi and one for remote access. The home page has a dropdown at the top right, under the settings button, to switch profile or add another.
- **Login (optional)**: a profile can require signing in with Auth0. The app then sends the access token to the AC server with every request, for a reverse proxy in front of the AC to check. See [Login with Auth0](#login-with-auth0).
- **Settings**: profiles, title, sync frequency, language, theme. Saved in the browser only.

## Files

| File | What it is |
| --- | --- |
| `index.html` | The whole app. |
| `manifest.webmanifest`, `icon-180.png`, `icon-512.png` | Home screen name and icon. |
| `relay.js` | Optional pass-through needed to *change* things (see below). Stores nothing. Needs Node.js 18 or newer, no packages. |

## What works where

Two browser rules decide this, not the app. Both were checked against an Airzone webserver with firmware 4.21 (Local API 1.80).

1. **Web pages can read the Airzone box directly but cannot change it.** Reads go by `GET`, which browsers allow. Changes go by `PUT`. A browser first asks the box for permission (a "preflight"), and the box answers that with an error, so the browser never sends the change.
2. **A page opened over `https://` cannot talk to an `http://` address.** The Airzone box only speaks `http://`. A `github.io` address is always `https://`.

| Page opened from | AC server address set to | Result |
| --- | --- | --- |
| `http://` (the relay, or any plain web host) | the Airzone box, `192.168.50.10:3000` | View only |
| `http://` | the relay, for example `192.168.50.7:8080` | Full control |
| `https://` (GitHub Pages on `github.io`) | any `http://` address | Blocked by the browser |
| `https://` | an `https://` address that passes requests to the relay | Full control |

When a change is blocked, the control shows the red cross and the app says "View only" instead of failing silently.

## Simplest setup with full control (home Wi-Fi)

On a computer that stays on at home:

```bash
node relay.js
```

It prints a link such as `http://192.168.50.7:8080/?server=192.168.50.7:8080`. Open it on the phone, then Share → **Add to Home Screen**. The relay serves the app and passes its requests to the Airzone box, so nothing else is needed.

Options:

| Option | What it does |
| --- | --- |
| `--airzone 192.168.50.10:3000` | Where the Airzone box is (this is the default). |
| `--port 8080` | Where the relay listens. |

## Hosting the page on GitHub Pages

The workflow in `.github/workflows/pages.yml` publishes the app on every push to `main` (it can also be run by hand from the Actions tab). It publishes only `index.html`, the manifest and the icons.

The bottom of the home page shows the version in use, for example `v1.0.1+build.20261223101500`. The number after `build.` is the time the workflow published that copy (UTC, year to second), so it changes with every publish. The version itself is `APP_VERSION` in `index.html`. A copy that the workflow did not publish, such as the one `relay.js` serves, shows `build.dev`.

One-time setup: in the repository's **Settings → Pages**, set **Source** to **GitHub Actions**. The site then appears at `https://<your-user>.github.io/airzone-webapp/`.

On that `https://` address the app loads, and `demo` works, but because of rule 2 above it cannot reach an `http://` AC server. To use it with a real system, pick one:

- Use a custom domain and turn off "Enforce HTTPS", so the page opens over `http://` and can reach the relay on your network.
- Keep `https://` and give the relay an `https://` address with a real certificate (a reverse proxy or tunnel in front of it), then use that as the AC server address.

Any reverse proxy can stand in for `relay.js` if it answers `OPTIONS` with a 2xx status plus `Access-Control-Allow-Origin` and `Access-Control-Allow-Methods: PUT`, and forwards `/api/v1/hvac` to the Airzone box.

## Settings

Open Settings with the button at the top right.

- **Profiles**: pick the one in use, add one, or delete any of them with the bin button on its row. Deleting the only profile starts over with the default one. Each has:
  - **Name**: shown in the dropdown. Empty shows as "Home".
  - **Host**: the Airzone box or the relay, for example `192.168.50.10`. The host `demo` shows fake rooms without touching any AC.
  - **Port** (optional): empty means 3000, or 443 when HTTPS is on.
  - **Use HTTPS**: for an address behind a certificate.
  - **System ID** and **Zone ID**: what the health check asks the AC for, both 1 unless changed. Every room of that system is shown whichever zone is set. Zone 0 means all zones.
  - **Require login**: off unless changed. When on, the profile also has an **Auth0 domain**, **Client ID**, **API audience** and **Scopes**, and shows who is signed in with a **Log in** or **Log out** button.
  - **Outdoor weather**: where the AC is. Search for an address, suburb or postcode, or press **Use my location**, to show the outdoor weather panel on the main page for the selected profile. The switch beside **Outdoor weather** turns it off: the panel is hidden and no weather is requested, and the location is kept for when it is switched on again. See [Outdoor weather](#outdoor-weather). This is saved as soon as you pick a place, without **Save profile**.

  A profile's fields are stored when you press **Save profile**, which can be pressed once a field has changed. The settings below it are saved as soon as you change them.
- **Title**: the name shown at the top and on the home screen. Empty shows as "Airzone".
- **Sync every**: how often the AC is read: 3, 5, 10, 30 or 60 seconds. Starts at 10.
- **Language**: English or 中文 (also at the bottom of the main page).
- **Theme**: auto, light or dark.

The starting profile points at `192.168.50.10:3000` (`DEFAULT_SERVER` in `index.html`).

### Sharing a profile with a link or QR code

Settings shows a link for the selected profile, with a **Copy** button and a **QR code** button. The QR code is generated in the page itself; nothing is sent anywhere. The link looks like this:

```
http://192.168.50.7:8080/?server=192.168.50.7:8080&name=Home
```

A System ID or Zone ID other than 1 is added as `&system=2` or `&zone=3`, and a profile with login adds its login settings (`&auth0=`, `&client=`, `&audience=`, `&scope=`), never a token. Opening it, or scanning the QR code, adds that profile on the phone and switches to it. If a profile with the same address already exists, it is selected instead. A link is applied once per distinct value, so a change made later in Settings is not undone when the same link or home screen icon is opened again.

### Outdoor weather

A profile with a weather location shows one row above the controls: the sky, the temperature now, what it feels like, and today's low and high. Tapping the row opens the next five hours and the time of the last update; tapping again closes it. A profile without a location shows no panel.

- The weather comes from [Open-Meteo](https://open-meteo.com/), which needs no key or account. These are the only things the app sends to third parties: the saved position goes to Open-Meteo, and the text typed into the search goes to OpenStreetMap. **Use my location** is rounded to about 10 km and only works on an `https://` page.
- One search box takes an address, a suburb or a postcode. It is looked up with OpenStreetMap's free search ([Nominatim](https://nominatim.org/)), in Australia first (`DEFAULT_COUNTRY` in `index.html`); **Search all countries** under the results repeats it worldwide. Only the suburb or town, its postcode and country, and its position rounded to about 1 km are saved from the match you pick, so a typed street address is never stored or put in the link.
- The weather is loaded separately from the AC, so a slow or failed answer never holds up the rooms. The last answer is kept in the browser and shown straight away the next time the app opens.
- It is asked for again every 30 minutes while the app is on screen, and not at all in the background. After a failure the old numbers stay, the update time says "refresh failed", and the app tries again after 5 minutes.
- The location belongs to the profile and should be where the AC is. It is part of the profile's share link, so every phone that adds the profile shows the same weather. A place with a postcode travels as `&country=AU&postcode=2000` (plus `&place=` for the suburb), and the phone that opens the link looks up where that is on its first weather request; a link written by hand needs only those two. Any other place travels as `&country=`, `&place=`, `&lat=`, `&lon=`.

### Where settings are kept

Everything is in the browser's local storage, with no expiry date, and nothing is stored on a server. That includes the tokens of a profile with login. Two limits come from browsers rather than the app:

- Storage belongs to the address the app was opened from, so the same app opened from a different address starts with fresh settings. On iPhone, an app added to the Home Screen also keeps its own storage, separate from Safari.
- Safari can clear a site's storage after seven days without a visit. Apps added to the Home Screen are not affected. A profile's link or QR code is the easy way to set it up again.

## Good to know

- Choosing a user mode makes the Airzone re-apply that mode's preset temperatures, which can overwrite a room's target.
- Each sync sends three reads: the health check (`GET /api/v1/hvac?systemid=1&zoneid=1`, using the profile's System ID and Zone ID), then all rooms of that system (`zoneid=0`), then the system itself (`systemid=1` alone) for the user mode. With Zone ID 0 the health check and the rooms read are the same request, so it is sent once.
- On a system with double setpoints (`double_sp` is 1) each room has a cooling target (`coolsetpoint`) and a heating target (`heatsetpoint`). The app shows and changes the one that goes with the AC mode, and both in Auto. It does not use `setpoint` there: on the system this was tested on, `setpoint` read as a different value in two of the three rooms, and writing it changed the heating target while the mode was Cool. Systems without double setpoints use `setpoint`.
- Nothing is read while the app is in the background (another tab or app, or the phone locked), including the read-back after a change. A change you made is still sent. The app reads again as soon as it is back on screen.
- After a change the Airzone takes about 4 seconds to report the new value, so the app keeps showing what you set for 6 seconds before reading it back.
- The Airzone has no system-wide timer, so the all-rooms control sets the timer on each room that is on. It shows a value only when those rooms agree.
- The app has been exercised in a desktop browser at iPhone sizes against a real system, including target temperature, AC mode, fan speed and timer changes through the relay. Turning rooms on and switching user mode were tested only against the built-in `demo` rooms.

## Remote access

Without login, the app and the relay let anyone in. If you forward the relay (or the Airzone box) to the internet as it is, anyone who finds the address can read and, through the relay, control the AC. Either stay inside your network with a VPN, or put a reverse proxy in front that checks a login, as below.

## Login with Auth0

A profile with **Require login** on signs in with Auth0 before it talks to its AC server. The app itself only obtains the token and sends it. The checking is done by your own reverse proxy in front of the Airzone box or the relay, so the proxy is what protects the AC.

How it works:

1. Pressing **Log in** sends the browser to `https://<domain>/authorize` (authorization code flow with PKCE, no client secret).
2. Auth0 comes back to the app's own address with a one-time code, which the app exchanges at `https://<domain>/oauth/token` for an access token and a refresh token.
3. Every request to the AC server carries `Authorization: Bearer <access token>`. The app renews the token with the refresh token shortly before it expires, and once more if the AC server answers `401`.
4. If the renewal is refused (the refresh token expired or was already used) or there is no refresh token, the app goes to Auth0 and straight back once, without showing a screen (`prompt=none`). While Auth0's own session is still alive that signs you in again with no click; otherwise the **Log in** button appears. A busy or failing Auth0 (429 or 5xx) does not end the login: the app keeps its tokens and tries again.
4. **Log out** forgets the tokens and ends the Auth0 session.

A profile with login carries a badge, **Signed in** or **Not signed in**, on its row in Settings and under the profile dropdown on the home page. When it is signed in, the home page also shows who is signed in and a **Log out** button, which asks before logging out.

Tokens are kept in the browser's local storage, per profile. Profiles without login work as before and send no token. Login needs the app to be opened from an `https://` address (or `localhost`), because browsers only offer the hashing PKCE needs there.

### Auth0 setup

In the Auth0 application (type **Single Page Application**):

| Setting | Value |
| --- | --- |
| Allowed Callback URLs | The app's address exactly as opened, for example `https://airzone.example.com/` |
| Allowed Logout URLs | The same address |
| Allowed Web Origins and Allowed Origins (CORS) | The app's origin, for example `https://airzone.example.com` |
| Refresh Token Rotation | On |
| Rotation Overlap Period | A few seconds (optional). Lets a renewal be retried when its answer was lost on a bad connection, instead of ending the login |
| Advanced Settings → Grant Types | Authorization Code and Refresh Token |

In the Auth0 API whose identifier is the profile's **API audience**: define the scopes the proxy asks for, and turn on **Allow Offline Access**. Without refresh tokens the login only lasts as long as one access token; the app then signs in again by going to Auth0 and back, which shows as a short reload each time, and asks to log in once Auth0's session has ended. With them, the login lasts as long as Auth0's refresh token lifetime (30 days unless changed), after which the app asks to log in again.

The app always requests `openid email offline_access` plus the profile's **Scopes**. The email is only shown in Settings.

### What the reverse proxy has to do

- Check the token on every `GET` and `PUT` to `/api/v1/hvac`: signature against `https://<domain>/.well-known/jwks.json`, `iss` equal to `https://<domain>/`, `aud` containing the API audience, not expired, and the scopes it requires in the `scope` claim.
- Answer `401` for a missing, invalid or expired token, and `403` for a valid token without the needed scope. The app shows a different message for each.
- Answer `OPTIONS` (the browser's preflight) **without** asking for a token, with a 2xx status and `Access-Control-Allow-Origin`, `Access-Control-Allow-Methods: GET, PUT` and `Access-Control-Allow-Headers: Authorization, Content-Type`. The `Authorization` header makes the browser send a preflight before every request, reads included, and a preflight never carries the token.
- Send `Access-Control-Allow-Origin` on every answer, `401` and `403` included. Without it the browser hides the answer and the app can only say the server can't be reached.

The login was exercised in a desktop browser against a stand-in for Auth0 (sign-in, renewal, a refused token, sign-out). It has not been run against a real Auth0 tenant or on an iPhone.

## License

Apache License 2.0. See [LICENSE](LICENSE).

The icon is the Airzone Cloud app logo. Airzone and its logo are trademarks of their owner and are not covered by this license. This project is not affiliated with or endorsed by Airzone.
