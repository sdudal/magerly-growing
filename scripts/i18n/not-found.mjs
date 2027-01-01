// The server has one "not found" page for all addresses. It shows English and Russian, as written in
// src/404.html; under /de/, /ja/ and so on a few lines of script show that language instead.
import { join } from 'path';
import { catalogs, languagesOf, read } from './catalog.mjs';

export function fillNotFound(html) {
  const texts = JSON.parse(read(join(catalogs, 'not-found.json')));
  const sections = languagesOf('index')
    .filter(({ code }) => texts[code])
    .map(({ code, tag }) => {
      const [title, text, button] = texts[code];
      return `<section lang="${tag}" data-folder="${code}" hidden>\n<h1>${title}</h1>\n<p>${text}</p>\n<a href="/${code}/">${button}</a>\n</section>`;
    });
  const script = `<script>
    (function (own) {
      if (!own) return;
      document.querySelectorAll('section').forEach(function (section) { section.hidden = section !== own; });
      document.documentElement.lang = own.lang;
      document.title = own.querySelector('h1').textContent + ' - Magerly';
    })(document.querySelector('[data-folder="' + location.pathname.split('/')[1].replace(/\\W/g, '') + '"]'));
  </script>`;
  return html.replace(/\r\n/g, '\n').replace('\n  </main>', () => `\n${sections.join('\n')}\n  </main>\n  ${script}`);
}
