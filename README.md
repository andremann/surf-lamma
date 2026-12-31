# Surf LaMMA

Wind and wave forecasts, webcams and wind stations for the surf spots of the Tuscan coast, from Marina di Pisa down to the Maremma.

**[Open Surf LaMMA](https://andremann.github.io/surf-lamma/)**

[![Surf LaMMA](preview.png)](https://andremann.github.io/surf-lamma/)

## What you can do

- **Pick a spot on the map** to see its webcams, wind stations and forecasts, with a link to its wind map on Windy.
- **Compare the forecasts** of several weather models hour by hour, or read them blended in one "Mix". Boxes mark the good hours for surfing, and for windsurfing and wingfoiling.
- **See what is coming up**: the good hours of the next 7 days, each with an estimate of how far the forecasts agree.
- **Watch the wind move** over the map, hour by hour.
- **Look at the LaMMA maps** of wind and waves for your spot, or side by side in the [classic view](https://andremann.github.io/surf-lamma/classic.html).

Forecasts can be wrong: check the webcams and the sea before you go in.

## Where the data come from

| Source | Used for |
| --- | --- |
| [LaMMA](https://www.lamma.toscana.it) | Maps of wind and wave height |
| [Open-Meteo](https://open-meteo.com) | Compare table, "Coming up" and the wind on the map |
| [Windguru](https://www.windguru.cz) | Forecast widgets of some spots |
| [Windy](https://www.windy.com) | Linked wind maps |
| [LibreWXR](https://librewxr.net) | Rain on the map and its next hour, from the radars of [Protezione Civile](https://radar.protezionecivile.it) (CC BY-SA 4.0), [OPERA](https://www.eumetnet.eu) (CC BY 4.0) and [others](https://github.com/JoshuaKimsey/LibreWXR#data-sources) |
| [RainViewer](https://www.rainviewer.com) | Rain on the map when LibreWXR does not answer |
| [EUMETSAT](https://view.eumetsat.int) | Lightning on the map |
| [OpenStreetMap](https://www.openstreetmap.org) | Base map |

The models in the Compare table:

| Wind | Grid | Waves | Grid |
| --- | --- | --- | --- |
| AROME-HD | 1.5 km | MFWAM | 8 km |
| ICON-2I | 2 km | GFS-Wave | 16 km |
| ICON-EU | 7 km | EWAM, then GWAM | 5 km, then 25 km |
| ECMWF | 9 km | ECMWF WAM | 9 km |

Webcams and wind stations belong to their owners: the site only links to them.

## Contributing

Is a webcam, a station or a spot missing, or a link broken? [Open an issue](https://github.com/andremann/surf-lamma/issues) or send a pull request.

- **Webcams and stations** are in [`js/links.js`](js/links.js).
- **Spots** are in [`js/spots.js`](js/spots.js). Leave `widgets` empty: Windguru allows 20 forecasts for the whole site, and nearly all are taken. The spot still gets the Compare table.
- **Surf alerts** are only for the spots listed in `surf`, at the end of [`js/links.js`](js/links.js).

The comments at the top of the first two files explain every field.

### Run it on your computer

It is a static site, with Vue, Leaflet and Bootstrap from a CDN: there is nothing to install or build.

```sh
git clone https://github.com/andremann/surf-lamma.git
cd surf-lamma
python3 -m http.server
```

Then open <http://localhost:8000>.

### Before you commit

After a change in `js/` or `css/`, run:

```sh
python3 version.py
```

It updates the versions of the files in the pages, so that browsers do not keep using old ones.

### How the alerts are prepared

A [GitHub Action](.github/workflows/alerts.yml) runs [`tools/alerts.js`](tools/alerts.js) and puts the result in the `data` branch, so that the page does not have to work it out. [cron-job.org](https://cron-job.org/) starts it every hour, because GitHub skips many scheduled runs. As a backup, GitHub's own schedule tries four times a day, and stops at once if the alerts are less than 50 minutes old.

If the alerts are missing, more than 3 hours old or made with other rules, the page works them out by itself. To try the script (it needs Node.js):

```sh
node tools/alerts.js out
```

---

Have a nice ride! Aloha! 🤙
