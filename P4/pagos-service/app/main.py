from flask import Flask, jsonify
from flask_cors import CORS

from app.config.settings import Config
from app.extensions import db
from app.routes.pagos_routes import pagos_bp


def create_app():
    app = Flask(__name__)
    CORS(app)

    app.config["SQLALCHEMY_DATABASE_URI"] = Config.DATABASE_URL
    app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

    db.init_app(app)

    @app.get("/health")
    def health():
        return jsonify({"status": "ok", "service": "pagos-service"})

    app.register_blueprint(pagos_bp)

    with app.app_context():
        from app.models.pago import Pago  # noqa: F401

        db.create_all()

    return app
