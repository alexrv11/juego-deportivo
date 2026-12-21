.PHONY: help up down restart rebuild status logs clean dev\:sports dev\:backoffice dev\:simulator dev\:gateway
.DEFAULT_GOAL := help

help: ## Show available commands
	@echo ""
	@echo "  CashBet Risk — Make Commands"
	@echo "  ==========================="
	@echo ""
	@grep -E '^[a-zA-Z\\:]+:.*##' $(MAKEFILE_LIST) | sed 's/\\://g' | awk -F ':.*## ' '{printf "  \033[36m%-20s\033[0m %s\n", $$1, $$2}'
	@echo ""

# --------------------------------------------------------------------------
#  Docker Compose (all services)
# --------------------------------------------------------------------------

up: ## Build and start all Docker services
	docker compose up -d --build
	@sleep 10
	@sh scripts/status.sh

down: ## Stop all Docker services
	docker compose down

restart: down up ## Down + rebuild + up

rebuild: ## Rebuild all images from scratch (no cache)
	docker compose down
	docker compose build --no-cache
	docker compose up -d
	@sleep 10
	@sh scripts/status.sh

status: ## Check service health
	@sh scripts/status.sh

logs: ## Tail all container logs
	docker compose logs -f

clean: ## Nuke volumes + rebuild from scratch (resets DB)
	docker compose down -v
	docker compose build --no-cache
	docker compose up -d
	@sleep 10
	@sh scripts/status.sh

# --------------------------------------------------------------------------
#  Local dev: stop Docker container + run locally with hot-reload
#  Usage: make dev:sports, make dev:backoffice, make dev:simulator
# --------------------------------------------------------------------------

dev\:sports: ## Stop Docker sports + run locally with hot-reload (:3000)
	@echo "Stopping Docker container cashbet-sports..."
	-docker compose stop sports
	@echo "Starting sports app locally on http://localhost:3000 (hot-reload)..."
	NEXT_PUBLIC_GATEWAY_URL=http://localhost:3001 pnpm --filter @cashbet/sports dev

dev\:backoffice: ## Stop Docker backoffice + run locally with hot-reload (:3002)
	@echo "Stopping Docker container cashbet-backoffice..."
	-docker compose stop backoffice
	@echo "Starting backoffice app locally on http://localhost:3002 (hot-reload)..."
	NEXT_PUBLIC_GATEWAY_URL=http://localhost:3001 pnpm --filter @cashbet/backoffice dev

dev\:simulator: ## Stop Docker simulator + run locally with hot-reload (:3003)
	@echo "Stopping Docker container cashbet-simulator..."
	-docker compose stop simulator
	@echo "Starting simulator app locally on http://localhost:3003 (hot-reload)..."
	NEXT_PUBLIC_GATEWAY_URL=http://localhost:3001 pnpm --filter @cashbet/simulator dev

dev\:gateway: ## Stop Docker gateway + run locally with hot-reload (:3001)
	@echo "Stopping Docker container cashbet-gateway..."
	-docker compose stop gateway
	@echo "Starting gateway locally on http://localhost:3001 (hot-reload)..."
	DATABASE_URL=postgres://cashbet:cashbet_dev@localhost:5433/cashbet_risk pnpm --filter @cashbet/gateway dev
