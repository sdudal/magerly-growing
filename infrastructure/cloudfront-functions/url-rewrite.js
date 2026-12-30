function handler(event) {
  var request = event.request;
  var uri = request.uri;
  var host = request.headers.host ? request.headers.host.value : '';

  // www.magerly.com -> magerly.com, keeping the path and query
  if (host.startsWith('www.')) {
    var query = [];
    for (var key in request.querystring) {
      var item = request.querystring[key];
      (item.multiValue || [item]).forEach(function (v) {
        query.push(v.value === '' ? key : key + '=' + v.value);
      });
    }
    return {
      statusCode: 301,
      statusDescription: 'Moved Permanently',
      headers: {
        location: { value: 'https://' + host.slice(4) + uri + (query.length ? '?' + query.join('&') : '') }
      }
    };
  }

  if (uri.endsWith('/')) {
    request.uri += 'index.html';
  } else if (!uri.includes('.')) {
    request.uri += '/index.html';
  }

  return request;
}
