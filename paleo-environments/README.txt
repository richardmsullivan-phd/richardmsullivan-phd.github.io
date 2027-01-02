PALEO ENVIRONMENTS — EDITABLE OFFLINE MOCK-UP

WHAT'S IN THE FOLDER
  paleo-environments-preview.html  <- Edit page text here in VS Code.
  styles.css                       <- Design, colors, spacing and slider styling.
  slider.js                        <- Small script that moves the before/after slider.
  assets/paleo_slider_paleo.svg    <- The underlying (past) landscape.
  assets/paleo_slider_modern.svg   <- The overlaid (modern) landscape.

HOW TO OPEN
  1. Extract the ZIP, keeping all files in the same folder structure.
  2. In VS Code: File > Open Folder > select paleo_environments_editable.
  3. Open paleo-environments-preview.html for editing.
  4. Open that same .html file in a web browser to see the page.
     Refresh the browser after saving changes in VS Code.

WHERE TO CHANGE WORDS
  Find the <!-- EDIT THE HERO TEXT BELOW --> comment near the top for the lede.
  Find <!-- SECTION 1 -->, <!-- SECTION 2 --> and <!-- SECTION 3 --> for the body text.
  Text appears between tags, for example:
     <p>YOUR TEXT HERE</p>
  Headings look like:
     <h2 class="ruled">YOUR HEADING HERE</h2>
  Keep the <p>, </p>, <h2> and </h2> tags in place while rewriting.

HOW TO CHANGE THE TWO SLIDER IMAGES
  Export your SVG revisions with the same size and registration for both versions.
  Replace the corresponding files in assets/, keeping the same filenames.
  Refresh the browser (Ctrl+F5 if it seems cached). No HTML editing required.

HOW TO INSERT A PHOTO FURTHER DOWN THE PAGE
  Place e.g. basin_core.jpg in assets/. In Section 2, replace the entire
  <div class="slot"> ... </div> placeholder with:
     <img src="assets/basin_core.jpg" alt="Description of the photo">
  Update the adjacent <figcaption> text as well.

OTHER NOTES
  - This is fully local; it does not publish or change your GitHub website.
  - Two updated SVGs you uploaded were used, rather than the older images
    embedded as Base64 data inside the original HTML mock-up.
  - The starter prose was adapted from our discussion; it is not final copy.
  - Do not rename or move styles.css, slider.js, or assets/ unless you also
    update their paths in the HTML file.
  - Your original 150 KB HTML mock-up has not been modified.
