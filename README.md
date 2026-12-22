# airzone-webapp

**Climate** is a web app for controlling an Airzone air conditioning system from a phone, without the Airzone app or an Apple developer account.

It is a single static HTML file with no backend of its own. It talks to the [Airzone Local API](https://developers.airzonecloud.com/docs/local-api/) straight from the browser and keeps its settings in the browser's local storage. English and Chinese, light and dark, built for iPhone screens.

## What it does

- **Rooms**: on or off, current temperature, humidity, target temperature, and whether the room is actively cooling or heating. Power switch and target temperature per room.
- **User mode**: Stop, Comfort, Eco, Night, Away, Vacation (Airzone's `user_mode`). Stop turns the whole system off.
- **AC mode**: the modes the system offers, such as Auto, Cool, Heat, Dry. It is shared by all rooms of a system.
- **Sync heart**: an empty grey heart that fills with red until the next sync is due, every 3 seconds while the app is on screen. It beats once when the sync succeeds and starts again from empty. It stays grey while the AC can't be reached. Tap it to sync now.
- **Settings**: title, AC server address, language, theme. Saved in the browser only.

## Files

| File | What it is |
| --- | --- |
| `index.html` | The whole app. |
| `manifest.webmanifest`, `icon-180.png`, `icon-512.png` | Home screen name and icon. |
| `relay.js` | Optional pass-through needed to *change* things (see below). Stores nothing. Needs Node.js 18 or newer, no packages. |

## What works where

Two browser rules decide this, not the app. Both were checked against an Airzone webserver with firmware 4.21 (Local API 1.80).

1. **Web pages can read the Airzone box directly but cannot change it.** Changes go by `PUT`. A browser first asks the box for permission (a "preflight"), and the box answers that with an error, so the browser never sends the change.
2. **A page opened over `https://` cannot talk to an `http://` address.** The Airzone box only speaks `http://`. A `github.io` address is always `https://`.

| Page opened from | AC server address set to | Result |
| --- | --- | --- |
| `http://` (the relay, or any plain web host) | the Airzone box, `192.168.50.10:3000` | View only |
| `http://` | the relay, for example `192.168.50.7:8080` | Full control |
| `https://` (GitHub Pages on `github.io`) | any `http://` address | Blocked by the browser |
| `https://` | an `https://` address that passes requests to the relay | Full control |

When a change is blocked, the app says "View only" instead of failing silently.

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

One-time setup: in the repository's **Settings → Pages**, set **Source** to **GitHub Actions**. The site then appears at `https://<your-user>.github.io/airzone-webapp/`.

On that `https://` address the app loads, and `demo` works, but because of rule 2 above it cannot reach an `http://` AC server. To use it with a real system, pick one:

- Use a custom domain and turn off "Enforce HTTPS", so the page opens over `http://` and can reach the relay on your network.
- Keep `https://` and give the relay an `https://` address with a real certificate (a reverse proxy or tunnel in front of it), then use that as the AC server address.

Any reverse proxy can stand in for `relay.js` if it answers `OPTIONS` with a 2xx status plus `Access-Control-Allow-Origin` and `Access-Control-Allow-Methods: PUT`, and forwards `/api/v1/hvac` to the Airzone box.

## Settings

Open Settings with the button at the top right.

- **Title**: the name shown at the top and on the home screen.
- **AC server address**: host and port of the Airzone box or the relay. Default `192.168.50.10:3000` (`DEFAULT_SERVER` in `index.html`). Port 3000 is assumed if left out. `demo` shows fake rooms without touching any AC.
- **Language**: English or 中文 (also at the bottom of the main page).
- **Theme**: auto, light or dark.

### Setting the address with a link or QR code

Add `?server=` to the app's address:

```
http://192.168.50.7:8080/?server=192.168.50.7:8080
```

Opening the link saves that address on the phone. Settings shows the link for the current address, ready to copy into a QR code generator. A link is applied once per distinct value, so changing the address later in Settings is not undone when the same link or home screen icon is opened again.

## Good to know

- Choosing a user mode makes the Airzone re-apply that mode's preset temperatures, which can overwrite a room's target.
- After a change the Airzone takes about 4 seconds to report the new value, so the app keeps showing what you set for 6 seconds before reading it back.
- The app has been exercised in a desktop browser at iPhone sizes against a real system. Turning rooms on, switching user mode and switching AC mode were tested only against the built-in `demo` rooms.

## Remote access

The app and the relay have no login. If you forward the relay (or the Airzone box) to the internet, anyone who finds the address can read and, through the relay, control the AC. A VPN into your home network avoids that.

## License

Apache License 2.0. See [LICENSE](LICENSE).
