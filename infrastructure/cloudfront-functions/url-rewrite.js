// Runs for every request to a page. The same text is in templates/static-website.yaml (npm test compares them).

// Folders of the site's languages; English is at the root
var LANGUAGES = ['en', 'de', 'es', 'fr', 'pl', 'pt', 'tr', 'ru', 'uk', 'ja', 'ko'];
// Search engines, link previews and monitors always get the page they asked for
var CRAWLERS = /bot|crawl|spider|slurp|google-|googleother|mediapartners|facebookexternalhit|meta-external|preview|lighthouse|headless/i;

function header(request, name) {
  return request.headers[name] ? request.headers[name].value : '';
}

function queryText(request) {
  var query = [];
  for (var key in request.querystring) {
    var item = request.querystring[key];
    (item.multiValue || [item]).forEach(function (v) {
      query.push(v.value === '' ? key : key + '=' + v.value);
    });
  }
  return query.length ? '?' + query.join('&') : '';
}

// "de-AT,de;q=0.9,en;q=0.8" -> "de": the language the visitor likes best among those the site has
function acceptedLanguage(accept) {
  var best = 'en';
  var bestWeight = 0;
  accept.split(',').forEach(function (part) {
    var pieces = part.trim().toLowerCase().split(';');
    var code = pieces[0].trim().split('-')[0];
    var weight = 1;
    pieces.slice(1).forEach(function (piece) {
      if (piece.trim().startsWith('q=')) weight = Number(piece.trim().slice(2)) || 0;
    });
    if (weight > bestWeight && LANGUAGES.indexOf(code) !== -1) {
      best = code;
      bestWeight = weight;
    }
  });
  return best;
}

// Only for "/". First the language chosen in the menu, then the language of the browser.
// Links on the site itself and crawlers stay on the English page.
function homeLanguage(request, host) {
  var cookie = request.cookies && request.cookies.magerly_lang;
  if (cookie && LANGUAGES.indexOf(cookie.value) !== -1) return cookie.value;

  var agent = header(request, 'user-agent');
  if (!agent.startsWith('Mozilla/') || CRAWLERS.test(agent)) return 'en';
  if (header(request, 'referer').startsWith('https://' + host + '/')) return 'en';
  return acceptedLanguage(header(request, 'accept-language'));
}

function handler(event) {
  var request = event.request;
  var uri = request.uri;
  var host = header(request, 'host');

  // www.magerly.com -> magerly.com, keeping the path and query
  if (host.startsWith('www.')) {
    return {
      statusCode: 301,
      statusDescription: 'Moved Permanently',
      headers: {
        location: { value: 'https://' + host.slice(4) + uri + queryText(request) }
      }
    };
  }

  if (uri === '/' && (request.method === 'GET' || request.method === 'HEAD')) {
    var language = homeLanguage(request, host);
    if (language !== 'en') {
      return {
        statusCode: 302,
        statusDescription: 'Found',
        headers: {
          location: { value: '/' + language + '/' + queryText(request) },
          // Another visitor, or the same one after a new choice, may need another answer
          'cache-control': { value: 'private, no-store' },
          vary: { value: 'Accept-Language, Cookie' }
        }
      };
    }
  }

  if (uri.endsWith('/')) {
    request.uri += 'index.html';
  } else if (!uri.includes('.')) {
    request.uri += '/index.html';
  }

  return request;
}
