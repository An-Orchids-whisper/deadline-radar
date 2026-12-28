import base64, json, os, subprocess, sys, urllib.request

REPO = sys.argv[1]           # owner/name
MESSAGE = sys.argv[2]
BRANCH = sys.argv[3] if len(sys.argv) > 3 else "main"
TOKEN = open('/tmp/ghtok.txt').read().strip()
API = "https://api.github.com"

def call(method, path, payload=None):
    data = json.dumps(payload).encode() if payload is not None else None
    req = urllib.request.Request(API + path, data=data, method=method)
    req.add_header("Authorization", f"Bearer {TOKEN}")
    req.add_header("Accept", "application/vnd.github+json")
    req.add_header("X-GitHub-Api-Version", "2022-11-28")
    if data:
        req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            body = r.read().decode()
            return json.loads(body) if body else {}
    except urllib.error.HTTPError as e:
        print("HTTP", e.code, e.read().decode()[:300])
        raise

files = subprocess.run(["git", "ls-files"], capture_output=True, text=True, check=True).stdout.split()
print("files:", len(files))
tree_entries = []
for path in files:
    with open(path, "rb") as f:
        content = f.read()
    blob = call("POST", f"/repos/{REPO}/git/blobs", {
        "content": base64.b64encode(content).decode(),
        "encoding": "base64",
    })
    mode = "100755" if os.access(path, os.X_OK) and path.endswith(".sh") else "100644"
    tree_entries.append({"path": path, "mode": mode, "type": "blob", "sha": blob["sha"]})

tree = call("POST", f"/repos/{REPO}/git/trees", {"tree": tree_entries})
commit = call("POST", f"/repos/{REPO}/git/commits", {"message": MESSAGE, "tree": tree["sha"], "parents": []})
call("POST", f"/repos/{REPO}/git/refs", {"ref": f"refs/heads/{BRANCH}", "sha": commit["sha"]})
print("commit", commit["sha"][:10], "->", f"https://github.com/{REPO}/tree/{BRANCH}")
