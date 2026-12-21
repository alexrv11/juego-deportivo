#!/bin/sh
# Display status of all CashBet services

echo ""
echo "  ┌─────────────────────────────────────────────────────────────────┐"
echo "  │                   CASHBET Risk Management                       │"
echo "  ├──────────────┬──────────────────────────────┬──────────────────┤"
echo "  │ Service      │ URL                          │ Status           │"
echo "  ├──────────────┼──────────────────────────────┼──────────────────┤"

check_service() {
  name=$1
  url=$2
  status=$(curl -s -o /dev/null -w "%{http_code}" --connect-timeout 2 "$url" 2>/dev/null)
  if [ "$status" = "200" ]; then
    printf "  │ %-12s │ %-28s │ \033[32m● Running (%s)\033[0m  │\n" "$name" "$url" "$status"
  else
    printf "  │ %-12s │ %-28s │ \033[31m○ Down         \033[0m │\n" "$name" "$url"
  fi
}

check_pg() {
  if docker exec cashbet-postgres pg_isready -U cashbet -d cashbet_risk > /dev/null 2>&1; then
    printf "  │ %-12s │ %-28s │ \033[32m● Running (pg) \033[0m │\n" "PostgreSQL" "localhost:5433"
  else
    printf "  │ %-12s │ %-28s │ \033[31m○ Down         \033[0m │\n" "PostgreSQL" "localhost:5433"
  fi
}

check_pg
check_service "Gateway" "http://localhost:3001/health"
check_service "Sports" "http://localhost:3000"
check_service "Backoffice" "http://localhost:3002"
check_service "Simulator" "http://localhost:3003"

echo "  └──────────────┴──────────────────────────────┴──────────────────┘"
echo ""
