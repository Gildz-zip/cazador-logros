# De los iPhone simulados disponibles, el Pro con el iOS más nuevo.
import json, sys
d = json.load(sys.stdin)['devices']
version = lambda k: [int(x) for x in k.rsplit('iOS-', 1)[1].split('-')]
l = sorted((version(k), x['name'].endswith('Pro'), x['name'], x['udid']) for k, s in d.items() if 'iOS-' in k for x in s if x['name'].startswith('iPhone'))
print(l[-1][3]); print(l[-1], file=sys.stderr)
