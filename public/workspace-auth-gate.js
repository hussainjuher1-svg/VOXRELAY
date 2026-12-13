(function () {
  var sameOriginFrame = false;

  function showAuthError() {
    function renderError() {
      var message = document.createElement('main');
      message.setAttribute('role', 'alert');
      message.innerHTML =
        '<h1>Unable to verify sign-in</h1>' +
        '<p>Please try again, or continue to the sign-in page.</p>' +
        '<a href="/login">Go to sign in</a>';
      document.body.replaceChildren(message);
      document.documentElement.style.visibility = '';
    }

    if (document.body) renderError();
    else document.addEventListener('DOMContentLoaded', renderError, { once: true });
  }

  try {
    var parentPath = window.parent.location.pathname;
    sameOriginFrame =
      window.parent !== window &&
      window.parent.location.origin === window.location.origin &&
      (parentPath === '/app' || parentPath.startsWith('/app/'));
  } catch {}

  document.documentElement.style.visibility = 'hidden';
  fetch('/api/auth', { credentials: 'include', cache: 'no-store' })
    .then(function (response) {
      if (!response.ok) {
        showAuthError();
        return null;
      }
      return response.json();
    })
    .then(function (session) {
      if (!session) return;
      if (typeof session.authenticated !== 'boolean') {
        showAuthError();
        return;
      }
      if (!session.authenticated) {
        window.location.replace('/login?returnTo=%2Fapp');
        return;
      }
      if (!sameOriginFrame) {
        window.location.replace('/app');
        return;
      }
      document.documentElement.style.visibility = '';
    })
    .catch(showAuthError);
})();
