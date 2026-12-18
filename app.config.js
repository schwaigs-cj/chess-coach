// Extends app.json. WEB_BASE_URL lets the web build live under a subpath,
// e.g. "/chess-coach" for https://<user>.github.io/chess-coach/.
// Leave it unset for local dev or a host that serves the app at the root.
module.exports = ({ config }) => ({
  ...config,
  experiments: {
    ...config.experiments,
    baseUrl: process.env.WEB_BASE_URL ?? '',
  },
});
