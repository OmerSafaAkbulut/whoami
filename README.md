# whoami

A CV site with two faces and one source of truth. All content lives in [`cv.yaml`](cv.yaml); the site, the PDF and the hidden terminal are generated from it in the browser.

- **Blue team mode:** light, laid out like a packet capture. Every job, project, course and award is one row in an activity log you can filter and expand.
- **Red team mode:** the same content as an amber CRT terminal.
- **PDF:** a separate one-column print layout with standard headings, real text and no icons or tables, so applicant tracking systems can read it.

No framework, no build step, no tracking. Plain HTML, CSS and ES modules, served by GitHub Pages.

## Use it for your own CV

1. Fork this repository, or use it as a template.
2. Replace `cv.yaml` with your own. [`cv.template.yaml`](cv.template.yaml) shows every field.
3. In your fork, open **Settings → Pages**, pick **Deploy from a branch**, then `main` and `/ (root)`.
4. Put your own name, description, address and profile links in the `<head>` and `<noscript>` of `index.html`, so search engines and link previews show you.

You can also try your file without forking: open the site, choose **Use your file** at the bottom, and pick a YAML or JSON file. It is parsed in your browser and never uploaded.

### The data file

The format is [JSON Resume](https://jsonresume.org/schema) written as YAML, with three extra lists: `training`, for courses and platforms that are not certificates, `exams`, for test scores, and `learning`, for what you are working on right now. Dates are `YYYY`, `YYYY-MM` or `YYYY-MM-DD`; leave `endDate` out for something ongoing. Projects keep the order you write them in when the Projects filter is on and in the PDF, so put the strongest first.

### Phone number and address

These never go in the repository. When you press **PDF**, a dialog asks for them and prints them into that PDF only. Tick **Remember on this device** to keep them in your browser's local storage; **Forget saved details** removes them.

In the print window pick **Save as PDF**. If the browser adds a date or address at the top of the page, turn off **Headers and footers**.

## Run it locally

The site loads `cv.yaml` with `fetch`, so it needs a server rather than a `file://` URL:

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000.

## How it is built

```
index.html            page shell, dialogs, Content Security Policy
cv.yaml               your data
assets/js/cv.js       parsing and normalising the data
assets/js/render.js   the screen layout
assets/js/print.js    the PDF layout and the private details dialog
assets/js/mode.js     switching between blue and red
assets/js/palette.js  the terminal behind Ctrl+K
assets/css/           site.css (layout, blue), red.css, print.css, fonts.css
```

Security notes:

- A strict Content Security Policy allows scripts, styles and fonts from this origin only. There are no inline scripts or styles.
- Content is rendered with `textContent`, never `innerHTML`. Links are limited to `http`, `https` and `mailto`, so an uploaded file cannot inject markup or scripts.
- Nothing is sent anywhere. The only network request is for `cv.yaml` itself.
- `.well-known/security.txt` only takes effect when the site is served from the root of a domain (a user site or a custom domain).

Motion respects `prefers-reduced-motion`, the log is a list of native `<details>` elements, and the theme follows your system's light or dark setting until you pick one.

## Credits

- Fonts: [Red Hat Text and Red Hat Mono](https://github.com/RedHatOfficial/RedHatFont) and [VT323](https://github.com/phoikoi/VT323), under the SIL Open Font License 1.1. The license texts are in [`assets/fonts`](assets/fonts).
- YAML parsing: [js-yaml](https://github.com/nodeca/js-yaml) 4.1.0, MIT.

The code is under the [MIT License](LICENSE). The content of `cv.yaml` is personal and not covered by it.
