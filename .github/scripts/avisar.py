import json, os, re, subprocess, sys, time, urllib.request, urllib.error

RX = re.compile(r'<script id="data" type="application/json">(.*?)</script>', re.S)


def leer(rev):
    try:
        t = subprocess.check_output(["git", "show", rev + ":index.html"], text=True, encoding="utf-8")
    except subprocess.CalledProcessError:
        return None
    m = RX.search(t)
    return json.loads(m.group(1)) if m else None


nuevo, viejo = leer("HEAD"), leer("HEAD~1")
if not nuevo or viejo is None:
    print("No hay con qué comparar. Fin.")
    sys.exit(0)

app_id = (nuevo.get("cfg") or {}).get("os") or os.environ.get("ONESIGNAL_APP_ID", "")
clave = os.environ.get("ONESIGNAL_REST_API_KEY", "")
if not app_id or not clave:
    print("Falta el App ID (botón Avisos de la página) o el secreto ONESIGNAL_REST_API_KEY. Fin.")
    sys.exit(0)

ids_viejos = {i["id"] for i in viejo.get("items", [])}
frescos = [i for i in nuevo.get("items", []) if i.get("ok") and i["id"] not in ids_viejos]
if not frescos:
    print("No hay productos nuevos. Fin.")
    sys.exit(0)

dueno, repo = os.environ["GITHUB_REPOSITORY"].split("/")
sitio = os.environ.get("SITE_URL") or ("https://%s.github.io/" % dueno + ("" if repo.lower() == (dueno + ".github.io").lower() else repo + "/"))
if not sitio.endswith("/"):
    sitio += "/"


def esta_vivo(url):
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "avisos"}), timeout=15) as r:
            return r.status == 200
    except Exception:
        return False


# Espera a que GitHub Pages publique la foto (hasta ~5 minutos) para que el aviso salga completo
f0 = frescos[0]
if f0.get("img"):
    for _ in range(30):
        if esta_vivo(sitio + f0["img"]):
            break
        time.sleep(10)


def enviar(titulo, texto, url, imagen):
    cuerpo = {
        "app_id": app_id,
        "target_channel": "push",
        "included_segments": ["Subscribed Users"],
        "headings": {"en": titulo, "es": titulo},
        "contents": {"en": texto, "es": texto},
        "web_url": url,
        "chrome_web_icon": sitio + "icons/icon-192.png",
    }
    if imagen:
        cuerpo["chrome_web_image"] = imagen
    req = urllib.request.Request(
        "https://api.onesignal.com/notifications?c=push",
        data=json.dumps(cuerpo).encode("utf-8"),
        headers={"Content-Type": "application/json; charset=utf-8", "Authorization": "Key " + clave},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            print("Aviso enviado:", titulo, "|", texto, "|", r.status)
    except urllib.error.HTTPError as e:
        print("OneSignal rechazó el aviso:", e.code, e.read().decode("utf-8", "ignore"))
        sys.exit(1)


for p in frescos[:3]:
    precio = (" · $%.2f" % float(p["price"])) if float(p.get("price") or 0) > 0 else ""
    enviar("✨ ¡Nuevo en Elian Art’s!", "%s%s 🌹" % (p["name"], precio), sitio + "#" + p["id"], (sitio + p["img"]) if p.get("img") else None)
if len(frescos) > 3:
    enviar("✨ ¡Novedades en Elian Art’s!", "Y %d productos más ya están disponibles 🌹" % (len(frescos) - 3), sitio, None)
