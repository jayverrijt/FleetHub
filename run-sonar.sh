#! /usr/bin/env bash

set -e

# Configuratie
SONAR_HOST="http://10.69.0.48:9000"
SONAR_TOKEN="${SONAR_TOKEN:-sqp_97d14bb5922794133842555cb370f20475d3f7a2}"
PROJECT_KEY="fleethub"

# Zorg dat we altijd in de hoofdmap van het project staan
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "FleetHub - SonarQube Scan Runner"

# 1. Controleer OpenVPN verbinding naar de SonarQube host
echo ""
echo "[1/4] Controleren VPN-verbinding naar ${SONAR_HOST}..."
HTTP_STATUS=$(curl -s -o /dev/null -w "%{http_code}" --connect-timeout 4 --max-time 6 "${SONAR_HOST}/api/system/status" || true)

if [ "$HTTP_STATUS" != "200" ] && [ "$HTTP_STATUS" != "401" ]; then
  echo "FOUT: Kan SonarQube server (${SONAR_HOST}) niet bereiken."
  echo "Zorg dat je OpenVPN client (Fontys Netlab) aan staat en probeer opnieuw."
  exit 1
fi
echo "Verbinding met SonarQube server is actief!"

# 2. Backend tests & JaCoCo XML rapport genereren
echo ""
echo "[2/4] Uitvoeren Backend tests & JaCoCo rapport..."
(
  cd FleetHub_Backend
  chmod +x gradlew
  ./gradlew test jacocoTestReport --no-daemon
)

# 3. Frontend tests & LCOV rapport genereren
echo ""
echo "[3/4] Uitvoeren Frontend Vitest tests & LCOV rapport..."
(
  cd FleetHub_Frontend
  npm run test:unit
)

# 4. SonarQube scanner starten
echo ""
echo "[4/4] Uitvoeren SonarQube Scan via npx..."
npx --yes sonarqube-scanner \
  -Dsonar.host.url="${SONAR_HOST}" \
  -Dsonar.token="${SONAR_TOKEN}"

# 5. Resultaat opvragen bij de server
echo ""
echo "Wachten op berekening van de Quality Gate..."
sleep 3

GATE_STATUS=$(curl -s -u "${SONAR_TOKEN}:" "${SONAR_HOST}/api/qualitygates/project_status?projectKey=${PROJECT_KEY}" \
  | grep -o '"status":"[^"]*"' | head -1 | cut -d'"' -f4 || echo "ONBEKEND")

echo "=================================================="
if [ "$GATE_STATUS" = "OK" ]; then
  echo "  RESULTAAT: Quality Gate is PASSED (Status: OK) "
elif [ "$GATE_STATUS" = "ERROR" ]; then
  echo "  RESULTAAT: Quality Gate is FAILED (Status: ERROR) "
else
  echo "  RESULTAAT: Status onbekend (${GATE_STATUS})"
fi
echo "  Dashboard: ${SONAR_HOST}/dashboard?id=${PROJECT_KEY}"
echo "=================================================="
