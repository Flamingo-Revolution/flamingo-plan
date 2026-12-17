export default {
  fetch(request, env) {
    const url = new URL(request.url);
    // Cloudflare posts Preview URLs at the hostname root.
    if (url.pathname === '/') {
      url.pathname = '/flamingo-plan/';
      return Response.redirect(url, 302);
    }

    return env.ASSETS.fetch(request);
  },
};
