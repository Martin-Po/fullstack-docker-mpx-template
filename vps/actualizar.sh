#!/usr/bin/env bash
# actualizar.sh: actualiza la app en el VPS cuando su rama (RAMA en .env, por defecto deploy)
# tiene un commit nuevo. Es la misma lógica que usa la Pi, para una sola app. Lo corre cron cada
# 2 minutos (ver "Llevar la app a un VPS" en el README), y también se puede correr a mano.
#
#   1. Si la rama no tiene un commit nuevo, no hace nada.
#   2. Baja el código y arma la imagen. Si el build falla, la app sigue con la versión anterior.
#   3. Reemplaza el contenedor y espera a que responda. Si se reinicia solo 3 veces o en 3
#      minutos no responde, vuelve a la versión anterior.
# Un commit que falló no se reintenta: espera al próximo push. Solo escribe algo cuando hay una
# versión nueva o un error.

# Sin -e: cada error se maneja para dejar la app andando
set -uo pipefail

VPS="$(cd "$(dirname "$0")" && pwd)"
cd "$VPS" || exit 1

nombre="$(sed -n 's/^APP_NAME=//p' .env | tr -d '\r')"
rama="$(sed -n 's/^RAMA=//p' .env | tr -d '\r')"
rama="${rama:-deploy}"
[ -n "$nombre" ] || { echo "Falta APP_NAME en $VPS/.env"; exit 1; }
imagen="$nombre"
# Dentro de .git, para que git nunca lo vea ni lo borre
marca_fallido="$(git rev-parse --absolute-git-dir)/commit-fallido"

# Que no corran dos a la vez: si un build tarda más de 2 minutos, la corrida siguiente sale
exec 9>"/tmp/actualizar-$nombre.lock"
flock -n 9 || exit 0

# Espera a que el contenedor de la app quede sano (el healthcheck del Dockerfile)
esperar_sana() {
  local id estado reinicios
  for _ in $(seq 36); do
    id="$(docker compose ps -q app)"
    estado="$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{end}}' "$id" 2>/dev/null)"
    [ "$estado" = "healthy" ] && return 0
    reinicios="$(docker inspect -f '{{.RestartCount}}' "$id" 2>/dev/null)"
    [ "${reinicios:-0}" -lt 3 ] || return 1
    sleep 5
  done
  return 1
}

if ! git fetch --quiet origin "$rama" 2>/dev/null; then
  echo "No pude consultar la rama $rama en GitHub"
  exit 1
fi
actual="$(git rev-parse HEAD)"
nuevo="$(git rev-parse FETCH_HEAD)"
[ "$actual" != "$nuevo" ] || exit 0
[ "$(cat "$marca_fallido" 2>/dev/null)" != "$nuevo" ] || exit 0

echo "Versión nueva ${nuevo:0:7} en $rama (corre ${actual:0:7}). Armando la imagen..."
git reset --quiet --hard "$nuevo"

# La imagen que corre ahora queda como "anterior", para poder volver a ella
docker tag "$imagen:latest" "$imagen:anterior"

if ! salida="$(docker compose build app 2>&1)"; then
  echo "El build de ${nuevo:0:7} falló. Sigue con ${actual:0:7}. Los errores:"
  errores="$(grep -i 'error' <<<"$salida" | head -n 15)"
  if [ -n "$errores" ]; then
    echo "$errores"
  else
    grep -v '^[[:space:]]*$' <<<"$salida" | tail -n 20
  fi
  echo "$nuevo" >"$marca_fallido"
  git reset --quiet --hard "$actual"
  docker rmi "$imagen:anterior" >/dev/null
  exit 1
fi

docker compose up -d app 2>&1
if esperar_sana; then
  echo "Actualizada a ${nuevo:0:7}."
  rm -f "$marca_fallido"
  # Sin la etiqueta, la imagen vieja queda suelta y la borra la limpieza de abajo
  docker rmi "$imagen:anterior" >/dev/null
  docker image prune -f >/dev/null
  docker builder prune -f --max-used-space 3GB >/dev/null
  exit 0
fi

echo "${nuevo:0:7} no arranca (se reinicia sola o no respondió en 3 minutos). Vuelvo a ${actual:0:7}. Sus últimos logs:"
docker compose logs --no-log-prefix --tail 20 app 2>&1
docker tag "$imagen:anterior" "$imagen:latest"
docker rmi "$imagen:anterior" >/dev/null
docker compose up -d app 2>&1
echo "$nuevo" >"$marca_fallido"
git reset --quiet --hard "$actual"
docker image prune -f >/dev/null
if esperar_sana; then
  echo "Volvió a ${actual:0:7} y responde."
else
  echo "Volvió a ${actual:0:7}, pero tampoco responde. Mirá: docker compose logs app"
fi
exit 1
