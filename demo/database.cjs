const uri = 'mongodb://127.0.0.1:27027/kustomize_studio_demo?replicaSet=kustomizeDemo&directConnection=true';
const legacy = uri.replace('/kustomize_studio_demo?', '/kustomize_demo?');
function demoURI(config) {
  if (![uri, legacy].includes(config.uri))
    throw new Error('The demo requires its own local database on port 27027.');
  return uri;
}
module.exports = { uri, demoURI };
