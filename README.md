# surf-lamma
Simple webapp that combines two different weather forcast provided from LaMMA consortium (http://www.lamma.rete.toscana.it/mare/modelli/vento-mare-hr.php?area=B), namely 10mt wind and wave height for the northern Tyrrhenian Sea sector (Savona, Genoa, Livorno, Rosignano).

Have a nice ride! Aloha!

After a change in `js/` or `css/`, run `python3 version.py` before committing: it updates the versions in the pages, so that browsers do not keep using old files.

The alerts on the maps are prepared every hour by a [GitHub Action](.github/workflows/alerts.yml), with `node tools/alerts.js out`, and go to the `data` branch. If they are missing or more than 3 hours old, the page works them out by itself.
