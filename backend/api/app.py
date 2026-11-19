"""Flask application factory for the YantraVE D11 backend API.

Creates and configures the Flask app, registers routes, and sets up
auth, audit logging, and monitoring providers.
"""

import sys
import time
from flask import Flask, request, jsonify, g

from .config import (
    HOST, PORT, DEBUG, USE_TLS, SSL_CONTEXT,
    AUDIT_LOG_PATH, CORS_ORIGINS, validate_config,
)
from ..auth.manager import auth_manager, validate_vm_name, validate_xml_config
from ..audit.logger import audit_logger
from ..host.inventory import get_host_inventory
from ..virtualization.libvirt_provider import LibvirtProvider
from ..storage.provider import StorageProvider
from ..network.provider import NetworkProvider
from ..monitoring.collector import MonitoringCollector


def create_app():
    """Application factory."""
    config_errors = validate_config()
    if config_errors:
        for err in config_errors:
            print(f"Config error: {err}", file=sys.stderr)
        raise RuntimeError(f"Configuration validation failed: {config_errors}")

    app = Flask(__name__)

    # CORS headers (manual implementation, no flask-cors dependency)
    _ALLOWED_ORIGINS = CORS_ORIGINS

    def _is_origin_allowed(origin):
        if not origin:
            return False
        return origin in _ALLOWED_ORIGINS or "*" in _ALLOWED_ORIGINS

    @app.after_request
    def _cors_headers(response):
        origin = request.headers.get("Origin", "")
        if _is_origin_allowed(origin):
            response.headers["Access-Control-Allow-Origin"] = origin
            response.headers["Access-Control-Allow-Credentials"] = "true"
            response.headers["Access-Control-Allow-Headers"] = (
                "Content-Type, Authorization, X-Requested-With"
            )
            response.headers["Access-Control-Allow-Methods"] = (
                "GET, POST, PUT, DELETE, PATCH, OPTIONS"
            )
        return response

    # Handle preflight OPTIONS requests
    @app.route("/api/<path:subpath>", methods=["OPTIONS"])
    def _options_preflight(subpath):
        return "", 204

    @app.route("/api/health", methods=["OPTIONS"])
    def _options_health():
        return "", 204

    @app.route("/api/auth/<path:subpath>", methods=["OPTIONS"])
    def _options_auth(subpath):
        return "", 204

    # --- Initialize libvirt connection ---
    provider = LibvirtProvider()
    provider.connect()
    storage_provider = StorageProvider(provider._conn) if provider.is_connected() else None
    network_provider = NetworkProvider(provider._conn) if provider.is_connected() else None
    monitoring = MonitoringCollector(
        provider._conn if provider.is_connected() else None,
        get_host_inventory,
        storage_provider,
        network_provider,
    ) if provider.is_connected() else None

    # Store in app config for access in routes
    app.config["PROVIDER"] = provider
    app.config["STORAGE_PROVIDER"] = storage_provider
    app.config["NETWORK_PROVIDER"] = network_provider
    app.config["MONITORING"] = monitoring
    app.config["AUTH_MANAGER"] = auth_manager

    # --- Request timing hook ---
    @app.before_request
    def _before_request():
        g.start_time = time.time()

    # --- After-request audit hook ---
    @app.after_request
    def _audit_hook(response):
        path = request.path
        if path in ("/api/auth/login", "/api/auth/register", "/api/health"):
            return response
        if request.method in ("POST", "PUT", "DELETE", "PATCH"):
            user = getattr(g, "current_user", None)
            audit_logger.log(
                action=f"{request.method} {path}",
                user=user,
                remote_addr=request.remote_addr,
                details={"method": request.method, "path": path},
            )
        return response

    # --- Health endpoint (no auth) ---
    @app.route("/api/health", methods=["GET"])
    def health():
        return jsonify({
            "status": "ok",
            "service": "yantrave-backend",
            "libvirt_connected": provider.is_connected(),
        })

    # --- Auth endpoints ---
    @app.route("/api/auth/login", methods=["POST"])
    def login():
        data = request.get_json(silent=True) or {}
        username = data.get("username", "")
        password = data.get("password", "")
        if not username or not password:
            return jsonify({"error": "Username and password required"}), 400
        token = auth_manager.authenticate(username, password)
        if token is None:
            return jsonify({"error": "Invalid credentials"}), 401
        return jsonify({"token": token, "expires_in": 3600})

    @app.route("/api/auth/register", methods=["POST"])
    def register():
        data = request.get_json(silent=True) or {}
        username = data.get("username", "")
        password = data.get("password", "")
        role = data.get("role", "viewer")
        if not username or not password:
            return jsonify({"error": "Username and password required"}), 400
        try:
            success = auth_manager.register_user(username, password, role)
        except ValueError as exc:
            return jsonify({"error": str(exc)}), 400
        if not success:
            return jsonify({"error": "User already exists"}), 409
        return jsonify({"message": "User registered", "username": username, "role": role}), 201

    @app.route("/api/auth/me", methods=["GET"])
    @auth_manager.require_auth
    def me():
        return jsonify({
            "username": g.current_user,
            "role": g.current_role,
        })

    # --- Host endpoints ---
    @app.route("/api/host", methods=["GET"])
    @auth_manager.require_permission("host:read")
    def host_info():
        try:
            inventory = get_host_inventory()
            return jsonify(inventory)
        except Exception as exc:
            return jsonify({"error": str(exc)}), 500

    # --- VM endpoints ---
    @app.route("/api/vms", methods=["GET"])
    @auth_manager.require_permission("vm:read")
    def list_vms():
        provider = app.config["PROVIDER"]
        try:
            domains = provider.list_domains()
            return jsonify({"vms": domains})
        except Exception as exc:
            return jsonify({"error": str(exc)}), 500

    @app.route("/api/vms/<name>", methods=["GET"])
    @auth_manager.require_permission("vm:read")
    def get_vm(name):
        provider = app.config["PROVIDER"]
        try:
            details = provider.get_domain_details(name)
            if details is None:
                return jsonify({"error": "VM not found"}), 404
            return jsonify(details)
        except Exception as exc:
            return jsonify({"error": str(exc)}), 500

    @app.route("/api/vms/<name>/state", methods=["GET"])
    @auth_manager.require_permission("vm:read")
    def get_vm_state(name):
        provider = app.config["PROVIDER"]
        try:
            state = provider.get_domain_state(name)
            if state is None:
                return jsonify({"error": "VM not found"}), 404
            return jsonify(state)
        except Exception as exc:
            return jsonify({"error": str(exc)}), 500

    @app.route("/api/vms", methods=["POST"])
    @auth_manager.require_permission("vm:create")
    def create_vm():
        provider = app.config["PROVIDER"]
        data = request.get_json(silent=True) or {}
        xml_config = data.get("xml", "")
        try:
            xml_config = validate_xml_config(xml_config)
        except ValueError as exc:
            return jsonify({"error": str(exc)}), 400
        try:
            result = provider.create_domain(xml_config)
            user = getattr(g, "current_user", None)
            audit_logger.log_vm_action(
                "vm:create", result.get("name", "unknown"), user=user,
                status="success", details=result,
                remote_addr=request.remote_addr,
            )
            return jsonify(result), 201
        except Exception as exc:
            user = getattr(g, "current_user", None)
            audit_logger.log_vm_action(
                "vm:create", "unknown", user=user,
                status="failure", details={"error": str(exc)},
                remote_addr=request.remote_addr,
            )
            return jsonify({"error": str(exc)}), 500

    @app.route("/api/vms/<name>/start", methods=["POST"])
    @auth_manager.require_permission("vm:start")
    def start_vm(name):
        provider = app.config["PROVIDER"]
        try:
            name = validate_vm_name(name)
        except ValueError as exc:
            return jsonify({"error": str(exc)}), 400
        try:
            result = provider.start_domain(name)
            user = getattr(g, "current_user", None)
            audit_logger.log_vm_action(
                "vm:start", name, user=user, status="success",
                details=result, remote_addr=request.remote_addr,
            )
            return jsonify(result)
        except Exception as exc:
            return jsonify({"error": str(exc)}), 500

    @app.route("/api/vms/<name>/shutdown", methods=["POST"])
    @auth_manager.require_permission("vm:shutdown")
    def shutdown_vm(name):
        provider = app.config["PROVIDER"]
        try:
            name = validate_vm_name(name)
        except ValueError as exc:
            return jsonify({"error": str(exc)}), 400
        try:
            result = provider.shutdown_domain(name)
            user = getattr(g, "current_user", None)
            audit_logger.log_vm_action(
                "vm:shutdown", name, user=user, status="success",
                details=result, remote_addr=request.remote_addr,
            )
            return jsonify(result)
        except Exception as exc:
            return jsonify({"error": str(exc)}), 500

    @app.route("/api/vms/<name>/stop", methods=["POST"])
    @auth_manager.require_permission("vm:stop")
    def stop_vm(name):
        provider = app.config["PROVIDER"]
        try:
            name = validate_vm_name(name)
        except ValueError as exc:
            return jsonify({"error": str(exc)}), 400
        try:
            result = provider.stop_domain(name)
            user = getattr(g, "current_user", None)
            audit_logger.log_vm_action(
                "vm:stop", name, user=user, status="success",
                details=result, remote_addr=request.remote_addr,
            )
            return jsonify(result)
        except Exception as exc:
            return jsonify({"error": str(exc)}), 500

    @app.route("/api/vms/<name>/reboot", methods=["POST"])
    @auth_manager.require_permission("vm:reboot")
    def reboot_vm(name):
        provider = app.config["PROVIDER"]
        try:
            name = validate_vm_name(name)
        except ValueError as exc:
            return jsonify({"error": str(exc)}), 400
        try:
            result = provider.reboot_domain(name)
            user = getattr(g, "current_user", None)
            audit_logger.log_vm_action(
                "vm:reboot", name, user=user, status="success",
                details=result, remote_addr=request.remote_addr,
            )
            return jsonify(result)
        except Exception as exc:
            return jsonify({"error": str(exc)}), 500

    @app.route("/api/vms/<name>/delete", methods=["DELETE"])
    @auth_manager.require_permission("vm:delete")
    def delete_vm(name):
        provider = app.config["PROVIDER"]
        try:
            name = validate_vm_name(name)
        except ValueError as exc:
            return jsonify({"error": str(exc)}), 400
        data = request.get_json(silent=True) or {}
        confirm = data.get("confirm", False)
        if not confirm:
            return jsonify({
                "error": "Deletion requires explicit confirmation",
                "message": "Set confirm=true in the request body to delete this VM",
            }), 400
        try:
            result = provider.delete_domain(name, confirm=True)
            user = getattr(g, "current_user", None)
            audit_logger.log_vm_action(
                "vm:delete", name, user=user, status="success",
                details=result, remote_addr=request.remote_addr,
            )
            return jsonify(result)
        except Exception as exc:
            user = getattr(g, "current_user", None)
            audit_logger.log_vm_action(
                "vm:delete", name, user=user, status="failure",
                details={"error": str(exc)}, remote_addr=request.remote_addr,
            )
            return jsonify({"error": str(exc)}), 500

    @app.route("/api/vms/<name>/console", methods=["GET"])
    @auth_manager.require_permission("vm:read")
    def get_console(name):
        provider = app.config["PROVIDER"]
        try:
            console = provider.get_console_info(name)
            if console is None:
                return jsonify({"error": "VM not found"}), 404
            return jsonify(console)
        except Exception as exc:
            return jsonify({"error": str(exc)}), 500

    # --- Storage endpoints ---
    @app.route("/api/storage/pools", methods=["GET"])
    @auth_manager.require_permission("storage:read")
    def list_pools():
        storage = app.config["STORAGE_PROVIDER"]
        if storage is None:
            return jsonify({"error": "Storage provider unavailable"}), 503
        try:
            pools = storage.list_pools()
            return jsonify({"pools": pools})
        except Exception as exc:
            return jsonify({"error": str(exc)}), 500

    @app.route("/api/storage/pools/<pool_name>/volumes", methods=["GET"])
    @auth_manager.require_permission("storage:read")
    def list_volumes(pool_name):
        storage = app.config["STORAGE_PROVIDER"]
        if storage is None:
            return jsonify({"error": "Storage provider unavailable"}), 503
        try:
            volumes = storage.list_volumes(pool_name)
            return jsonify({"pool": pool_name, "volumes": volumes})
        except Exception as exc:
            return jsonify({"error": str(exc)}), 500

    @app.route("/api/storage/vm-disk-usage", methods=["GET"])
    @auth_manager.require_permission("storage:read")
    def vm_disk_usage():
        storage = app.config["STORAGE_PROVIDER"]
        if storage is None:
            return jsonify({"error": "Storage provider unavailable"}), 503
        try:
            usage = storage.identify_vm_disk_usage()
            return jsonify({"vms": usage})
        except Exception as exc:
            return jsonify({"error": str(exc)}), 500

    # --- Network endpoints ---
    @app.route("/api/networks", methods=["GET"])
    @auth_manager.require_permission("network:read")
    def list_networks():
        network = app.config["NETWORK_PROVIDER"]
        if network is None:
            return jsonify({"error": "Network provider unavailable"}), 503
        try:
            nets = network.list_networks()
            return jsonify({"networks": nets})
        except Exception as exc:
            return jsonify({"error": str(exc)}), 500

    @app.route("/api/networks/<name>", methods=["GET"])
    @auth_manager.require_permission("network:read")
    def get_network(name):
        network = app.config["NETWORK_PROVIDER"]
        if network is None:
            return jsonify({"error": "Network provider unavailable"}), 503
        try:
            info = network.get_network_info(name)
            if info is None:
                return jsonify({"error": "Network not found"}), 404
            return jsonify(info)
        except Exception as exc:
            return jsonify({"error": str(exc)}), 500

    @app.route("/api/network/interfaces", methods=["GET"])
    @auth_manager.require_permission("network:read")
    def list_interfaces():
        network = app.config["NETWORK_PROVIDER"]
        if network is None:
            return jsonify({"error": "Network provider unavailable"}), 503
        try:
            ifaces = network.list_host_interfaces()
            return jsonify({"interfaces": ifaces})
        except Exception as exc:
            return jsonify({"error": str(exc)}), 500

    @app.route("/api/network/bridges", methods=["GET"])
    @auth_manager.require_permission("network:read")
    def list_bridges():
        network = app.config["NETWORK_PROVIDER"]
        if network is None:
            return jsonify({"error": "Network provider unavailable"}), 503
        try:
            bridges = network.get_bridge_status()
            return jsonify({"bridges": bridges})
        except Exception as exc:
            return jsonify({"error": str(exc)}), 500

    @app.route("/api/network/guests", methods=["GET"])
    @auth_manager.require_permission("network:read")
    def guest_addresses():
        network = app.config["NETWORK_PROVIDER"]
        if network is None:
            return jsonify({"error": "Network provider unavailable"}), 503
        try:
            guests = network.get_guest_network_addresses()
            return jsonify({"guests": guests})
        except Exception as exc:
            return jsonify({"error": str(exc)}), 500

    # --- Monitoring endpoints ---
    @app.route("/api/monitoring/domains", methods=["GET"])
    @auth_manager.require_permission("monitoring:read")
    def monitoring_domains():
        mon = app.config["MONITORING"]
        if mon is None:
            return jsonify({"error": "Monitoring unavailable"}), 503
        try:
            metrics = mon.get_all_domain_metrics()
            return jsonify({"domains": metrics})
        except Exception as exc:
            return jsonify({"error": str(exc)}), 500

    @app.route("/api/monitoring/host", methods=["GET"])
    @auth_manager.require_permission("monitoring:read")
    def monitoring_host():
        mon = app.config["MONITORING"]
        if mon is None:
            return jsonify({"error": "Monitoring unavailable"}), 503
        try:
            summary = mon.get_host_summary()
            return jsonify(summary)
        except Exception as exc:
            return jsonify({"error": str(exc)}), 500

    @app.route("/api/monitoring/storage", methods=["GET"])
    @auth_manager.require_permission("monitoring:read")
    def monitoring_storage():
        mon = app.config["MONITORING"]
        if mon is None:
            return jsonify({"error": "Monitoring unavailable"}), 503
        try:
            pools = mon.get_storage_metrics()
            return jsonify({"pools": pools})
        except Exception as exc:
            return jsonify({"error": str(exc)}), 500

    @app.route("/api/monitoring/networks", methods=["GET"])
    @auth_manager.require_permission("monitoring:read")
    def monitoring_networks():
        mon = app.config["MONITORING"]
        if mon is None:
            return jsonify({"error": "Monitoring unavailable"}), 503
        try:
            nets = mon.get_network_metrics()
            return jsonify({"networks": nets})
        except Exception as exc:
            return jsonify({"error": str(exc)}), 500

    # --- Audit endpoints ---
    @app.route("/api/audit", methods=["GET"])
    @auth_manager.require_permission("audit:read")
    def audit_logs():
        limit = request.args.get("limit", 100, type=int)
        try:
            entries = audit_logger.read_recent(limit=limit)
            return jsonify({"entries": entries})
        except Exception as exc:
            return jsonify({"error": str(exc)}), 500

    # --- Error handlers ---
    @app.errorhandler(404)
    def not_found(e):
        return jsonify({"error": "Not found"}), 404

    @app.errorhandler(500)
    def internal_error(e):
        return jsonify({"error": "Internal server error"}), 500

    return app


# For running directly
if __name__ == "__main__":
    app = create_app()
    ssl_context = SSL_CONTEXT if USE_TLS else None
    app.run(host=HOST, port=PORT, debug=DEBUG, ssl_context=ssl_context)
